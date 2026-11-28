"""Roster helpers: NZ-local 'now', session durations and the SessionOut builder."""

import os
from datetime import datetime
from zoneinfo import ZoneInfo

from lib.db import db


def tz() -> ZoneInfo:
    return ZoneInfo(os.environ.get("APP_TZ", "Pacific/Auckland"))


def now_local() -> datetime:
    return datetime.now(tz())


def end_dt(s: dict) -> datetime:
    return datetime.strptime(f"{s['date']} {s['end']}", "%Y-%m-%d %H:%M").replace(tzinfo=tz())


def is_past(s: dict, now: datetime | None = None) -> bool:
    return end_dt(s) <= (now or now_local())


def duration_hours(s: dict) -> float:
    sh, sm = map(int, s["start"].split(":"))
    eh, em = map(int, s["end"].split(":"))
    return round(max(0, (eh * 60 + em) - (sh * 60 + sm)) / 60, 2)


async def build_sessions(docs: list[dict], member: dict) -> list[dict]:
    """Decorate raw session docs with attendance stats and the caller's own status."""
    if not docs:
        return []
    member_id = member["id"]
    ids = [d["id"] for d in docs]
    stats = {
        r["_id"]: r
        for r in await db.attendance.aggregate([
            {"$match": {"session_id": {"$in": ids}}},
            {"$group": {"_id": "$session_id", "count": {"$sum": 1}, "avg": {"$avg": "$rating"}}},
        ]).to_list(None)
    }
    mine = {
        a["session_id"]
        for a in await db.attendance.find({"session_id": {"$in": ids}, "user_id": member_id}, {"session_id": 1}).to_list(None)
    }
    now = now_local()
    out = []
    for d in docs:
        st = stats.get(d["id"])
        out.append({
            "id": d["id"],
            "date": d["date"],
            "start": d["start"],
            "end": d["end"],
            "room": d["room"],
            "title": d["title"],
            "presenters": d.get("presenters", []),
            "domains": d.get("domains", []),
            "me_subdomains": d.get("me_subdomains", []),
            "paeds": bool(d.get("paeds")),
            "is_past": is_past(d, now),
            "duration_hours": duration_hours(d),
            "attendee_count": st["count"] if st else 0,
            "my_attended": d["id"] in mine,
            "i_present": any(p["id"] == member_id for p in d.get("presenters", [])),
            "avg_rating": round(st["avg"], 2) if st else None,
        })
    return out
