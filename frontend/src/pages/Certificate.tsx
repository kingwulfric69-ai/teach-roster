import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Award, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { apiDownload, apiGet, errorMessage } from "@/lib/api";
import { useHome } from "@/lib/queries";
import type { Certificate, CertSession } from "@/lib/types";
import { fmt } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SectionLabel } from "@/components/common/GroupBadge";

export default function CertificatePage() {
  const home = useHome();
  const current = Number((home.data?.today ?? new Date().toISOString()).slice(0, 4));
  const [picked, setPicked] = useState<number | null>(null);
  const year = picked ?? current;
  const [busy, setBusy] = useState(false);
  const cert = useQuery({ queryKey: ["certificate", year], queryFn: () => apiGet<Certificate>(`/certificate?year=${year}`) });
  const c = cert.isError ? undefined : cert.data;

  async function download() {
    setBusy(true);
    try {
      await apiDownload(`/certificate/pdf?year=${year}`, `cme-certificate-${year}.pdf`);
    } catch (e) {
      toast.error(errorMessage(e, "Download failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <SectionLabel>Continuing medical education</SectionLabel>
          <h1 className="mt-1 font-heading text-3xl font-bold tracking-tight text-slate-900">CME certificate</h1>
          <p className="mt-1 text-sm text-slate-500">Sessions presented and attended in the calendar year.</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={String(year)} onValueChange={(v: string) => setPicked(Number(v))}>
            <SelectTrigger className="h-11 w-[110px]" data-testid="cme-year-select">
              <SelectValue>{(v) => v as string}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {[current, current - 1, current - 2, current - 3].map((y) => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={download} disabled={busy || !c} className="h-11 bg-[#0284C7] px-4 hover:bg-[#0369A1]" data-testid="cme-download-pdf-button">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} Download PDF
          </Button>
        </div>
      </div>

      {/* Certificate preview */}
      <section className="relative overflow-hidden rounded-2xl border-[3px] border-[#0F172A] bg-white p-2 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.35)]" data-testid="cme-certificate-preview">
        <div className="rounded-xl border border-[#B45309]/60 px-6 py-10 text-center sm:px-12">
          <div className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-[#0F172A] text-[#FBBF24]">
            <Award className="size-7" />
          </div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B45309]">Nelson ED — Emergency Department</p>
          <h2 className="mt-3 font-heading text-2xl font-bold text-slate-900 sm:text-3xl">Certificate of Continuing Medical Education</h2>
          <p className="mt-5 text-sm text-slate-500">This is to certify that</p>
          <p className="mt-1 font-heading text-3xl font-bold text-[#0F172A]" data-testid="cme-certificate-name">{c?.name ?? "—"}</p>
          <p className="mt-1 text-xs text-slate-500">Professional group: {c?.group ?? "—"}</p>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-slate-600">
            participated in the Nelson ED clinical teaching programme during the calendar year {year}.
          </p>
          <div className="mx-auto mt-8 grid max-w-lg grid-cols-2 gap-3">
            <Stat label="Sessions presented" count={c?.presented_count} hours={c?.presented_hours} testId="cme-presented-stat" />
            <Stat label="Sessions attended" count={c?.attended_count} hours={c?.attended_hours} testId="cme-attended-stat" />
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Log title="Sessions presented" rows={c?.presented} testId="cme-presented-log" />
        <Log title="Sessions attended" rows={c?.attended} testId="cme-attended-log" />
      </div>
    </div>
  );
}

function Stat({ label, count, hours, testId }: { label: string; count?: number; hours?: number; testId: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-4" data-testid={testId}>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-1 font-heading text-3xl font-bold text-slate-900">{count ?? "—"}</p>
      <p className="font-mono text-xs text-slate-500">{hours ?? 0} hours</p>
    </div>
  );
}

function Log({ title, rows, testId }: { title: string; rows?: CertSession[]; testId: string }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5" data-testid={testId}>
      <h3 className="mb-3 font-heading text-lg font-bold text-slate-900">{title}</h3>
      {!rows?.length ? (
        <p className="text-sm text-slate-500">None recorded yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((r) => (
            <li key={`${r.date}-${r.start}-${r.title}`} className="flex items-center gap-3 py-2.5">
              <span className="w-20 shrink-0 text-xs font-semibold text-slate-500">{fmt(r.date, "d MMM")}</span>
              <span className="min-w-0 flex-1 truncate text-sm text-slate-800">{r.title}</span>
              <span className="font-mono text-xs text-slate-500">{r.hours}h</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
