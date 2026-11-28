import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CalendarPlus, Download, Loader2, MessageSquareText } from "lucide-react";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiDownload, apiGet, errorMessage } from "@/lib/api";
import { useHome } from "@/lib/queries";
import type { Gap, ReportSummary } from "@/lib/types";
import { fmt, slug } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GroupBadge, SectionLabel } from "@/components/common/GroupBadge";

export const PALETTE = ["#0284C7", "#0F766E", "#B45309", "#7E22CE", "#BE123C", "#15803D", "#1D4ED8", "#9D174D", "#334155", "#CA8A04"];

export default function ReportsPage() {
  const home = useHome();
  const year = (home.data?.today ?? new Date().toISOString()).slice(0, 4);
  const [range, setRange] = useState<{ start: string; end: string } | null>(null);
  const start = range?.start ?? `${year}-01-01`;
  const end = range?.end ?? `${year}-12-31`;
  const [downloading, setDownloading] = useState(false);
  const [fbBusy, setFbBusy] = useState(false);
  const [gap, setGap] = useState<Gap | null>(null);
  const [gapDate, setGapDate] = useState("");
  const navigate = useNavigate();

  const report = useQuery({
    queryKey: ["reports", start, end],
    queryFn: () => apiGet<ReportSummary>(`/reports/summary?start=${start}&end=${end}`),
    enabled: start <= end,
  });
  const r = report.isError ? undefined : report.data;

  async function download() {
    setDownloading(true);
    try {
      await apiDownload(`/reports/pdf?start=${start}&end=${end}`, `nelson-ed-teaching-report-${start}-to-${end}.pdf`);
    } catch (e) {
      toast.error(errorMessage(e, "Download failed"));
    } finally {
      setDownloading(false);
    }
  }

  async function downloadFeedback() {
    setFbBusy(true);
    try {
      await apiDownload(`/reports/feedback/pdf?start=${start}&end=${end}`, `nelson-ed-feedback-${start}-to-${end}.pdf`);
    } catch (e) {
      toast.error(errorMessage(e, "Download failed"));
    } finally {
      setFbBusy(false);
    }
  }

  const paedsData = r
    ? [
        { name: "Paeds component", value: r.paeds.paeds_count, color: "#DB2777" },
        { name: "No paeds", value: r.paeds.total - r.paeds.paeds_count, color: "#E2E8F0" },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <SectionLabel>Teaching audit</SectionLabel>
          <h1 className="mt-1 font-heading text-3xl font-bold tracking-tight text-slate-900">Reports</h1>
          <p className="mt-1 text-sm text-slate-500">Attendance, ACEM curriculum coverage and paediatric content.</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <Label htmlFor="r-start" className="mb-1 block text-[11px] text-slate-500">From</Label>
            <Input id="r-start" type="date" value={start} onChange={(e) => setRange({ start: e.target.value, end })} className="h-11 w-[160px]" data-testid="report-start-date-input" />
          </div>
          <div>
            <Label htmlFor="r-end" className="mb-1 block text-[11px] text-slate-500">To</Label>
            <Input id="r-end" type="date" value={end} onChange={(e) => setRange({ start, end: e.target.value })} className="h-11 w-[160px]" data-testid="report-end-date-input" />
          </div>
          <Button onClick={download} disabled={downloading || !r} className="h-11 bg-[#0F172A] px-4 hover:bg-slate-800" data-testid="report-download-pdf-button">
            {downloading ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} Download PDF
          </Button>
          <Button onClick={downloadFeedback} disabled={fbBusy} variant="outline" className="h-11 px-4" data-testid="report-download-feedback-pdf-button">
            {fbBusy ? <Loader2 className="size-4 animate-spin" /> : <MessageSquareText className="size-4" />} Feedback PDF
          </Button>
        </div>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="report-kpis">
        <Kpi label="Sessions in period" value={r?.total_sessions} testId="report-kpi-sessions" />
        <Kpi label="Delivered" value={r?.past_sessions} testId="report-kpi-delivered" />
        <Kpi label="Rostered hours delivered" value={r ? `${r.total_rostered_hours}h` : undefined} testId="report-kpi-hours" />
        <Kpi label="With paeds component" value={r ? `${r.paeds.pct}%` : undefined} accent testId="report-kpi-paeds" />
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Curriculum coverage pie */}
        <Card className="lg:col-span-7" title="Curriculum coverage" sub="Share of sessions per ACEM 2022 domain" testId="report-coverage-card">
          {r && r.coverage.length > 0 ? (
            <div className="grid items-center gap-4 sm:grid-cols-2">
              <div className="h-64">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={r.coverage} dataKey="count" nameKey="name" innerRadius={50} outerRadius={100} paddingAngle={2} stroke="none">
                      {r.coverage.map((c, i) => <Cell key={c.name} fill={PALETTE[i % PALETTE.length]} />)}
                    </Pie>
                    <Tooltip formatter={(value: number, name: string) => [`${value} sessions`, name]} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-2" data-testid="report-coverage-legend">
                {r.coverage.map((c, i) => (
                  <li key={c.name} className="flex items-center gap-2 text-sm">
                    <span className="size-3 shrink-0 rounded-sm" style={{ background: PALETTE[i % PALETTE.length] }} />
                    <span className="flex-1 text-slate-700">{c.name}</span>
                    <span className="font-mono text-xs font-semibold text-slate-900">{c.pct}%</span>
                    <span className="w-6 text-right text-xs text-slate-400">{c.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <Empty loading={report.isLoading} />
          )}
          {r && r.me_coverage.length > 0 && (
            <div className="mt-6 border-t border-slate-100 pt-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Medical Expertise areas</p>
              <ul className="space-y-2" data-testid="report-me-coverage">
                {r.me_coverage.slice(0, 10).map((c) => (
                  <li key={c.name} className="grid grid-cols-[1fr_auto] items-center gap-x-3 text-sm">
                    <span className="truncate text-slate-700">{c.name}</span>
                    <span className="font-mono text-xs text-slate-500">{c.count} · {c.pct}%</span>
                    <div className="col-span-2 mt-1 h-1.5 rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-[#0F766E]" style={{ width: `${c.pct}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        {/* Paeds */}
        <Card className="lg:col-span-5" title="Paediatric component" sub="Percent of sessions including paeds" testId="report-paeds-card">
          {r && r.paeds.total > 0 ? (
            <div className="relative h-64">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={paedsData} dataKey="value" nameKey="name" innerRadius={72} outerRadius={100} startAngle={90} endAngle={-270} stroke="none">
                    {paedsData.map((p) => <Cell key={p.name} fill={p.color} />)}
                  </Pie>
                  <Tooltip formatter={(value: number, name: string) => [`${value} sessions`, name]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div>
                  <div className="font-heading text-4xl font-bold text-pink-700" data-testid="report-paeds-pct">{r.paeds.pct}%</div>
                  <div className="text-xs text-slate-500">{r.paeds.paeds_count} of {r.paeds.total} sessions</div>
                </div>
              </div>
            </div>
          ) : (
            <Empty loading={report.isLoading} />
          )}
        </Card>

        {/* Attendance */}
        <Card className="lg:col-span-8" title="Attendance by professional group" sub="% of rostered teaching hours attended (presenting counts as attending)" testId="report-attendance-card">
          {r && r.attendance.length > 0 ? (
            <div className="space-y-6">
              {r.attendance.map((g) => (
                <div key={g.group} data-testid={`report-attendance-group-${g.group.toLowerCase()}`}>
                  <div className="mb-2 flex items-center gap-2">
                    <GroupBadge group={g.group} />
                    <span className="text-xs text-slate-500">{g.users.length} staff · average</span>
                    <span className="ml-auto font-mono text-sm font-bold text-slate-900">{g.average_pct}%</span>
                  </div>
                  <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                    {g.users.map((u) => (
                      <li key={u.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-3 py-2.5 sm:grid-cols-[180px_1fr_auto]" data-testid={`report-attendance-row-${u.id}`}>
                        <span className="truncate text-sm font-medium text-slate-800">{u.name}</span>
                        <div className="order-3 col-span-2 h-2 rounded-full bg-slate-100 sm:order-none sm:col-span-1">
                          <div
                            className="h-full rounded-full transition-[width] duration-500"
                            style={{ width: `${Math.min(100, u.pct)}%`, background: u.pct >= 70 ? "#059669" : u.pct >= 40 ? "#D97706" : "#E11D48" }}
                          />
                        </div>
                        <span className="text-right font-mono text-xs text-slate-600">
                          <span className="font-bold text-slate-900">{u.pct}%</span> · {u.attended_hours}h
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <Empty loading={report.isLoading} />
          )}
        </Card>

        <div className="space-y-6 lg:col-span-4">
          <Card title="Group averages" sub="Mean % attendance" testId="report-group-chart-card">
            {r && r.attendance.length > 0 ? (
              <div className="h-48">
                <ResponsiveContainer>
                  <BarChart data={r.attendance} margin={{ left: -20, right: 8 }}>
                    <CartesianGrid vertical={false} stroke="#F1F5F9" />
                    <XAxis dataKey="group" tickLine={false} axisLine={false} fontSize={12} />
                    <YAxis domain={[0, 100]} tickLine={false} axisLine={false} fontSize={11} />
                    <Tooltip formatter={(value: number) => [`${value}%`, "Average"]} />
                    <Bar dataKey="average_pct" fill="#0284C7" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <Empty loading={report.isLoading} />
            )}
          </Card>

          <Card title="Areas lacking recent sessions" sub="No teaching in the last 90 days" testId="report-gaps-card">
            <ul className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
              {r?.gaps.map((g) => (
                <li key={g.area} className="flex items-start gap-2.5 rounded-lg px-2 py-2 hover:bg-slate-50" data-testid="report-gap-item">
                  <AlertTriangle className={g.last_date ? "mt-0.5 size-4 shrink-0 text-amber-600" : "mt-0.5 size-4 shrink-0 text-rose-600"} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-800">{g.area}</p>
                    <p className="text-[11px] text-slate-500">
                      {g.kind === "domain" ? "ACEM domain" : "Medical Expertise"} ·{" "}
                      {g.last_date ? `last ${fmt(g.last_date, "d MMM yyyy")} (${g.days_since} days)` : "never covered"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 shrink-0 text-xs"
                    onClick={() => { setGap(g); setGapDate(home.data?.today ?? ""); }}
                    data-testid={`report-gap-book-button-${slug(g.area)}`}
                  >
                    <CalendarPlus className="size-3.5" /> Book
                  </Button>
                </li>
              ))}
              {r && r.gaps.length === 0 && <li className="text-sm text-emerald-700">All areas covered recently.</li>}
              {!r && <Empty loading={report.isLoading} />}
            </ul>
          </Card>
        </div>
      </div>

      <Dialog open={!!gap} onOpenChange={(o: boolean) => !o && setGap(null)}>
        <DialogContent className="sm:max-w-md" data-testid="gap-book-dialog">
          <DialogHeader>
            <DialogTitle className="font-heading text-xl">Book a session on this area</DialogTitle>
            <DialogDescription>
              <span className="font-semibold text-slate-800">{gap?.area}</span>
              {gap?.kind === "subdomain" ? " (Medical Expertise)" : " (ACEM domain)"}. Pick a date and the booking form
              opens with the curriculum already filled in.
            </DialogDescription>
          </DialogHeader>
          <div>
            <Label htmlFor="gap-date" className="mb-1.5 block">Date</Label>
            <Input id="gap-date" type="date" value={gapDate} min={home.data?.today} onChange={(e) => setGapDate(e.target.value)} className="h-11" data-testid="gap-book-date-input" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGap(null)} data-testid="gap-book-cancel-button">Cancel</Button>
            <Button
              disabled={!gapDate || !gap}
              className="bg-[#0284C7] hover:bg-[#0369A1]"
              data-testid="gap-book-continue-button"
              onClick={() => gap && navigate(`/roster/${gapDate}?${new URLSearchParams({ area: gap.area, kind: gap.kind })}`)}
            >
              Continue to booking
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Kpi({ label, value, accent, testId }: { label: string; value: string | number | undefined; accent?: boolean; testId: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4" data-testid={testId}>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-1 font-heading text-2xl font-bold ${accent ? "text-pink-700" : "text-slate-900"}`}>{value ?? "—"}</p>
    </div>
  );
}

function Card({ title, sub, children, className = "", testId }: { title: string; sub: string; children: React.ReactNode; className?: string; testId: string }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 ${className}`} data-testid={testId}>
      <h2 className="font-heading text-lg font-bold text-slate-900">{title}</h2>
      <p className="mb-4 text-xs text-slate-500">{sub}</p>
      {children}
    </section>
  );
}

function Empty({ loading }: { loading: boolean }) {
  return loading ? (
    <div className="h-40 animate-pulse rounded-xl bg-slate-100" />
  ) : (
    <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">No data for this period.</p>
  );
}
