import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BellRing, Building2, Search, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { apiDelete, apiPatch, apiPost, errorMessage } from "@/lib/api";
import { useMe, useRooms, useUsers } from "@/lib/queries";
import { fmt } from "@/lib/format";
import { GROUPS, type Group, type Member, type ReminderTestOut, type Room, type UserCreate, type UserUpdate } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GROUP_LABELS, GroupBadge, SectionLabel } from "@/components/common/GroupBadge";

const ROLE_LABELS: Record<string, string> = { admin: "Admin", member: "Member" };

export default function AdminPage() {
  const me = useMe();
  if (me.data && me.data.role !== "admin") return <Navigate to="/" replace />;
  return (
    <div className="space-y-6">
      <div>
        <SectionLabel>Administration</SectionLabel>
        <h1 className="mt-1 font-heading text-3xl font-bold tracking-tight text-slate-900">Users & rooms</h1>
        <p className="mt-1 text-sm text-slate-500">Add staff to the roster, assign professional groups and manage teaching rooms.</p>
      </div>
      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users" data-testid="admin-users-tab">Users</TabsTrigger>
          <TabsTrigger value="rooms" data-testid="admin-rooms-tab">Rooms</TabsTrigger>
          <TabsTrigger value="reminders" data-testid="admin-reminders-tab">Reminders</TabsTrigger>
        </TabsList>
        <TabsContent value="users" className="mt-4"><UsersPanel meId={me.data?.id} /></TabsContent>
        <TabsContent value="rooms" className="mt-4"><RoomsPanel /></TabsContent>
        <TabsContent value="reminders" className="mt-4"><RemindersPanel /></TabsContent>
      </Tabs>
    </div>
  );
}

function UsersPanel({ meId }: { meId?: string }) {
  const qc = useQueryClient();
  const users = useUsers();
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Member | null>(null);
  const roles = users.data?.roles ?? ["admin", "member"];

  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: UserUpdate }) => apiPatch<Member>(`/users/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["users"] }); toast.success("User updated"); },
    onError: (e) => toast.error(errorMessage(e, "Could not update user")),
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiDelete<void>(`/users/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["users"] }); qc.invalidateQueries({ queryKey: ["reports"] }); toast.success("User removed"); setRemoving(null); },
    onError: (e) => toast.error(errorMessage(e, "Could not remove user")),
  });

  const list = (users.isError ? [] : users.data?.users ?? []).filter((u) =>
    `${u.name} ${u.email} ${u.group}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white" data-testid="admin-users-panel">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search staff" className="h-11 pl-9" data-testid="admin-user-search-input" />
        </div>
        <Button onClick={() => setAdding(true)} className="h-11 bg-[#0284C7] hover:bg-[#0369A1]" data-testid="admin-add-user-button">
          <UserPlus className="size-4" /> Add user
        </Button>
      </div>
      <ul className="divide-y divide-slate-100">
        {users.isLoading && <li className="p-6"><div className="h-16 animate-pulse rounded-lg bg-slate-100" /></li>}
        {list.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-3" data-testid={`admin-user-row-${u.id}`}>
            <div className="grid size-10 place-items-center rounded-full bg-slate-100 font-heading text-sm font-bold text-slate-700">
              {u.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
            </div>
            <div className="min-w-[180px] flex-1">
              <p className="text-sm font-semibold text-slate-900">{u.name} {u.id === meId && <span className="text-xs font-normal text-slate-400">(you)</span>}</p>
              <p className="text-xs text-slate-500">{u.email}</p>
            </div>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${u.linked ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
              data-testid={`admin-user-status-${u.id}`}
            >
              {u.linked ? "Active" : "Awaiting sign-up"}
            </span>
            <Select value={u.group} onValueChange={(v: string) => update.mutate({ id: u.id, body: { group: v as Group } })}>
              <SelectTrigger className="h-9 w-[110px]" data-testid={`admin-user-group-select-${u.id}`}>
                <SelectValue>{(v) => <GroupBadge group={v as string} />}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {GROUPS.map((g) => <SelectItem key={g} value={g}>{g} — {GROUP_LABELS[g]}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={u.role} onValueChange={(v: string) => update.mutate({ id: u.id, body: { role: v } })}>
              <SelectTrigger className="h-9 w-[110px]" data-testid={`admin-user-role-select-${u.id}`}>
                <SelectValue>{(v) => ROLE_LABELS[v as string] ?? (v as string)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {roles.map((r) => <SelectItem key={r} value={r}>{ROLE_LABELS[r] ?? r}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove ${u.name}`}
              disabled={u.id === meId}
              onClick={() => setRemoving(u)}
              className="text-rose-600 hover:bg-rose-50"
              data-testid={`admin-user-remove-button-${u.id}`}
            >
              <Trash2 className="size-4" />
            </Button>
          </li>
        ))}
        {!users.isLoading && list.length === 0 && <li className="p-6 text-center text-sm text-slate-500">No users found.</li>}
      </ul>

      <AddUserDialog open={adding} roles={roles} onClose={() => setAdding(false)} />

      <Dialog open={!!removing} onOpenChange={(o: boolean) => !o && setRemoving(null)}>
        <DialogContent className="sm:max-w-md" data-testid="remove-user-dialog">
          <DialogHeader>
            <DialogTitle>Remove {removing?.name}?</DialogTitle>
            <DialogDescription>They will immediately lose access to the roster and be removed from attendance reports.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoving(null)} data-testid="remove-user-cancel-button">Cancel</Button>
            <Button variant="destructive" disabled={remove.isPending} onClick={() => removing && remove.mutate(removing.id)} data-testid="remove-user-confirm-button">
              Remove user
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function AddUserDialog({ open, roles, onClose }: { open: boolean; roles: string[]; onClose: () => void }) {
  const qc = useQueryClient();
  const empty: UserCreate = { name: "", email: "", group: "RMO", role: "member" };
  const [f, setF] = useState<UserCreate>(empty);
  const create = useMutation({
    mutationFn: (body: UserCreate) => apiPost<Member>("/users", body),
    onSuccess: (m) => {
      qc.invalidateQueries({ queryKey: ["users"] });
      toast.success(`${m.name} added — they can now sign up with ${m.email}`);
      setF(empty);
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e, "Could not add user")),
  });
  const valid = f.name.trim() && /^\S+@\S+\.\S+$/.test(f.email);

  return (
    <Dialog open={open} onOpenChange={(o: boolean) => !o && onClose()}>
      <DialogContent className="sm:max-w-md" data-testid="add-user-dialog">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">Add user</DialogTitle>
          <DialogDescription>
            They'll sign up on the app with this email and choose their own password.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => { e.preventDefault(); if (valid) create.mutate({ ...f, name: f.name.trim(), email: f.email.trim() }); }}
        >
          <div>
            <Label htmlFor="u-name" className="mb-1.5 block">Full name</Label>
            <Input id="u-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className="h-11" placeholder="e.g. Aroha Ngata" data-testid="add-user-name-input" />
          </div>
          <div>
            <Label htmlFor="u-email" className="mb-1.5 block">Email</Label>
            <Input id="u-email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className="h-11" placeholder="name@example.com" data-testid="add-user-email-input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="mb-1.5 block">Professional group</Label>
              <Select value={f.group} onValueChange={(v: string) => setF({ ...f, group: v as Group })}>
                <SelectTrigger className="h-11 w-full" data-testid="add-user-group-select">
                  <SelectValue>{(v) => v as string}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {GROUPS.map((g) => <SelectItem key={g} value={g} data-testid={`add-user-group-option-${g.toLowerCase()}`}>{g} — {GROUP_LABELS[g]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-1.5 block">Role</Label>
              <Select value={f.role} onValueChange={(v: string) => setF({ ...f, role: v })}>
                <SelectTrigger className="h-11 w-full" data-testid="add-user-role-select">
                  <SelectValue>{(v) => ROLE_LABELS[v as string] ?? (v as string)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {roles.map((r) => <SelectItem key={r} value={r}>{ROLE_LABELS[r] ?? r}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} data-testid="add-user-cancel-button">Cancel</Button>
            <Button type="submit" disabled={!valid || create.isPending} className="bg-[#0284C7] hover:bg-[#0369A1]" data-testid="add-user-submit-button">
              {create.isPending ? "Adding…" : "Add user"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RemindersPanel() {
  const test = useMutation({
    mutationFn: () => apiPost<ReminderTestOut>("/reminders/test"),
    onSuccess: (r) =>
      toast.success(`Preview for ${fmt(r.date, "EEE d MMM")} (${r.sessions} sessions) sent to ${r.sent_to}`, {
        description: "It can take a few minutes. Check Junk if it isn't in your inbox.",
      }),
    onError: (e) => toast.error(errorMessage(e, "Could not send preview")),
  });
  return (
    <section className="max-w-2xl rounded-2xl border border-slate-200 bg-white p-5" data-testid="admin-reminders-panel">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700"><BellRing className="size-5" /></span>
        <div>
          <h2 className="font-heading text-lg font-bold text-slate-900">Weekly-ahead email reminders</h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            Every day at <span className="font-mono font-semibold">08:00</span> NZ time, everyone who has signed up is emailed the
            teaching roster for the day one week ahead. Presenters see their own session highlighted. Users can turn reminders
            off on their home page. Nothing is sent on days with no teaching booked a week out.
          </p>
        </div>
      </div>
      <Button
        className="mt-5 bg-[#0284C7] hover:bg-[#0369A1]"
        disabled={test.isPending}
        onClick={() => test.mutate()}
        data-testid="admin-send-test-reminder-button"
      >
        {test.isPending ? "Sending…" : "Email me a preview of the next teaching day"}
      </Button>
    </section>
  );
}

function RoomsPanel() {
  const qc = useQueryClient();
  const rooms = useRooms();
  const [name, setName] = useState("");
  const add = useMutation({
    mutationFn: (n: string) => apiPost<Room>("/rooms", { name: n }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rooms"] }); setName(""); toast.success("Room added"); },
    onError: (e) => toast.error(errorMessage(e, "Could not add room")),
  });
  const del = useMutation({
    mutationFn: (id: string) => apiDelete<void>(`/rooms/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["rooms"] }); toast.success("Room removed"); },
    onError: (e) => toast.error(errorMessage(e, "Could not remove room")),
  });
  return (
    <section className="max-w-2xl rounded-2xl border border-slate-200 bg-white" data-testid="admin-rooms-panel">
      <form className="flex gap-2 border-b border-slate-100 p-4" onSubmit={(e) => { e.preventDefault(); if (name.trim()) add.mutate(name.trim()); }}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New room name" className="h-11" data-testid="admin-room-name-input" />
        <Button type="submit" disabled={!name.trim() || add.isPending} className="h-11 bg-[#0284C7] hover:bg-[#0369A1]" data-testid="admin-add-room-button">Add room</Button>
      </form>
      <ul className="divide-y divide-slate-100">
        {(rooms.data ?? []).map((r) => (
          <li key={r.id} className="flex items-center gap-3 px-4 py-3" data-testid={`admin-room-row-${r.id}`}>
            <Building2 className="size-4 text-slate-400" />
            <span className="flex-1 text-sm font-medium text-slate-800">{r.name}</span>
            <Button variant="ghost" size="icon-sm" aria-label={`Remove ${r.name}`} onClick={() => del.mutate(r.id)} className="text-rose-600 hover:bg-rose-50" data-testid={`admin-room-remove-button-${r.id}`}>
              <Trash2 className="size-4" />
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
