import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, Search, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { slug } from "@/lib/format";

export interface ComboOption {
  value: string;
  label: string;
  group?: string;
  hint?: string;
}

interface Props {
  options: ComboOption[];
  value: string[];
  onChange: (v: string[]) => void;
  placeholder: string;
  searchPlaceholder?: string;
  testId: string;
  invalid?: boolean;
}

// Searchable multi-select: popover with filter input, grouped options and removable chips.
export function MultiCombobox({ options, value, onChange, placeholder, searchPlaceholder, testId, invalid }: Props) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const labels = useMemo(() => Object.fromEntries(options.map((o) => [o.value, o.label])), [options]);

  const filtered = options.filter((o) =>
    `${o.label} ${o.group ?? ""} ${o.hint ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const grouped = filtered.reduce<Record<string, ComboOption[]>>((acc, o) => {
    (acc[o.group ?? ""] ??= []).push(o);
    return acc;
  }, {});

  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={(o: boolean) => { setOpen(o); if (!o) setQ(""); }}>
        <PopoverTrigger
          data-testid={testId}
          className={cn(
            "flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border bg-white px-3 text-left text-sm transition-[border-color,box-shadow] duration-200 hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40",
            invalid ? "border-rose-400" : "border-slate-200",
          )}
        >
          <span className={value.length ? "text-slate-900" : "text-slate-400"}>
            {value.length ? `${value.length} selected` : placeholder}
          </span>
          <ChevronsUpDown className="size-4 text-slate-400" />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[min(92vw,26rem)] p-0">
          <div className="flex items-center gap-2 border-b px-3">
            <Search className="size-4 text-slate-400" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={searchPlaceholder ?? "Search…"}
              data-testid={`${testId}-search-input`}
              className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
            />
          </div>
          <div className="max-h-72 overflow-y-auto p-1">
            {filtered.length === 0 && <p className="px-3 py-6 text-center text-sm text-slate-500">No matches</p>}
            {Object.entries(grouped).map(([group, opts]) => (
              <div key={group || "_"}>
                {group && (
                  <p className="px-2 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">{group}</p>
                )}
                {opts.map((o) => {
                  const on = value.includes(o.value);
                  return (
                    <button
                      type="button"
                      key={o.value}
                      onClick={() => toggle(o.value)}
                      data-testid={`${testId}-option-${slug(o.value)}`}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm transition-colors duration-150",
                        on ? "bg-sky-50 text-sky-900" : "hover:bg-slate-100",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-4 shrink-0 place-items-center rounded border",
                          on ? "border-sky-600 bg-sky-600 text-white" : "border-slate-300",
                        )}
                      >
                        {on && <Check className="size-3" />}
                      </span>
                      <span className="flex-1">{o.label}</span>
                      {o.hint && <span className="text-[11px] font-semibold text-slate-400">{o.hint}</span>}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </PopoverContent>
      </Popover>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5" data-testid={`${testId}-chips`}>
          {value.map((v) => (
            <span
              key={v}
              className="inline-flex items-center gap-1 rounded-md bg-slate-100 py-1 pl-2 pr-1 text-xs font-medium text-slate-700"
            >
              {labels[v] ?? v}
              <button
                type="button"
                aria-label={`Remove ${labels[v] ?? v}`}
                onClick={() => toggle(v)}
                data-testid={`${testId}-chip-remove-${slug(v)}`}
                className="rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
