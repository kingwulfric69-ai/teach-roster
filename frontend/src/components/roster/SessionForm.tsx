import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { apiPost, apiPut, errorMessage } from "@/lib/api";
import { invalidateRoster, useCurriculum, useRooms, useUsers } from "@/lib/queries";
import type { Room, Session, SessionIn } from "@/lib/types";
import { fmt } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { MultiCombobox } from "./MultiCombobox";

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));

function TimeField({ value, onChange, testId }: { value: string; onChange: (v: string) => void; testId: string }) {
  const [h, m] = value.split(":");
  return (
    <div className="flex items-center gap-1.5">
      <Select value={h} onValueChange={(v: string) => onChange(`${v}:${m}`)}>
        <SelectTrigger className="h-11 w-[76px] font-mono" data-testid={`${testId}-hour`}>
          <SelectValue>{(v) => v as string}</SelectValue>
        </SelectTrigger>
        <SelectContent className="max-h-64">
          {HOURS.map((x) => (
            <SelectItem key={x} value={x} className="font-mono">{x}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <span className="font-mono font-bold text-slate-400">:</span>
      <Select value={m} onValueChange={(v: string) => onChange(`${h}:${v}`)}>
        <SelectTrigger className="h-11 w-[76px] font-mono" data-testid={`${testId}-minute`}>
          <SelectValue>{(v) => v as string}</SelectValue>
        </SelectTrigger>
        <SelectContent className="max-h-64">
          {MINUTES.map((x) => (
            <SelectItem key={x} value={x} className="font-mono">{x}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

interface FormState {
  title: string;
  presenter_ids: string[];
  start: string;
  end: string;
  room: string;
  domains: string[];
  me_subdomains: string[];
  paeds: boolean | null;
}

const fromSession = (s: Session | null): FormState =>
  s
    ? {
        title: s.title,
        presenter_ids: s.presenters.map((p) => p.id),
        start: s.start,
        end: s.end,
        room: s.room,
        domains: s.domains,
        me_subdomains: s.me_subdomains,
        paeds: s.paeds,
      }
    : { title: "", presenter_ids: [], start: "08:00", end: "09:00", room: "", domains: [], me_subdomains: [], paeds: null };

interface Props {
  open: boolean;
  date: string;
  session: Session | null;
  prefill?: { domains: string[]; me_subdomains: string[] } | null;
  onOpenChange: (o: boolean) => void;
}

export function SessionFormSheet({ open, date, session, prefill, onOpenChange }: Props) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 sm:max-w-xl" data-testid="session-form-sheet">
        {open && (
          <SessionForm key={session?.id ?? "new"} date={date} session={session} prefill={prefill ?? null} onDone={() => onOpenChange(false)} />
        )}
      </SheetContent>
    </Sheet>
  );
}

function SessionForm({
  date,
  session,
  prefill,
  onDone,
}: {
  date: string;
  session: Session | null;
  prefill: { domains: string[]; me_subdomains: string[] } | null;
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const users = useUsers();
  const rooms = useRooms();
  const curriculum = useCurriculum();
  const [f, setF] = useState<FormState>(() => ({ ...fromSession(session), ...(session ? {} : prefill ?? {}) }));
  const [tried, setTried] = useState(false);
  const [newRoom, setNewRoom] = useState("");
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((p) => ({ ...p, [k]: v }));

  const meDomain = curriculum.data?.me_domain ?? "Medical Expertise";
  const hasMe = f.domains.includes(meDomain);
  const errors = {
    title: !f.title.trim(),
    presenters: f.presenter_ids.length === 0,
    time: f.end <= f.start,
    room: !f.room,
    domains: f.domains.length === 0,
    paeds: f.paeds === null,
  };
  const valid = !Object.values(errors).some(Boolean);

  const addRoom = useMutation({
    mutationFn: (name: string) => apiPost<Room>("/rooms", { name }),
    onSuccess: (room) => {
      qc.invalidateQueries({ queryKey: ["rooms"] });
      set("room", room.name);
      setNewRoom("");
      toast.success(`Room "${room.name}" added`);
    },
    onError: (e) => toast.error(errorMessage(e, "Could not add room")),
  });

  const save = useMutation({
    mutationFn: (body: SessionIn) =>
      session ? apiPut<Session>(`/sessions/${session.id}`, body) : apiPost<Session>("/sessions", body),
    onSuccess: () => {
      invalidateRoster(qc);
      toast.success(session ? "Session updated" : "Session booked");
      onDone();
    },
    onError: (e) => toast.error(errorMessage(e, "Could not save session")),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!valid || f.paeds === null) {
      toast.error("Please complete the highlighted fields");
      return;
    }
    save.mutate({
      date,
      start: f.start,
      end: f.end,
      room: f.room,
      title: f.title.trim(),
      presenter_ids: f.presenter_ids,
      domains: f.domains,
      me_subdomains: hasMe ? f.me_subdomains : [],
      paeds: f.paeds,
    });
  }

  const err = (k: keyof typeof errors) => tried && errors[k];
  const roomNames = (rooms.data ?? []).map((r) => r.name);
  if (f.room && !roomNames.includes(f.room)) roomNames.push(f.room);

  return (
    <form onSubmit={submit} className="flex min-h-full flex-col" data-testid="session-form">
      <SheetHeader className="border-b bg-[#0F172A] px-6 py-5 text-white">
        <SheetTitle className="font-heading text-xl text-white">{session ? "Edit teaching session" : "Book a teaching session"}</SheetTitle>
        <SheetDescription className="text-slate-400">{fmt(date, "EEEE d MMMM yyyy")}</SheetDescription>
      </SheetHeader>

      <div className="flex-1 space-y-6 px-6 py-6">
        <Field label="Presentation title" required error={err("title") ? "Enter a presentation title" : undefined}>
          <Input
            value={f.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="e.g. Approach to the undifferentiated chest pain"
            className="h-11"
            aria-invalid={err("title") || undefined}
            data-testid="session-title-input"
          />
        </Field>

        <Field label="Presenter(s)" required error={err("presenters") ? "Assign at least one presenter" : undefined}>
          <MultiCombobox
            testId="presenter-select"
            placeholder="Search staff to assign…"
            searchPlaceholder="Search by name or group"
            invalid={err("presenters")}
            value={f.presenter_ids}
            onChange={(v) => set("presenter_ids", v)}
            options={(users.data?.users ?? []).map((u) => ({ value: u.id, label: u.name, hint: u.group }))}
          />
        </Field>

        <Field label="Time (24 hour)" required error={err("time") ? "Finish time must be after start time" : undefined}>
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <p className="mb-1 text-[11px] font-semibold text-slate-500">Starts</p>
              <TimeField value={f.start} onChange={(v) => set("start", v)} testId="session-start-time" />
            </div>
            <span className="mt-5 text-slate-300">→</span>
            <div>
              <p className="mb-1 text-[11px] font-semibold text-slate-500">Finishes</p>
              <TimeField value={f.end} onChange={(v) => set("end", v)} testId="session-end-time" />
            </div>
          </div>
        </Field>

        <Field label="Room" required error={err("room") ? "Select a room" : undefined}>
          <Select value={f.room} onValueChange={(v: string) => set("room", v)}>
            <SelectTrigger className={cn("h-11 w-full", err("room") && "border-rose-400")} data-testid="session-room-select">
              <SelectValue>{(v) => (v ? (v as string) : <span className="text-slate-400">Select a room</span>)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {roomNames.map((r) => (
                <SelectItem key={r} value={r} data-testid={`session-room-option-${r.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="mt-2 flex gap-2">
            <Input
              value={newRoom}
              onChange={(e) => setNewRoom(e.target.value)}
              placeholder="Add a new room to the list"
              className="h-10"
              data-testid="new-room-input"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (newRoom.trim()) addRoom.mutate(newRoom.trim());
                }
              }}
            />
            <Button
              type="button"
              variant="outline"
              className="h-10"
              disabled={!newRoom.trim() || addRoom.isPending}
              onClick={() => addRoom.mutate(newRoom.trim())}
              data-testid="add-room-button"
            >
              <Plus className="size-4" /> Add
            </Button>
          </div>
        </Field>

        <Field
          label="ACEM curriculum domains (2022)"
          required
          error={err("domains") ? "Select at least one curriculum domain" : undefined}
        >
          <MultiCombobox
            testId="acem-domain-select"
            placeholder="Search curriculum domains…"
            invalid={err("domains")}
            value={f.domains}
            onChange={(v) => set("domains", v)}
            options={(curriculum.data?.domains ?? []).map((d) => ({ value: d, label: d }))}
          />
        </Field>

        {hasMe && (
          <Field label="Medical Expertise — subdomain / body system">
            <MultiCombobox
              testId="me-subdomain-select"
              placeholder="Search body systems & subdomains…"
              searchPlaceholder="e.g. cardiovascular, trauma, ultrasound"
              value={f.me_subdomains}
              onChange={(v) => set("me_subdomains", v)}
              options={(curriculum.data?.me_groups ?? []).flatMap((g) =>
                g.items.map((i) => ({ value: i, label: i, group: g.category })),
              )}
            />
          </Field>
        )}

        <Field label="Paediatric component?" required error={err("paeds") ? "Indicate whether there is a paeds component" : undefined}>
          <div className="grid grid-cols-2 gap-2" role="radiogroup">
            {[
              { v: true, label: "Yes — includes paeds" },
              { v: false, label: "No paeds component" },
            ].map((o) => (
              <button
                key={String(o.v)}
                type="button"
                role="radio"
                aria-checked={f.paeds === o.v}
                onClick={() => set("paeds", o.v)}
                data-testid={`session-paeds-${o.v ? "yes" : "no"}`}
                className={cn(
                  "h-11 rounded-lg border text-sm font-semibold transition-[background-color,border-color,color] duration-200",
                  f.paeds === o.v
                    ? o.v
                      ? "border-pink-300 bg-[#FDF2F8] text-[#9D174D]"
                      : "border-sky-300 bg-sky-50 text-sky-800"
                    : err("paeds")
                      ? "border-rose-300 bg-white text-slate-600"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-400",
                )}
              >
                {o.label}
              </button>
            ))}
          </div>
        </Field>
      </div>

      <SheetFooter className="sticky bottom-0 flex-row justify-end gap-2 border-t bg-white px-6 py-4">
        <Button type="button" variant="outline" onClick={onDone} data-testid="session-form-cancel-button">
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending} className="bg-[#0284C7] hover:bg-[#0369A1]" data-testid="session-form-submit-button">
          {save.isPending ? "Saving…" : session ? "Save changes" : "Book session"}
        </Button>
      </SheetFooter>
    </form>
  );
}

function Field({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <Label className="mb-2 block text-[13px] font-semibold text-slate-800">
        {label} {required && <span className="text-rose-600">*</span>}
      </Label>
      {children}
      {error && <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}
