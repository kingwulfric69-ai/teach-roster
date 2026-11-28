from collections import Counter
from datetime import date, datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response

from lib.auth import IN_ENV, current_member
from lib.curriculum import CLINICAL_MANAGEMENT, DOMAINS, MEDICAL_EXPERTISE
from lib.db import db
from lib.pdfs import certificate_pdf, report_pdf
from lib.roster import duration_hours, is_past, now_local
from models.roster import DATE_RE, GROUPS, CertificateOut, ReportSummary

router = APIRouter()
GAP_DAYS = 90


def _pcts(counter: Counter, order: list[str]) -> list[dict]:
    total = sum(counter.values())
    return [
        {"name": n, "count": counter[n], "pct": round(counter[n] * 100 / total, 1) if total else 0.0}
        for n in order
        if counter[n] > 0
    ]


async def build_report(start: str, end: str) -> dict:
    if start > end:
        raise HTTPException(status_code=422, detail="Start date must be before end date")
    now = now_local()
    today = now.date()
    sessions = await db.sessions.find({"date": {"$gte": start, "$lte": end}}, {"_id": 0}).to_list(5000)
    past = [s for s in sessions if is_past(s, now)]
    hours = {s["id"]: duration_hours(s) for s in past}
    total_hours = round(sum(hours.values()), 2)

    attended: dict[str, set[str]] = {}
    for a in await db.attendance.find({"session_id": {"$in": list(hours)}}, {"_id": 0}).to_list(None):
        attended.setdefault(a["user_id"], set()).add(a["session_id"])
    for s in past:
        for p in s.get("presenters", []):
            attended.setdefault(p["id"], set()).add(s["id"])

    people = await db.users.find(IN_ENV, {"_id": 0}).sort("name", 1).to_list(2000)
    groups = []
    for g in GROUPS:
        rows = []
        for p in (p for p in people if p["group"] == g):
            ids = attended.get(p["id"], set())
            h = round(sum(hours[i] for i in ids), 2)
            rows.append({
                "id": p["id"], "name": p["name"], "sessions_attended": len(ids), "attended_hours": h,
                "pct": round(h * 100 / total_hours, 1) if total_hours else 0.0,
            })
        if rows:
            groups.append({
                "group": g,
                "average_pct": round(sum(r["pct"] for r in rows) / len(rows), 1),
                "users": sorted(rows, key=lambda r: -r["pct"]),
            })

    dom = Counter(d for s in sessions for d in s.get("domains", []))
    sub = Counter(x for s in sessions for x in s.get("me_subdomains", []))
    paeds = sum(1 for s in sessions if s.get("paeds"))

    # Gaps: most recent delivered session (any time up to today) per domain / clinical-management area.
    last: dict[str, str] = {}
    async for s in db.sessions.find({"date": {"$lte": today.isoformat()}}, {"_id": 0, "date": 1, "domains": 1, "me_subdomains": 1}):
        for area in s.get("domains", []) + s.get("me_subdomains", []):
            if s["date"] > last.get(area, ""):
                last[area] = s["date"]
    gaps = []
    for area, kind in [(d, "domain") for d in DOMAINS if d != MEDICAL_EXPERTISE] + [(c, "subdomain") for c in CLINICAL_MANAGEMENT]:
        ld = last.get(area)
        days = (today - date.fromisoformat(ld)).days if ld else None
        if days is None or days > GAP_DAYS:
            gaps.append({"area": area, "kind": kind, "last_date": ld, "days_since": days})
    gaps.sort(key=lambda g: (g["days_since"] is not None, -(g["days_since"] or 0)))

    return {
        "start": start,
        "end": end,
        "total_sessions": len(sessions),
        "past_sessions": len(past),
        "total_rostered_hours": total_hours,
        "attendance": groups,
        "coverage": _pcts(dom, DOMAINS),
        "me_coverage": sorted(_pcts(sub, list(sub.keys())), key=lambda c: -c["count"]),
        "paeds": {"paeds_count": paeds, "total": len(sessions), "pct": round(paeds * 100 / len(sessions), 1) if sessions else 0.0},
        "gaps": gaps,
    }


@router.get("/reports/summary", response_model=ReportSummary)
async def report_summary(
    start: str = Query(pattern=DATE_RE), end: str = Query(pattern=DATE_RE), member: dict = Depends(current_member)
):
    return await build_report(start, end)


@router.get("/reports/pdf")
async def report_download(
    start: str = Query(pattern=DATE_RE), end: str = Query(pattern=DATE_RE), member: dict = Depends(current_member)
):
    pdf = report_pdf(await build_report(start, end))
    return Response(pdf, media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="nelson-ed-teaching-report-{start}-to-{end}.pdf"'})


async def build_certificate(member: dict, year: int) -> dict:
    now = now_local()
    sessions = await db.sessions.find({"date": {"$gte": f"{year}-01-01", "$lte": f"{year}-12-31"}}, {"_id": 0}).sort([("date", 1), ("start", 1)]).to_list(5000)
    sessions = [s for s in sessions if is_past(s, now)]
    mine = {a["session_id"] for a in await db.attendance.find({"user_id": member["id"], "session_id": {"$in": [s["id"] for s in sessions]}}).to_list(None)}

    def row(s):
        return {"date": s["date"], "start": s["start"], "end": s["end"], "title": s["title"], "room": s["room"], "hours": duration_hours(s)}

    presented = [row(s) for s in sessions if any(p["id"] == member["id"] for p in s.get("presenters", []))]
    attended = [row(s) for s in sessions if s["id"] in mine]
    return {
        "year": year,
        "name": member["name"],
        "group": member["group"],
        "presented_count": len(presented),
        "presented_hours": round(sum(r["hours"] for r in presented), 2),
        "attended_count": len(attended),
        "attended_hours": round(sum(r["hours"] for r in attended), 2),
        "presented": presented,
        "attended": attended,
    }


@router.get("/certificate", response_model=CertificateOut)
async def certificate(year: int = Query(ge=2000, le=2100), member: dict = Depends(current_member)):
    return await build_certificate(member, year)


@router.get("/certificate/pdf")
async def certificate_download(year: int = Query(ge=2000, le=2100), member: dict = Depends(current_member)):
    data = await build_certificate(member, year)
    pdf = certificate_pdf(data, issued=datetime.now().strftime("%d %B %Y"))
    slug = "-".join(member["name"].lower().split())
    return Response(pdf, media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="cme-certificate-{year}-{slug}.pdf"'})
