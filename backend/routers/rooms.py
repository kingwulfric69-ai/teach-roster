import re
import uuid

from fastapi import APIRouter, Depends, HTTPException

from lib.auth import current_member, require_admin
from lib.curriculum import DOMAINS, MEDICAL_EXPERTISE, ME_GROUPS
from lib.db import db
from models.roster import CurriculumOut, Room, RoomCreate

router = APIRouter()


@router.get("/rooms", response_model=list[Room])
async def list_rooms(member: dict = Depends(current_member)):
    return await db.rooms.find({}, {"_id": 0}).sort("name", 1).to_list(500)


@router.post("/rooms", response_model=Room, status_code=201)
async def create_room(body: RoomCreate, member: dict = Depends(current_member)):
    name = body.name.strip()
    if not name:
        raise HTTPException(status_code=422, detail="Room name required")
    existing = await db.rooms.find_one({"name": {"$regex": f"^{re.escape(name)}$", "$options": "i"}}, {"_id": 0})
    if existing:
        return existing
    room = {"id": str(uuid.uuid4()), "name": name}
    await db.rooms.insert_one(dict(room))
    return room


@router.delete("/rooms/{id}", status_code=204)
async def delete_room(id: str, admin: dict = Depends(require_admin)):
    if (await db.rooms.delete_one({"id": id})).deleted_count == 0:
        raise HTTPException(status_code=404, detail="Not found")


@router.get("/curriculum", response_model=CurriculumOut)
async def curriculum():
    return {"domains": DOMAINS, "me_domain": MEDICAL_EXPERTISE, "me_groups": ME_GROUPS}
