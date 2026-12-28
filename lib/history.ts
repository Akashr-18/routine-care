import { addDays, fromKey, toKey, type Done } from "./schedule.ts";

export type View = "Daily" | "Weekly" | "Monthly";
export type Period = { key: string; title: string; sub: string; items: Done[] };

const fmt = (k: string, o: Intl.DateTimeFormatOptions) => fromKey(k).toLocaleDateString("en-US", o);
export const shortDate = (k: string) => fmt(k, { month: "short", day: "numeric" });
/** History weeks start on Sunday. */
export const sunday = (k: string) => addDays(k, -fromKey(k).getDay());

const between = (h: Done[], from: string, to: string) => h.filter((x) => x.on >= from && x.on <= to);

/** Newest first: last 7 days, 6 weeks or 6 months. */
export function periods(history: Done[], today: string, view: View): Period[] {
  if (view === "Daily")
    return Array.from({ length: 7 }, (_, i) => {
      const key = addDays(today, -i);
      return { key, title: i === 0 ? "Today" : fmt(key, { weekday: "long" }), sub: shortDate(key), items: between(history, key, key) };
    });
  if (view === "Weekly")
    return Array.from({ length: 6 }, (_, i) => {
      const key = addDays(sunday(today), -7 * i);
      const end = addDays(key, 6);
      return { key, title: i === 0 ? "This week" : `Week of ${shortDate(key)}`, sub: `${shortDate(key)} – ${shortDate(end)}`, items: between(history, key, end) };
    });
  const now = fromKey(today);
  return Array.from({ length: 6 }, (_, i) => {
    const first = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = toKey(first);
    const end = toKey(new Date(first.getFullYear(), first.getMonth() + 1, 0));
    return { key, title: fmt(key, { month: "long" }), sub: String(first.getFullYear()), items: between(history, key, end) };
  });
}

export const count = (items: Done[], kind: Done["kind"]) => items.filter((x) => x.kind === kind).length;
