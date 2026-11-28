// Hand-written mirrors of backend/models/roster.py — keep in sync.
export type Group = "RMO" | "SMO" | "NP" | "MDT" | "Guest";
export const GROUPS: Group[] = ["RMO", "SMO", "NP", "MDT", "Guest"];

export interface Member {
  id: string;
  name: string;
  email: string;
  group: Group;
  role: string;
  linked: boolean;
  reminders: boolean;
}

export interface PreferencesIn {
  reminders: boolean;
}

export interface ReminderTestOut {
  sent_to: string;
  date: string;
  sessions: number;
}

export interface UserCreate {
  name: string;
  email: string;
  group: Group;
  role: string;
}

export interface UserUpdate {
  name?: string;
  group?: Group;
  role?: string;
}

export interface UsersResponse {
  roles: string[];
  groups: string[];
  users: Member[];
}

export interface Room {
  id: string;
  name: string;
}

export interface CurriculumGroup {
  category: string;
  items: string[];
}

export interface Curriculum {
  domains: string[];
  me_domain: string;
  me_groups: CurriculumGroup[];
}

export interface Presenter {
  id: string;
  name: string;
}

export interface SessionIn {
  date: string;
  start: string;
  end: string;
  room: string;
  title: string;
  presenter_ids: string[];
  domains: string[];
  me_subdomains: string[];
  paeds: boolean;
}

export interface Session {
  id: string;
  date: string;
  start: string;
  end: string;
  room: string;
  title: string;
  presenters: Presenter[];
  domains: string[];
  me_subdomains: string[];
  paeds: boolean;
  is_past: boolean;
  duration_hours: number;
  attendee_count: number;
  my_attended: boolean;
  i_present: boolean;
  avg_rating: number | null;
}

export interface AttendanceIn {
  rating: number;
  comment: string | null;
}

export interface Attendance {
  id: string;
  session_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
}

export interface Home {
  today: string;
  me: Member;
  next_session: Session | null;
  next_day: string | null;
  next_day_sessions: Session[];
  pending_attendance: Session[];
}

export interface UserAttendance {
  id: string;
  name: string;
  sessions_attended: number;
  attended_hours: number;
  pct: number;
}

export interface GroupAttendance {
  group: string;
  average_pct: number;
  users: UserAttendance[];
}

export interface CoverageItem {
  name: string;
  count: number;
  pct: number;
}

export interface PaedsSummary {
  paeds_count: number;
  total: number;
  pct: number;
}

export interface Gap {
  area: string;
  kind: "domain" | "subdomain";
  last_date: string | null;
  days_since: number | null;
}

export interface ReportSummary {
  start: string;
  end: string;
  total_sessions: number;
  past_sessions: number;
  total_rostered_hours: number;
  attendance: GroupAttendance[];
  coverage: CoverageItem[];
  me_coverage: CoverageItem[];
  paeds: PaedsSummary;
  gaps: Gap[];
}

export interface CertSession {
  date: string;
  start: string;
  end: string;
  title: string;
  room: string;
  hours: number;
}

export interface Certificate {
  year: number;
  name: string;
  group: string;
  presented_count: number;
  presented_hours: number;
  attended_count: number;
  attended_hours: number;
  presented: CertSession[];
  attended: CertSession[];
}
