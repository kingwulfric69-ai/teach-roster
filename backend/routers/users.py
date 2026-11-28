import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException

from lib.auth import IN_ENV, RANK, ROLES, current_member, effective_role, require_admin, to_member
from lib.db import db
from models.roster import GROUPS, Member, UserCreate, UsersResponse, UserUpdate

router = APIRouter()


@router.get("/me", response_model=Member)
async def me(member: dict = Depends(current_member)):
    return to_member(member)


@router.get("/users", response_model=UsersResponse)
async def list_users(member: dict = Depends(current_member)):
    people = await db.users.find(IN_ENV, {"_id": 0}).sort("name", 1).to_list(2000)
    users = [to_member(p) for p in people]
    if member["role"] != "admin":  # non-admins only need names/groups for the presenter picker
        users = [{**u, "email": ""} for u in users]
    return {"roles": [r for r in ROLES if RANK[r] <= RANK[member["role"]]], "groups": GROUPS, "users": users}


async def _admin_count() -> int:
    return await db.users.count_documents({"role": "admin", **IN_ENV})


@router.post("/users", response_model=Member, status_code=201)
async def create_user(body: UserCreate, admin: dict = Depends(require_admin)):
    if body.role not in ROLES:
        raise HTTPException(status_code=400, detail="Unknown role")
    email = body.email.lower()
    if await db.users.find_one({"email": email, **IN_ENV}):
        raise HTTPException(status_code=409, detail="A user with this email already exists")
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": None,
        "email": email,
        "name": body.name.strip(),
        "group": body.group,
        "role": body.role,
        "env": admin["env"],
        "created_at": datetime.now(timezone.utc),
    }
    await db.users.insert_one(dict(doc))
    return to_member(doc)


@router.patch("/users/{id}", response_model=Member)
async def update_user(id: str, body: UserUpdate, admin: dict = Depends(require_admin)):
    target = await db.users.find_one({"id": id, **IN_ENV}, {"_id": 0})
    if not target:
        raise HTTPException(status_code=404, detail="Not found")
    update = body.model_dump(exclude_none=True)
    if "role" in update:
        if update["role"] not in ROLES:
            raise HTTPException(status_code=400, detail="Unknown role")
        if effective_role(target.get("role")) == "admin" and update["role"] != "admin" and await _admin_count() <= 1:
            raise HTTPException(status_code=409, detail="Keep at least one admin")
    if "name" in update:
        update["name"] = update["name"].strip()
    if update:
        await db.users.update_one({"id": id}, {"$set": update})
    return to_member({**target, **update})


@router.delete("/users/{id}", status_code=204)
async def delete_user(id: str, admin: dict = Depends(require_admin)):
    target = await db.users.find_one({"id": id, **IN_ENV}, {"_id": 0})
    if not target:
        raise HTTPException(status_code=404, detail="Not found")
    if target["id"] == admin["id"]:
        raise HTTPException(status_code=409, detail="You cannot remove yourself")
    if effective_role(target.get("role")) == "admin" and await _admin_count() <= 1:
        raise HTTPException(status_code=409, detail="Keep at least one admin")
    await db.users.delete_one({"id": id})
