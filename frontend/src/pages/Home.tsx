import { Link } from "react-router-dom";
import { useState } from "react";
import { formatDistanceStrict, parseISO } from "date-fns";
import { ArrowRight, BellRing, CalendarPlus, CalendarDays, ClipboardCheck, MapPin, Mic2 } from "lucide-react";
import { motion } from "motion/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiPatch, errorMessage } from "@/lib/api";
import { useHome } from "@/lib/queries";
import type { Member, PreferencesIn, Session } from "@/lib/types";
import { firstName, fmt } from "@/lib/format";
import { buttonVariants } from "@/components/ui/button";
import { GroupBadge, PaedsBadge, SectionLabel } from "@/components/common/GroupBadge";
import { SessionCard } from "@/components/roster/SessionCard";
import { AttendanceDialog } from "@/components/attendance/AttendanceDialog";

const rise = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 } };

export default function HomePage() {
  const home = useHome();
  const [attend, setAttend] = useState<Session | null>(null);
  const d = home.isError ? undefined : home.data;
  const next = d?.next_session;

  return (
    <div className="space-y-8">
      <motion.section {...rise} transition={{ duration: 0.35 }} className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <SectionLabel>{d ? fmt(d.today, "EEEE d MMMM yyyy") : "Nelson ED"}</SectionLabel>
          <h1 className="mt-1 font-heading text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl" data-testid="home-greeting">
            Kia ora{d ? `, ${firstName(d.me.name)}` : ""}
          </h1>
          {d && (
            <div className="mt-2 flex items-center gap-2 text-sm text-slate-500">
              <GroupBadge group={d.me.group} /> {d.me.role === "admin" && <span className="font-medium">Roster administrator</span>}
            </div>
          )}
        </div>
        <Link to="/roster" className={buttonVariants({ className: "h-11 bg-[#0284C7] px-5 hover:bg-[#0369A1]" })} data-testid="home-full-roster-link">
          <CalendarDays className="size-4" /> View full roster
        </Link>
      </motion.section>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {/* My next session */}
          <motion.section
            {...rise}
            transition={{ duration: 0.35, delay: 0.05 }}
            className="relative overflow-hidden rounded-2xl bg-[#0F172A] p-6 text-white sm:p-8"
            data-testid="home-next-session-card"
          >
            <div className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-[#0284C7]/30 blur-3xl" />
            <p className="relative text-xs font-semibold uppercase tracking-wider text-sky-300">Your next teaching session</p>
            {home.isLoading && <div className="relative mt-4 h-24 animate-pulse rounded-lg bg-white/5" />}
            {!home.isLoading && next && (
              <div className="relative mt-3">
                <h2 className="font-heading text-2xl font-bold leading-tight sm:text-3xl" data-testid="home-next-session-title">
                  {next.title}
                </h2>
                <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-300">
                  <span className="font-semibold text-white">{fmt(next.date, "EEEE d MMMM")}</span>
                  <span className="font-mono text-white">{next.start}–{next.end}</span>
                  <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" />{next.room}</span>
                  {next.paeds && <PaedsBadge />}
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-sky-200" data-testid="home-next-session-countdown">
                    {d && next.date === d.today ? "Today" : `In ${formatDistanceStrict(parseISO(next.date), parseISO(d?.today ?? next.date))}`}
                  </span>
                  <Link to={`/roster/${next.date}`} className="inline-flex items-center gap-1 text-sm font-semibold text-sky-300 transition-colors hover:text-white" data-testid="home-next-session-open-day-link">
                    Open day <ArrowRight className="size-4" />
                  </Link>
                </div>
              </div>
            )}
            {!home.isLoading && !next && (
              <div className="relative mt-3" data-testid="home-next-session-empty">
                <h2 className="font-heading text-2xl font-bold">You're not rostered to present yet</h2>
                <p className="mt-2 max-w-md text-sm text-slate-400">
                  Pick a date on the roster and book a session — choose the room, time and ACEM curriculum domains.
                </p>
                <Link to="/roster" className={buttonVariants({ variant: "secondary", className: "mt-5 h-10" })} data-testid="home-book-session-link">
                  <CalendarPlus className="size-4" /> Book a session
                </Link>
              </div>
            )}
          </motion.section>

          {/* Next teaching day roster */}
          <motion.section {...rise} transition={{ duration: 0.35, delay: 0.1 }} className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" data-testid="home-next-day-roster">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <SectionLabel>Next teaching day</SectionLabel>
                <h2 className="mt-1 font-heading text-xl font-bold text-slate-900" data-testid="home-next-day-date">
                  {d?.next_day ? fmt(d.next_day, "EEEE d MMMM") : "No upcoming teaching"}
                </h2>
              </div>
              {d?.next_day && (
                <Link to={`/roster/${d.next_day}`} className="inline-flex items-center gap-1 text-sm font-semibold text-[#0284C7] hover:underline" data-testid="home-next-day-open-link">
                  Day view <ArrowRight className="size-4" />
                </Link>
              )}
            </div>
            <div className="space-y-3">
              {home.isLoading && [0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-100" />)}
              {d?.next_day_sessions.map((s) => <SessionCard key={s.id} session={s} compact onAttend={setAttend} />)}
              {!home.isLoading && !d?.next_day_sessions.length && (
                <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                  Nothing booked yet. <Link to="/roster" className="font-semibold text-[#0284C7] hover:underline">Open the roster</Link> to add sessions.
                </p>
              )}
            </div>
            <Link to="/roster" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-slate-700 hover:text-[#0284C7]" data-testid="home-view-full-roster-link">
              View the full roster <ArrowRight className="size-4" />
            </Link>
          </motion.section>
        </div>

        <motion.aside {...rise} transition={{ duration: 0.35, delay: 0.15 }} className="space-y-6 lg:col-span-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" data-testid="home-pending-attendance">
            <div className="mb-4 flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-amber-50 text-amber-700"><ClipboardCheck className="size-5" /></span>
              <div>
                <h2 className="font-heading text-lg font-bold text-slate-900">Mark your attendance</h2>
                <p className="text-xs text-slate-500">Sessions from the last 30 days · feedback required</p>
              </div>
            </div>
            <ul className="divide-y divide-slate-100">
              {d?.pending_attendance.map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-3" data-testid={`pending-attendance-item-${s.id}`}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{s.title}</p>
                    <p className="text-xs text-slate-500">
                      {fmt(s.date, "EEE d MMM")} · <span className="font-mono">{s.start}</span> · {s.room}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttend(s)}
                    data-testid={`pending-attendance-mark-button-${s.id}`}
                    className="shrink-0 rounded-lg bg-[#0284C7] px-3 py-2 text-xs font-semibold text-white transition-colors duration-200 hover:bg-[#0369A1]"
                  >
                    Mark attended
                  </button>
                </li>
              ))}
              {d && d.pending_attendance.length === 0 && (
                <li className="py-4 text-sm text-slate-500" data-testid="pending-attendance-empty">You're all caught up.</li>
              )}
            </ul>
          </section>

          <section className="grid grid-cols-2 gap-3">
            <QuickLink to="/reports" title="Reports" body="Attendance & curriculum coverage" testId="home-quick-reports-link" />
            <QuickLink to="/certificate" title="CME certificate" body="Download your annual summary" testId="home-quick-cme-link" />
          </section>
          {d && <ReminderToggle on={d.me.reminders} />}
          <p className="flex items-start gap-2 px-1 text-xs leading-relaxed text-slate-500">
            <Mic2 className="mt-0.5 size-3.5 shrink-0" /> Presenters are counted as attending their own sessions automatically.
          </p>
        </motion.aside>
      </div>

      <AttendanceDialog session={attend} onClose={() => setAttend(null)} />
    </div>
  );
}

function ReminderToggle({ on }: { on: boolean }) {
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: (body: PreferencesIn) => apiPatch<Member>("/me/preferences", body),
    onSuccess: (me) => {
      qc.invalidateQueries({ queryKey: ["home"] });
      qc.invalidateQueries({ queryKey: ["me"] });
      toast.success(me.reminders ? "Email reminders on" : "Email reminders off");
    },
    onError: (e) => toast.error(errorMessage(e, "Could not update preference")),
  });
  return (
    <section className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4" data-testid="home-reminder-card">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700"><BellRing className="size-5" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900">Email reminders</p>
        <p className="text-xs text-slate-500">The teaching roster, one week ahead at 08:00</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Email reminders"
        disabled={m.isPending}
        onClick={() => m.mutate({ reminders: !on })}
        data-testid="home-reminder-toggle"
        className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors duration-200 disabled:cursor-wait disabled:opacity-70 ${on ? "bg-[#0284C7]" : "bg-slate-300"}`}
      >
        <span className={`pointer-events-none absolute left-1 top-1 block size-5 rounded-full bg-white shadow transition-transform duration-200 ${on ? "translate-x-5" : "translate-x-0"}`} />
      </button>
    </section>
  );
}

function QuickLink({ to, title, body, testId }: { to: string; title: string; body: string; testId: string }) {
  return (
    <Link
      to={to}
      data-testid={testId}
      className="group rounded-2xl border border-slate-200 bg-white p-4 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-sky-300"
    >
      <p className="font-heading text-sm font-bold text-slate-900">{title}</p>
      <p className="mt-1 text-xs text-slate-500">{body}</p>
      <ArrowRight className="mt-3 size-4 text-slate-400 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[#0284C7]" />
    </Link>
  );
}
