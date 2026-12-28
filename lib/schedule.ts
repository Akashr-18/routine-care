export type Unit = "once" | "day" | "week" | "month";
export type Reminder = {
  id: string; title: string; category: string; notes: string;
  unit: Unit; every: number;
  due: string; // next due date, YYYY-MM-DD
  anchorDay: number; // day of month, so 31 Jan -> 28 Feb -> 31 Mar
  order?: number; // keeps cards in place after they are ticked
};
export type Kind = "done" | "skipped" | "snoozed";
// `before` is the reminder as it was, so Undo can restore it, including one-time items.
export type Done = { id: string; reminderId: string; title: string; on: string; previousDue: string; kind: Kind; before?: Reminder };

export const CATEGORIES = ["Grooming", "Hygiene", "Skincare", "Health", "Home", "Task"];

const pad = (n: number) => String(n).padStart(2, "0");
export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = (k: string) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (k: string, n: number) => { const d = fromKey(k); d.setDate(d.getDate() + n); return toKey(d); };
export const daysBetween = (a: string, b: string) => Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 864e5);

/** Next due date after finishing on `on`. Counts from the day it was done, but keeps the weekday for weekly items. */
export function nextDue(r: Reminder, on: string): string | null {
  if (r.unit === "once") return null;
  if (r.unit === "day") return addDays(on, r.every);
  if (r.unit === "week") {
    let next = r.due;
    while (next <= on) next = addDays(next, 7 * r.every);
    return next;
  }
  const d = fromKey(on);
  const target = new Date(d.getFullYear(), d.getMonth() + r.every, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(r.anchorDay, last));
  return toKey(target);
}

export function describe(r: Pick<Reminder, "unit" | "every">) {
  if (r.unit === "once") return "One time";
  return r.every === 1 ? `Every ${r.unit}` : `Every ${r.every} ${r.unit}s`;
}

export function dueLabel(due: string, today: string) {
  const n = daysBetween(today, due);
  if (n === 0) return "Due today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "1 day late";
  return n < 0 ? `${-n} days late` : `In ${n} days`;
}

export const nextSaturday = (today: string) => addDays(today, (6 - fromKey(today).getDay() + 7) % 7);

export const TEMPLATES: { title: string; category: string; unit: Unit; every: number; weekend?: boolean }[] = [
  { title: "Cut nails", category: "Grooming", unit: "week", every: 1, weekend: true },
  { title: "Fortnightly hygiene routine", category: "Hygiene", unit: "week", every: 2 },
  { title: "Haircut", category: "Grooming", unit: "week", every: 4 },
  { title: "Trim beard", category: "Grooming", unit: "day", every: 4 },
  { title: "Change bedsheet", category: "Home", unit: "week", every: 1, weekend: true },
  { title: "Wash towel", category: "Hygiene", unit: "day", every: 3 },
  { title: "Replace toothbrush", category: "Hygiene", unit: "month", every: 3 },
  { title: "Dental check-up", category: "Health", unit: "month", every: 6 },
  { title: "Clean cricket kit", category: "Home", unit: "week", every: 2, weekend: true },
];

/** Monday of the week containing `k`. */
export const weekStart = (k: string) => addDays(k, -((fromKey(k).getDay() + 6) % 7));

/** Ticked items against everything that has come up from Monday to today. */
export function weekStats(history: Done[], reminders: Reminder[], today: string) {
  const start = weekStart(today);
  const week = history.filter((h) => h.on >= start && h.on <= today);
  const done = week.filter((h) => h.kind === "done").length;
  const total = done + week.filter((h) => h.kind === "skipped").length + reminders.filter((r) => r.due <= today).length;
  const days = Array.from({ length: 7 }, (_, i) => {
    const key = addDays(start, i);
    const on = week.filter((h) => h.on === key);
    return { key, ticked: key < today && on.some((h) => h.kind === "done") && !on.some((h) => h.kind === "skipped") };
  });
  return { start, done, total, percent: total ? Math.round((done / total) * 100) : 0, days };
}

export function act(r: Reminder, kind: Kind, today: string): Reminder | null {
  if (kind === "snoozed") return { ...r, due: addDays(today, 1) };
  const due = nextDue(r, today);
  return due ? { ...r, due } : null;
}
