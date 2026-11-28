# Nelson ED Teaching Roster — SPEC

Web + mobile teaching roster for Nelson ED (NZ). FastAPI + Mongo backend, Vite React frontend.
Timezone: `APP_TZ=Pacific/Auckland` — "now"/"today"/"session has passed" are computed server-side.

## Auth & roles
- Emergent-managed Clerk, email + password (`clerk_init sign_in=["email"]`). Password change via Clerk
  user profile (header "Password" button / UserButton → Manage account → Security).
- Access is admin-gated: admin pre-registers people (name, email, professional group, role) on /admin.
  The person signs up at /sign-up with that email; on first sign-in `lib/auth.current_member` links the
  Clerk user to the profile by **verified** email. Unknown email → 403 `not_registered` ("Account not
  yet activated" screen). Emails in `ADMIN_EMAIL` become admin automatically (profile auto-created).
- Roles (code): `admin`, `member`. Professional groups: RMO, SMO, NP, MDT, Guest.
- Any member (incl. Guest) can book/edit/delete sessions and add rooms. Admin-only: user CRUD,
  role/group changes, deleting rooms. Keeps ≥1 admin; admin cannot remove self.

## Data (Mongo)
- users {id, user_id (Clerk id | null until sign-up), email, name, group, role, env, created_at}
- rooms {id, name} (seeded by `python seed.py`)
- sessions {id, date YYYY-MM-DD, start/end HH:MM (24h), room, title, presenters [{id,name}],
  domains [ACEM 2022 domains], me_subdomains [Medical Expertise subdomains], paeds bool, created_by}
- attendance {id, session_id, user_id(profile id), rating 1-5, comment?, created_at} unique(session,user)
- Curriculum list is code: `backend/lib/curriculum.py` (8 domains; ME = Foundations / Principles of
  Practice / Clinical Management 3.1–3.23).

## Key flows / endpoints (all /api)
- GET /me, GET /home (my next presenting session, next teaching day roster, sessions awaiting my attendance)
- /users (GET any member; POST/PATCH/DELETE admin), /rooms (GET/POST any; DELETE admin), GET /curriculum
- /sessions?start&end, /sessions/{id} GET/PUT/DELETE, POST /sessions (presenter_ids≥1, domains≥1, paeds required)
- POST /sessions/{id}/attendance — only after session end time; presenters excluded (auto-counted); 409 duplicate
- GET /reports/summary|pdf?start&end — attendance % of delivered rostered hours per user grouped by
  professional group (presenting counts as attending), domain coverage pie, ME breakdown, paeds %, gaps
  (domains + clinical-management areas with no session in 90 days)
- GET /certificate|certificate/pdf?year — CME certificate (presented/attended counts + hours, session log)

## Frontend routes
/sign-in, /sign-up, / (home), /roster (month grid, Mon-start), /roster/:date (day booking),
/reports, /certificate, /admin (admin only).
