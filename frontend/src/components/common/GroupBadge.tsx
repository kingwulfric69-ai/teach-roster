import { cn } from "@/lib/utils";

const STYLES: Record<string, string> = {
  RMO: "bg-[#EFF6FF] text-[#1D4ED8] ring-[#BFDBFE]",
  SMO: "bg-[#F0FDF4] text-[#15803D] ring-[#BBF7D0]",
  NP: "bg-[#FAF5FF] text-[#7E22CE] ring-[#E9D5FF]",
  MDT: "bg-[#FFFBEB] text-[#B45309] ring-[#FDE68A]",
  Guest: "bg-[#F1F5F9] text-[#334155] ring-[#CBD5E1]",
};

export const GROUP_LABELS: Record<string, string> = {
  RMO: "Resident Medical Officer",
  SMO: "Senior Medical Officer",
  NP: "Nurse Practitioner",
  MDT: "Multidisciplinary Team",
  Guest: "Guest",
};

export function GroupBadge({ group, dark = false, className }: { group: string; dark?: boolean; className?: string }) {
  return (
    <span
      data-testid="group-badge"
      className={cn(
        "inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ring-1 ring-inset",
        dark ? "bg-[#0369A1] text-[#F0F9FF] ring-white/10" : STYLES[group] ?? STYLES.Guest,
        className,
      )}
    >
      {group}
    </span>
  );
}

export function PaedsBadge({ className }: { className?: string }) {
  return (
    <span
      data-testid="paeds-badge"
      className={cn(
        "inline-flex items-center gap-1 rounded-md bg-[#FDF2F8] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#9D174D] ring-1 ring-inset ring-pink-200",
        className,
      )}
    >
      Paeds
    </span>
  );
}

export function SectionLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("text-xs font-semibold uppercase tracking-wider text-slate-500", className)}>{children}</p>;
}
