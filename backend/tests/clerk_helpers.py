"""Test helpers: create Clerk dev users, session tokens and sign-in tickets; link app profiles."""

import json
import os
import urllib.error
import urllib.request

from dotenv import load_dotenv

load_dotenv("/app/backend/.env")
SK = os.environ["CLERK_SECRET_KEY"]


def bapi(path: str, body: dict | None = None, method: str = "POST"):
    req = urllib.request.Request(
        "https://api.clerk.com/v1" + path,
        data=json.dumps(body).encode() if body is not None else None,
        method=method,
        headers={"Authorization": "Bearer " + SK, "Content-Type": "application/json", "User-Agent": "emergent-test"},
    )
    return json.load(urllib.request.urlopen(req))


def get_or_create_user(email: str, first: str, last: str, password: str = "Test-pass-12345!") -> dict:
    found = bapi(f"/users?email_address={urllib.request.quote(email)}", method="GET")
    if found:
        return found[0]
    return bapi("/users", {"email_address": [email], "password": password, "first_name": first, "last_name": last,
                           "skip_password_checks": True})


def token_for(user_id: str, seconds: int = 3600) -> str:
    session = bapi("/sessions", {"user_id": user_id})
    return bapi(f"/sessions/{session['id']}/tokens", {"expires_in_seconds": seconds})["jwt"]


def ticket_for(user_id: str) -> str:
    return bapi("/sign_in_tokens", {"user_id": user_id, "expires_in_seconds": 3600})["token"]


if __name__ == "__main__":
    import sys
    from pymongo import MongoClient

    db = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
    accounts = [
        ("admin+clerk_test@example.com", "Test", "Admin", "SMO", "admin"),
        ("rmo+clerk_test@example.com", "Test", "Registrar", "RMO", "member"),
    ]
    out = {}
    for email, first, last, group, role in accounts:
        u = get_or_create_user(email, first, last)
        db.users.update_one(
            {"email": email},
            {"$set": {"user_id": u["id"], "name": f"{first} {last}", "group": group, "role": role, "env": "preview"},
             "$setOnInsert": {"id": __import__("uuid").uuid4().hex, "email": email}},
            upsert=True,
        )
        key = role
        out[key] = {"user_id": u["id"], "token": token_for(u["id"]), "ticket": ticket_for(u["id"])}
    json.dump(out, sys.stdout)
