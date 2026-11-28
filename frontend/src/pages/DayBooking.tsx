import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { addDays, format, isValid, parseISO } from "date-fns";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CalendarPlus, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { apiDelete, errorMessage } from "@/lib/api";
import { invalidateRoster, useSessions } from "@/lib/queries";
import type { Session } from "@/lib/types";
import { isoDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SectionLabel } from "@/components/common/GroupBadge";
import { SessionCard } from "@/components/roster/SessionCard";
import { SessionFormSheet } from "@/components/roster/SessionForm";
import { AttendanceDialog } from "@/components/attendance/AttendanceDialog";

export default function DayBookingPage() {
  const { date = "" } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const parsed = parseISO(date);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && isValid(parsed);
  const sessions = useSessions(date, date);
  // Gap booking from Reports: /roster/:date?area=...&kind=domain|subdomain opens a prefilled form.
  const [prefill] = useState(() => {
    const area = params.get("area");
    if (!area) return null;
    return params.get("kind") === "subdomain"
      ? { domains: ["Medical Expertise"], me_subdomains: [area] }
      : { domains: [area], me_subdomains: [] };
  });
  const [formOpen, setFormOpenState] = useState(!!prefill);
  const [usePrefill, setUsePrefill] = useState(!!prefill);
  const setFormOpen = (o: boolean) => {
    setFormOpenState(o);
    if (!o && usePrefill) {
      setUsePrefill(false);
      setParams({}, { replace: true });
    }
  };
  const [editing, setEditing] = useState<Session | null>(null);
  const [deleting, setDeleting] = useState<Session | null>(null);
  const [attend, setAttend] = useState<Session | null>(null);

  const del = useMutation({
    mutationFn: (id: string) => apiDelete<void>(`/sessions/${id}`),
    onSuccess: () => {
      invalidateRoster(qc);
      toast.success("Session removed");
      setDeleting(null);
    },
    onError: (e) => toast.error(errorMessage(e, "Could not delete session")),
  });

  if (!valid) return <p className="text-slate-600">Invalid date. <Link to="/roster" className="text-[#0284C7] underline">Back to roster</Link></p>;

  const list = sessions.isError ? [] : sessions.data ?? [];
  const totalHours = list.reduce((a, s) => a + s.duration_hours, 0);
  const shift = (n: number) => navigate(`/roster/${isoDate(addDays(parsed, n))}`);

  return (
    <div className="space-y-6">
      <Link to={`/roster?m=${date.slice(0, 7)}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition-colors hover:text-[#0284C7]" data-testid="day-back-to-month-link">
        <ArrowLeft className="size-4" /> {format(parsed, "MMMM yyyy")}
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" className="size-11" aria-label="Previous day" onClick={() => shift(-1)} data-testid="day-prev-button">
            <ChevronLeft className="size-5" />
          </Button>
          <div>
            <SectionLabel>{format(parsed, "EEEE")}</SectionLabel>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl" data-testid="day-title">
              {format(parsed, "d MMMM yyyy")}
            </h1>
          </div>
          <Button variant="outline" size="icon" className="size-11" aria-label="Next day" onClick={() => shift(1)} data-testid="day-next-button">
            <ChevronRight className="size-5" />
          </Button>
        </div>
        <Button
          className="h-11 bg-[#0284C7] px-5 hover:bg-[#0369A1]"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          data-testid="day-book-session-button"
        >
          <CalendarPlus className="size-4" /> Book session
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-3 lg:col-span-8" data-testid="day-session-list">
          {sessions.isLoading && [0, 1].map((i) => <div key={i} className="h-32 animate-pulse rounded-xl bg-slate-100" />)}
          {!sessions.isLoading && list.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center" data-testid="day-empty-state">
              <p className="font-heading text-lg font-bold text-slate-900">No teaching booked</p>
              <p className="mt-1 text-sm text-slate-500">Book the first session for this day.</p>
              <Button variant="outline" className="mt-4" onClick={() => { setEditing(null); setFormOpen(true); }} data-testid="day-empty-book-button">
                <CalendarPlus className="size-4" /> Book session
              </Button>
            </div>
          )}
          {list.map((s) => (
            <SessionCard
              key={s.id}
              session={s}
              onAttend={setAttend}
              onEdit={(x) => { setEditing(x); setFormOpen(true); }}
              onDelete={setDeleting}
            />
          ))}
        </section>
        <aside className="lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5" data-testid="day-summary">
            <SectionLabel>Day summary</SectionLabel>
            <dl className="mt-3 grid grid-cols-2 gap-4">
              <div><dt className="text-xs text-slate-500">Sessions</dt><dd className="font-heading text-2xl font-bold text-slate-900">{list.length}</dd></div>
              <div><dt className="text-xs text-slate-500">Teaching hours</dt><dd className="font-heading text-2xl font-bold text-slate-900">{totalHours.toFixed(1)}</dd></div>
              <div><dt className="text-xs text-slate-500">Paeds sessions</dt><dd className="font-heading text-2xl font-bold text-pink-700">{list.filter((s) => s.paeds).length}</dd></div>
              <div><dt className="text-xs text-slate-500">Rooms used</dt><dd className="font-heading text-2xl font-bold text-slate-900">{new Set(list.map((s) => s.room)).size}</dd></div>
            </dl>
            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              Attendance can be self-marked once a session's finish time has passed. Feedback (1–5) is required.
            </p>
          </div>
        </aside>
      </div>

      <SessionFormSheet open={formOpen} date={date} session={editing} prefill={usePrefill ? prefill : null} onOpenChange={setFormOpen} />
      <AttendanceDialog session={attend} onClose={() => setAttend(null)} />

      <Dialog open={!!deleting} onOpenChange={(o: boolean) => !o && setDeleting(null)}>
        <DialogContent className="sm:max-w-md" data-testid="delete-session-dialog">
          <DialogHeader>
            <DialogTitle>Delete this session?</DialogTitle>
            <DialogDescription>
              "{deleting?.title}" and any attendance recorded for it will be removed. This can't be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)} data-testid="delete-session-cancel-button">Cancel</Button>
            <Button variant="destructive" disabled={del.isPending} onClick={() => deleting && del.mutate(deleting.id)} data-testid="delete-session-confirm-button">
              Delete session
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
