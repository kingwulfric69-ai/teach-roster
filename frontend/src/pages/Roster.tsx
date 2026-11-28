import { useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useHome, useSessions } from "@/lib/queries";
import type { Session } from "@/lib/types";
import { isoDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SectionLabel } from "@/components/common/GroupBadge";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function RosterPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const home = useHome();
  const today = home.data?.today ?? isoDate(new Date());
  const month = startOfMonth(parseISO(`${params.get("m") ?? today.slice(0, 7)}-01`));

  const days = useMemo(
    () => eachDayOfInterval({ start: startOfWeek(month, { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }) }),
    [month.getTime()], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const start = isoDate(days[0]);
  const end = isoDate(days[days.length - 1]);
  const sessions = useSessions(start, end);
  const byDate = useMemo(() => {
    const m: Record<string, Session[]> = {};
    for (const s of sessions.isError ? [] : sessions.data ?? []) (m[s.date] ??= []).push(s);
    return m;
  }, [sessions.data, sessions.isError]);

  const go = (n: number) => setParams({ m: format(addMonths(month, n), "yyyy-MM") });
  const monthSessions = (sessions.data ?? []).filter((s) => s.date.startsWith(format(month, "yyyy-MM")));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <SectionLabel>Teaching roster</SectionLabel>
          <h1 className="mt-1 font-heading text-3xl font-bold tracking-tight text-slate-900" data-testid="roster-month-title">
            {format(month, "MMMM yyyy")}
          </h1>
          <p className="mt-1 text-sm text-slate-500">Select a day to view or book teaching sessions.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" aria-label="Previous month" onClick={() => go(-1)} data-testid="roster-prev-month-button" className="size-11">
            <ChevronLeft className="size-5" />
          </Button>
          <Button variant="outline" onClick={() => setParams({})} data-testid="roster-today-button" className="h-11 px-4">
            Today
          </Button>
          <Button variant="outline" size="icon" aria-label="Next month" onClick={() => go(1)} data-testid="roster-next-month-button" className="size-11">
            <ChevronRight className="size-5" />
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]" data-testid="roster-calendar-grid">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
          {WEEKDAYS.map((w) => (
            <div key={w} className="px-2 py-2.5 text-center text-[11px] font-bold uppercase tracking-wider text-slate-500 sm:text-left sm:px-3">
              {w}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day) => {
            const iso = isoDate(day);
            const list = byDate[iso] ?? [];
            const inMonth = isSameMonth(day, month);
            const isToday = iso === today;
            const weekend = day.getDay() === 0 || day.getDay() === 6;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => navigate(`/roster/${iso}`)}
                data-testid={`calendar-day-${iso}`}
                className={cn(
                  "group relative flex min-h-[72px] flex-col items-stretch border-b border-r border-slate-100 p-1.5 text-left transition-colors duration-150 hover:bg-sky-50/60 sm:min-h-[124px] sm:p-2 [&:nth-child(7n)]:border-r-0",
                  !inMonth && "bg-slate-50/70",
                  weekend && inMonth && "bg-slate-50/40",
                )}
              >
                <span
                  className={cn(
                    "mb-1 grid size-7 place-items-center rounded-full text-[13px] font-semibold",
                    isToday ? "bg-[#0284C7] text-white" : inMonth ? "text-slate-800" : "text-slate-400",
                  )}
                >
                  {day.getDate()}
                </span>
                {/* desktop chips */}
                <div className="hidden space-y-1 sm:block">
                  {list.slice(0, 3).map((s) => (
                    <div
                      key={s.id}
                      className={cn(
                        "truncate rounded-md border-l-[3px] px-1.5 py-1 text-[11px] leading-tight",
                        s.i_present ? "border-[#0284C7] bg-sky-50 text-sky-900" : "border-slate-400 bg-slate-100 text-slate-700",
                        s.paeds && "border-pink-500",
                      )}
                      data-testid={`calendar-session-chip-${s.id}`}
                    >
                      <span className="font-mono font-semibold">{s.start}</span> {s.title}
                    </div>
                  ))}
                  {list.length > 3 && <div className="px-1 text-[11px] font-semibold text-slate-500">+{list.length - 3} more</div>}
                </div>
                {/* mobile dots */}
                {list.length > 0 && (
                  <div className="mt-auto flex flex-wrap gap-1 sm:hidden">
                    {list.slice(0, 4).map((s) => (
                      <span key={s.id} className={cn("size-1.5 rounded-full", s.paeds ? "bg-pink-500" : "bg-[#0284C7]")} />
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-1 rounded bg-[#0284C7]" /> You're presenting</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-1 rounded bg-pink-500" /> Paeds component</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-1 rounded bg-slate-400" /> Teaching session</span>
      </div>

      {/* Mobile agenda for the month */}
      <section className="space-y-2 sm:hidden" data-testid="roster-mobile-agenda">
        <SectionLabel>This month</SectionLabel>
        {monthSessions.length === 0 && <p className="text-sm text-slate-500">No sessions booked this month.</p>}
        {monthSessions.map((s) => (
          <Link key={s.id} to={`/roster/${s.date}`} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3" data-testid={`agenda-item-${s.id}`}>
            <div className="w-12 text-center">
              <div className="text-[10px] font-bold uppercase text-slate-500">{format(parseISO(s.date), "EEE")}</div>
              <div className="font-heading text-lg font-bold text-slate-900">{format(parseISO(s.date), "d")}</div>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">{s.title}</p>
              <p className="text-xs text-slate-500"><span className="font-mono">{s.start}–{s.end}</span> · {s.room}</p>
            </div>
            {s.paeds && <span className="size-2 rounded-full bg-pink-500" />}
          </Link>
        ))}
      </section>
    </div>
  );
}
