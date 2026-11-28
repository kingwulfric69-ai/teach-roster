import { format, parseISO } from "date-fns";

export const fmt = (iso: string, pattern: string) => format(parseISO(iso), pattern);
export const isoDate = (d: Date) => format(d, "yyyy-MM-dd");
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
export const firstName = (name: string) => name.split(" ")[0];
