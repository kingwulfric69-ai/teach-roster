import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from pymongo.errors import DuplicateKeyError

from lib.auth import current_member
from lib.curriculum import DOMAINS, MEDICAL_EXPERTISE, ME_SUBDOMAINS
from lib.db import db
from lib.roster import build_sessions, is_past, now_local
from lib.auth import to_member
from models.roster import AttendanceIn, AttendanceOut, HomeOut, SessionIn, SessionOut
from models.roster import DATE_RE

router = APIRouter()
SORT = [("date", 1), ("start", 1)]


async def _validated(body: SessionIn) -> dict:
    if body.end <= body.start:
        raise HTTPException(status_code=422, detail="Finish time must be after start time")
    bad = [d for d in body.domains if d not in DOMAINS]
    if bad:
        raise HTTPException(status_code=422, detail=f"Unknown curriculum domain: {bad[0]}")
    subs = body.me_subdomains if MEDICAL_EXPERTISE in body.domains else []
    bad = [s for s in subs if s not in ME_SUBDOMAINS]
    if bad:
        raise HTTPException(status_code=422, detail=f"Unknown Medical Expertise area: {bad[0]}")
    ids = list(dict.fromkeys(body.presenter_ids))
    people = {p["id"]: p for p in await db.users.find({"id": {"$in": ids}}, {"_id": 0}).to_list(None)}
    if len(people) != len(ids):
        raise HTTPException(status_code=422, detail="Unknown presenter")
    return {
        "date": body.date,
        "start": body.start,
        "end": body.end,
        "room": body.room.strip(),
        "title": body.title.strip(),
        "presenters": [{"id": i, "name": people[i]["name"]} for i in ids],
        "domains": [d for d in DOMAINS if d in body.domains],
        "me_subdomains": [s for s in ME_SUBDOMAINS if s in subs],
        "paeds": body.paeds,
    }


@router.get("/sessions", response_model=list[SessionOut])
async def list_sessions(
    start: str = Query(pattern=DATE_RE),
    end: str = Query(pattern=DATE_RE),
    member: dict = Depends(current_member),
):
    docs = await db.sessions.find({"date": {"$gte": start, "$lte": end}}, {"_id": 0}).sort(SORT).to_list(2000)
    return await build_sessions(docs, member["id"])


@router.get("/sessions/{id}", response_model=SessionOut)
async def get_session(id: str, member: dict = Depends(current_member)):
    doc = await db.sessions.find_one({"id": id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Not found")
    return (await build_sessions([doc], member["id"]))[0]


@router.post("/sessions", response_model=SessionOut, status_code=201)
async def create_session(body: SessionIn, member: dict = Depends(current_member)):
    doc = await _validated(body)
    doc.update({"id": str(uuid.uuid4()), "created_by": member["id"], "created_at": datetime.now(timezone.utc)})
    await db.sessions.insert_one(dict(doc))
    return (await build_sessions([doc], member["id"]))[0]


@router.put("/sessions/{id}", response_model=SessionOut)
async def update_session(id: str, body: SessionIn, member: dict = Depends(current_member)):
    if not await db.sessions.find_one({"id": id}):
        raise HTTPException(status_code=404, detail="Not found")
    update = await _validated(body)
    await db.sessions.update_one({"id": id}, {"$set": update})
    doc = await db.sessions.find_one({"id": id}, {"_id": 0})
    return (await build_sessions([doc], member["id"]))[0]


@router.delete("/sessions/{id}", status_code=204)
async def delete_session(id: str, member: dict = Depends(current_member)):
    if (await db.sessions.delete_one({"id": id})).deleted_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    await db.attendance.delete_many({"session_id": id})


@router.post("/sessions/{id}/attendance", response_model=AttendanceOut, status_code=201)
async def mark_attendance(id: str, body: AttendanceIn, member: dict = Depends(current_member)):
    doc = await db.sessions.find_one({"id": id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Not found")
    if not is_past(doc):
        raise HTTPException(status_code=400, detail="Attendance opens once the session has finished")
    if any(p["id"] == member["id"] for p in doc.get("presenters", [])):
        raise HTTPException(status_code=400, detail="Presenters are counted automatically")
    rec = {
        "id": str(uuid.uuid4()),
        "session_id": id,
        "user_id": member["id"],
        "rating": body.rating,
        "comment": (body.comment or "").strip() or None,
        "created_at": datetime.now(timezone.utc),
    }
    try:
        await db.attendance.insert_one(dict(rec))
    except DuplicateKeyError:
        raise HTTPException(status_code=409, detail="Attendance already recorded")
    return rec


@router.get("/home", response_model=HomeOut)
async def home(member: dict = Depends(current_member)):
    now = now_local()
    today = now.strftime("%Y-%m-%d")
    upcoming = await db.sessions.find({"date": {"$gte": today}}, {"_id": 0}).sort(SORT).to_list(500)
    upcoming = [s for s in upcoming if not is_past(s, now)]
    mine = next((s for s in upcoming if any(p["id"] == member["id"] for p in s.get("presenters", []))), None)
    next_day = upcoming[0]["date"] if upcoming else None
    day_docs = (
        await db.sessions.find({"date": next_day}, {"_id": 0}).sort(SORT).to_list(100) if next_day else []
    )
    since = (now - timedelta(days=30)).strftime("%Y-%m-%d")
    recent = await db.sessions.find({"date": {"$gte": since, "$lte": today}}, {"_id": 0}).sort(SORT).to_list(500)
    recent = [s for s in recent if is_past(s, now)]
    recent_out = await build_sessions(recent, member["id"])
    pending = [s for s in recent_out if not s["my_attended"] and not s["i_present"]]
    return {
        "today": today,
        "me": to_member(member),
        "next_session": (await build_sessions([mine], member["id"]))[0] if mine else None,
        "next_day": next_day,
        "next_day_sessions": await build_sessions(day_docs, member["id"]),
        "pending_attendance": list(reversed(pending)),
    }
