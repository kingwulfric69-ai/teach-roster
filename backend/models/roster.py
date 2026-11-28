"""Pydantic models for the teaching roster. Mirrored by hand in frontend/src/lib/types.ts."""

from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field

Group = Literal["RMO", "SMO", "NP", "MDT", "Guest"]
GROUPS: list[str] = ["RMO", "SMO", "NP", "MDT", "Guest"]

DATE_RE = r"^\d{4}-\d{2}-\d{2}$"
TIME_RE = r"^([01]\d|2[0-3]):[0-5]\d$"


# ---- users ----
class Member(BaseModel):
    id: str
    name: str
    email: str
    group: Group
    role: str
    linked: bool
    reminders: bool


class PreferencesIn(BaseModel):
    reminders: bool


class ReminderTestOut(BaseModel):
    sent_to: str
    date: str
    sessions: int


class UserCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    group: Group
    role: str = "member"


class UserUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    group: Optional[Group] = None
    role: Optional[str] = None


class UsersResponse(BaseModel):
    roles: list[str]
    groups: list[str]
    users: list[Member]


# ---- rooms ----
class Room(BaseModel):
    id: str
    name: str


class RoomCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)


# ---- curriculum ----
class CurriculumGroup(BaseModel):
    category: str
    items: list[str]


class CurriculumOut(BaseModel):
    domains: list[str]
    me_domain: str
    me_groups: list[CurriculumGroup]


# ---- sessions ----
class Presenter(BaseModel):
    id: str
    name: str


class SessionIn(BaseModel):
    date: str = Field(pattern=DATE_RE)
    start: str = Field(pattern=TIME_RE)
    end: str = Field(pattern=TIME_RE)
    room: str = Field(min_length=1, max_length=80)
    title: str = Field(min_length=1, max_length=200)
    presenter_ids: list[str] = Field(min_length=1)
    domains: list[str] = Field(min_length=1)
    me_subdomains: list[str] = []
    paeds: bool


class SessionOut(BaseModel):
    id: str
    date: str
    start: str
    end: str
    room: str
    title: str
    presenters: list[Presenter]
    domains: list[str]
    me_subdomains: list[str]
    paeds: bool
    is_past: bool
    duration_hours: float
    attendee_count: int
    my_attended: bool
    i_present: bool
    avg_rating: Optional[float]


class AttendanceIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: Optional[str] = Field(default=None, max_length=1000)


class AttendanceOut(BaseModel):
    id: str
    session_id: str
    rating: int
    comment: Optional[str]
    created_at: datetime


class HomeOut(BaseModel):
    today: str
    me: Member
    next_session: Optional[SessionOut]
    next_day: Optional[str]
    next_day_sessions: list[SessionOut]
    pending_attendance: list[SessionOut]


# ---- reports ----
class UserAttendance(BaseModel):
    id: str
    name: str
    sessions_attended: int
    attended_hours: float
    pct: float


class GroupAttendance(BaseModel):
    group: str
    average_pct: float
    users: list[UserAttendance]


class CoverageItem(BaseModel):
    name: str
    count: int
    pct: float


class PaedsSummary(BaseModel):
    paeds_count: int
    total: int
    pct: float


class Gap(BaseModel):
    area: str
    kind: Literal["domain", "subdomain"]
    last_date: Optional[str]
    days_since: Optional[int]


class ReportSummary(BaseModel):
    start: str
    end: str
    total_sessions: int
    past_sessions: int
    total_rostered_hours: float
    attendance: list[GroupAttendance]
    coverage: list[CoverageItem]
    me_coverage: list[CoverageItem]
    paeds: PaedsSummary
    gaps: list[Gap]


class CertSession(BaseModel):
    date: str
    start: str
    end: str
    title: str
    room: str
    hours: float


class CertificateOut(BaseModel):
    year: int
    name: str
    group: str
    presented_count: int
    presented_hours: float
    attended_count: int
    attended_hours: float
    presented: list[CertSession]
    attended: list[CertSession]
