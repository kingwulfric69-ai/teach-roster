"""Weekly-ahead teaching reminders: platform cron at 08:00 NZ → email every roster member
about the teaching day one week out. Users can opt out on their Home page."""

import hmac
import logging
import os
from datetime import date, datetime, timedelta, timezone
from html import escape

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from pymongo.errors import DuplicateKeyError

from lib.auth import IN_ENV, current_member, require_admin, to_member
from lib.db import db
from lib.email import EmailPaused, from_name, send_email
from lib.roster import now_local
from models.roster import Member, PreferencesIn, ReminderTestOut

router = APIRouter()
logger = logging.getLogger(__name__)
REMINDER_DAYS = 7


def _base_url(request: Request) -> str:
    host = (request.headers.get("x-forwarded-host") or request.headers.get("host", "")).split(",")[0].strip()
    return f"https://{host}"


def _reminder_html(name: str, day: str, sessions: list[dict], member_id: str, base: str) -> str:
    d = date.fromisoformat(day)
    nice = d.strftime("%A %-d %B %Y")
    mine = [s for s in sessions if any(p["id"] == member_id for p in s.get("presenters", []))]
    rows = "".join(
        f'<tr><td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;font-family:Menlo,monospace;font-size:13px;color:#0F172A;white-space:nowrap">'
        f'{escape(s["start"])}&ndash;{escape(s["end"])}</td>'
        f'<td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;font-size:14px;color:#0F172A"><strong>{escape(s["title"])}</strong>'
        f'{" <span style=&quot;color:#9D174D;font-size:11px;font-weight:bold&quot;>PAEDS</span>" if s.get("paeds") else ""}'
        f'<br><span style="font-size:12px;color:#64748B">{escape(", ".join(p["name"] for p in s.get("presenters", [])))} &middot; {escape(s["room"])}</span></td></tr>'
        for s in sessions
    )
    presenting = (
        f'<p style="margin:0 0 16px;padding:12px 14px;background:#E0F2FE;border-radius:8px;color:#075985;font-size:14px">'
        f'<strong>You are presenting:</strong> {escape("; ".join(s["title"] + " (" + s["start"] + ")" for s in mine))}</p>'
        if mine else ""
    )
    link = f"{base}/roster/{day}"
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;padding:24px 0">'
        '<tr><td align="center"><table role="presentation" width="600" cellpadding="0" cellspacing="0" '
        'style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;font-family:Arial,sans-serif">'
        '<tr><td style="background:#0F172A;padding:20px 24px;border-radius:12px 12px 0 0">'
        '<span style="color:#FFFFFF;font-size:18px;font-weight:bold">Nelson ED</span>'
        '<span style="color:#94A3B8;font-size:12px;letter-spacing:2px"> &nbsp;TEACHING ROSTER</span></td></tr>'
        f'<tr><td style="padding:24px">'
        f'<p style="margin:0 0 6px;font-size:12px;color:#64748B;text-transform:uppercase;letter-spacing:1px">Teaching in one week</p>'
        f'<h1 style="margin:0 0 16px;font-size:22px;color:#0F172A">{escape(nice)}</h1>'
        f'<p style="margin:0 0 16px;font-size:14px;color:#334155">Kia ora {escape(name.split(" ")[0])}, here is the teaching roster for next week.</p>'
        f'{presenting}'
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">{rows}</table>'
        f'<p style="margin:24px 0 0"><a href="{escape(link)}" style="display:inline-block;background:#0284C7;color:#FFFFFF;'
        f'text-decoration:none;padding:12px 20px;border-radius:8px;font-size:14px;font-weight:bold">Open the roster</a></p>'
        f'</td></tr><tr><td style="padding:16px 24px;border-top:1px solid #E2E8F0;font-size:11px;color:#94A3B8">'
        f'Sent by {escape(from_name())}. You can turn these reminders off on the app home page. '
        f'We never ask for your password by email.</td></tr></table></td></tr></table>'
    )


async def send_reminders(day: str, base: str, only: dict | None = None) -> int:
    """Email each opted-in, signed-up member about `day`'s sessions. Idempotent per (day, user)."""
    sessions = await db.sessions.find({"date": day}, {"_id": 0}).sort([("start", 1)]).to_list(100)
    if not sessions:
        return 0
    recipients = [only] if only else await db.users.find(
        {**IN_ENV, "user_id": {"$ne": None}, "reminders": {"$ne": False}}, {"_id": 0}
    ).to_list(2000)
    subject = f"Nelson ED teaching next week - {date.fromisoformat(day).strftime('%a %-d %b')}"
    sent = 0
    async def mark(uid: str, status: str):
        if not only:
            await db.reminders_sent.update_one(
                {"date": day, "user_id": uid}, {"$set": {"status": status, "at": datetime.now(timezone.utc)}}, upsert=True
            )

    for u in recipients:
        if not only:
            prev = await db.reminders_sent.find_one({"date": day, "user_id": u["id"]}, {"_id": 0, "status": 1})
            if prev and prev.get("status") != "failed":
                continue
        await mark(u["id"], "pending")
        try:
            await send_email(to=u["email"], subject=subject, html=_reminder_html(u["name"], day, sessions, u["id"], base))
            await mark(u["id"], "sent")
            sent += 1
        except EmailPaused:
            await mark(u["id"], "failed")
            break
        except Exception as e:  # noqa: BLE001 — one bad address must not stop the batch
            logger.error(f"Reminder to {u['id']} failed: {e}")
            await mark(u["id"], "failed")
    logger.info(f"Teaching reminders for {day}: sent {sent}")
    return sent


@router.post("/cron/reminders", status_code=202)
async def cron_reminders(request: Request, background: BackgroundTasks):
    # Cron endpoints must ack 2xx immediately; enqueue/background the actual work.
    secret = os.environ.get("WEBHOOK_CRON_SECRET", "")
    auth = request.headers.get("authorization", "")
    if not secret or not auth.lower().startswith("bearer ") or not hmac.compare_digest(auth[7:].encode(), secret.encode()):
        raise HTTPException(status_code=401, detail="Unauthorized")
    try:
        envelope = await request.json()
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid body")
    if not isinstance(envelope, dict):
        raise HTTPException(status_code=400, detail="Invalid body")
    run_id = request.headers.get("x-webhook-id") or envelope.get("run_id")
    if run_id:
        try:
            await db.cron_runs.insert_one({"_id": str(run_id), "at": datetime.now(timezone.utc)})
        except DuplicateKeyError:
            return {"status": "duplicate"}
    day = (now_local().date() + timedelta(days=REMINDER_DAYS)).isoformat()
    background.add_task(send_reminders, day, _base_url(request))
    return {"status": "accepted", "date": day}


@router.patch("/me/preferences", response_model=Member)
async def update_preferences(body: PreferencesIn, member: dict = Depends(current_member)):
    await db.users.update_one({"id": member["id"]}, {"$set": {"reminders": body.reminders}})
    return to_member({**member, "reminders": body.reminders})


@router.post("/reminders/test", response_model=ReminderTestOut)
async def test_reminder(request: Request, admin: dict = Depends(require_admin)):
    """Send the admin (only) a preview of the next teaching day's reminder."""
    today = now_local().date().isoformat()
    nxt = await db.sessions.find_one({"date": {"$gte": today}}, {"_id": 0, "date": 1}, sort=[("date", 1), ("start", 1)])
    if not nxt:
        raise HTTPException(status_code=404, detail="No upcoming teaching to preview")
    sessions = await db.sessions.count_documents({"date": nxt["date"]})
    await send_reminders(nxt["date"], _base_url(request), only=admin)
    return {"sent_to": admin["email"], "date": nxt["date"], "sessions": sessions}
