"""App membership on top of Clerk identity: admin pre-registers people by email; on first
sign-in the Clerk user is linked to that profile by verified email. Roles live in the DB."""

import os
import uuid
from datetime import datetime, timezone

import requests
from fastapi import Depends, HTTPException
from pymongo import ReturnDocument
from starlette.concurrency import run_in_threadpool

from clerk_auth import require_user
from lib.db import db

ROLES = ["admin", "member"]
DEFAULT_ROLE = "member"
RETIRED_ROLES: dict[str, str] = {}
RANK = {r: len(ROLES) - i for i, r in enumerate(ROLES)}

ENV = "live" if os.environ.get("CLERK_PUBLISHABLE_KEY", "").startswith("pk_live_") else "preview"
IN_ENV = {"env": {"$in": [ENV, None]}}


def effective_role(role) -> str:
    role = RETIRED_ROLES.get(role, role)
    return role if role in ROLES else DEFAULT_ROLE


def admin_emails() -> set[str]:
    return {e.strip().lower() for e in os.environ.get("ADMIN_EMAIL", "").split(",") if e.strip()}


def _clerk_profile(user_id: str) -> tuple[list[str], str]:
    """Verified emails + display name of a Clerk user. One lookup on first sign-in only."""
    r = requests.get(
        f"https://api.clerk.com/v1/users/{user_id}",
        timeout=10,
        headers={"Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}", "User-Agent": "emergent-app"},
    )
    r.raise_for_status()
    data = r.json()
    emails = [
        e["email_address"].lower()
        for e in data.get("email_addresses", [])
        if (e.get("verification") or {}).get("status") == "verified"
    ]
    name = " ".join(p for p in [data.get("first_name"), data.get("last_name")] if p) or (emails[0].split("@")[0] if emails else "Admin")
    return emails, name


async def current_member(user: dict = Depends(require_user)) -> dict:
    uid = user["user_id"]
    member = await db.users.find_one({"user_id": uid}, {"_id": 0})
    if member is None:
        emails, name = await run_in_threadpool(_clerk_profile, uid)
        is_admin = any(e in admin_emails() for e in emails)
        # Pre-registered profile: not yet linked, or linked in the other environment (copied DB on publish).
        member = await db.users.find_one(
            {"email": {"$in": emails}, "$or": [{"user_id": None}, {"env": {"$ne": ENV}}]}, {"_id": 0}
        )
        if member:
            update = {"user_id": uid, "env": ENV}
            if is_admin:
                update["role"] = "admin"
            await db.users.update_one({"id": member["id"]}, {"$set": update})
            member = {**member, **update}
        elif is_admin:
            # Atomic upsert keyed on the Clerk id: parallel first requests can't create two profiles.
            member = await db.users.find_one_and_update(
                {"user_id": uid},
                {"$setOnInsert": {
                    "id": str(uuid.uuid4()),
                    "email": next(e for e in emails if e in admin_emails()),
                    "name": name,
                    "group": "SMO",
                    "role": "admin",
                    "env": ENV,
                    "created_at": datetime.now(timezone.utc),
                }},
                upsert=True,
                return_document=ReturnDocument.AFTER,
                projection={"_id": 0},
            )
        else:
            raise HTTPException(status_code=403, detail="not_registered")
    if member.get("env") != ENV:
        await db.users.update_one({"id": member["id"]}, {"$set": {"env": ENV}})
    return {**member, "env": ENV, "role": effective_role(member.get("role"))}


async def require_admin(member: dict = Depends(current_member)) -> dict:
    if member["role"] != "admin":
        raise HTTPException(status_code=403, detail="Not allowed")
    return member


def to_member(doc: dict) -> dict:
    return {
        "id": doc["id"],
        "name": doc["name"],
        "email": doc["email"],
        "group": doc["group"],
        "role": effective_role(doc.get("role")),
        "linked": bool(doc.get("user_id")),
        "reminders": doc.get("reminders", True) is not False,
    }
