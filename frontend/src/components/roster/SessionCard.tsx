import { Baby, CheckCircle2, Clock, MapPin, Mic2, Pencil, Star, Trash2, Users } from "lucide-react";
import type { Session } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PaedsBadge } from "@/components/common/GroupBadge";

interface Props {
  session: Session;
  onEdit?: (s: Session) => void;
  onDelete?: (s: Session) => void;
  onAttend?: (s: Session) => void;
  compact?: boolean;
}

export function SessionStatus({ s }: { s: Session }) {
  if (s.i_present)
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700" data-testid="session-status-presenting">
        <Mic2 className="size-3.5" /> Presenting
      </span>
    );
  if (s.my_attended)
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700" data-testid="session-status-attended">
        <CheckCircle2 className="size-3.5" /> Attended
      </span>
    );
  if (s.is_past)
    return (
      <span className="text-xs font-semibold text-amber-700" data-testid="session-status-awaiting">
        Awaiting attendance
      </span>
    );
  return (
    <span className="text-xs font-semibold text-sky-700" data-testid="session-status-upcoming">
      Upcoming
    </span>
  );
}

export function SessionCard({ session: s, onEdit, onDelete, onAttend, compact }: Props) {
  const canAttend = s.is_past && !s.my_attended && !s.i_present;
  return (
    <article
      data-testid={`session-card-${s.id}`}
      className={cn(
        "group relative flex gap-4 rounded-xl border border-slate-200 bg-white p-4 transition-[box-shadow,border-color] duration-200 hover:border-slate-300 hover:shadow-[0_4px_16px_-8px_rgba(15,23,42,0.18)]",
        compact && "p-3",
      )}
    >
      <div className="w-[72px] shrink-0 border-r border-slate-100 pr-3">
        <div className="font-mono text-[15px] font-semibold text-slate-900" data-testid="session-card-start">{s.start}</div>
        <div className="font-mono text-xs text-slate-400">{s.end}</div>
        <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
          <Clock className="size-3" />
          {s.duration_hours}h
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-heading text-[15px] font-bold leading-snug text-slate-900" data-testid="session-card-title">
            {s.title}
          </h3>
          {s.paeds && <PaedsBadge />}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-slate-600">
          <span className="inline-flex items-center gap-1.5" data-testid="session-card-presenters">
            <Mic2 className="size-3.5 text-slate-400" />
            {s.presenters.map((p) => p.name).join(", ")}
          </span>
          <span className="inline-flex items-center gap-1.5" data-testid="session-card-room">
            <MapPin className="size-3.5 text-slate-400" />
            {s.room}
          </span>
          {s.is_past && (
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <Users className="size-3.5 text-slate-400" />
              {s.attendee_count} attended
              {s.avg_rating != null && (
                <span className="inline-flex items-center gap-0.5">
                  · <Star className="size-3 fill-amber-400 text-amber-400" /> {s.avg_rating.toFixed(1)}
                </span>
              )}
            </span>
          )}
        </div>
        {!compact && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {s.domains.map((d) => (
              <span key={d} className="rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800">
                {d}
              </span>
            ))}
            {s.me_subdomains.map((d) => (
              <span key={d} className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                {d}
              </span>
            ))}
            {s.paeds && <Baby className="size-4 text-pink-700" aria-label="Paediatric component" />}
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <SessionStatus s={s} />
          <div className="ml-auto flex items-center gap-1.5">
            {canAttend && onAttend && (
              <Button
                size="sm"
                onClick={() => onAttend(s)}
                data-testid={`session-mark-attended-button-${s.id}`}
                className="bg-[#0284C7] hover:bg-[#0369A1]"
              >
                <CheckCircle2 className="size-4" /> Mark attended
              </Button>
            )}
            {onEdit && (
              <Button size="icon-sm" variant="ghost" aria-label="Edit session" onClick={() => onEdit(s)} data-testid={`session-edit-button-${s.id}`}>
                <Pencil className="size-4" />
              </Button>
            )}
            {onDelete && (
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Delete session"
                onClick={() => onDelete(s)}
                data-testid={`session-delete-button-${s.id}`}
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              >
                <Trash2 className="size-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
