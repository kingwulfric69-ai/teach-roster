"""Anonymous session feedback PDF for a date range.
Admins get every delivered session; other users get the sessions they presented."""

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response

from lib.auth import current_member
from lib.db import db
from lib.pdfs import feedback_pdf
from lib.roster import is_past, now_local
from models.roster import DATE_RE

router = APIRouter()


def can_view(member: dict, s: dict) -> bool:
    return member["role"] == "admin" or any(p["id"] == member["id"] for p in s.get("presenters", []))


async def build_feedback(sessions: list[dict]) -> list[dict]:
    by: dict[str, list[dict]] = {s["id"]: [] for s in sessions}
    async for a in db.attendance.find({"session_id": {"$in": list(by)}}, {"_id": 0}).sort("created_at", 1):
        by[a["session_id"]].append(a)
    out = []
    for s in sessions:
        recs = by[s["id"]]
        out.append({
            "title": s["title"],
            "date": s["date"],
            "start": s["start"],
            "end": s["end"],
            "room": s["room"],
            "presenters": [p["name"] for p in s.get("presenters", [])],
            "count": len(recs),
            "avg_rating": round(sum(r["rating"] for r in recs) / len(recs), 2) if recs else None,
            "distribution": [sum(1 for r in recs if r["rating"] == n) for n in range(1, 6)],
            "comments": [{"rating": r["rating"], "comment": r["comment"]} for r in recs if r.get("comment")],
        })
    return out


@router.get("/reports/feedback/pdf")
async def range_feedback_pdf(
    start: str = Query(pattern=DATE_RE), end: str = Query(pattern=DATE_RE), member: dict = Depends(current_member)
):
    if start > end:
        raise HTTPException(status_code=422, detail="Start date must be before end date")
    now = now_local()
    docs = await db.sessions.find({"date": {"$gte": start, "$lte": end}}, {"_id": 0}).sort([("date", 1), ("start", 1)]).to_list(5000)
    docs = [s for s in docs if is_past(s, now) and can_view(member, s)]
    scope = "all sessions" if member["role"] == "admin" else "sessions you presented"
    pdf = feedback_pdf(await build_feedback(docs), f"{start} to {end} - {scope}")
    return Response(pdf, media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="nelson-ed-feedback-{start}-to-{end}.pdf"'})
