import { test } from "node:test";
import assert from "node:assert/strict";
import { nextDue, nextSaturday, dueLabel, weekStats, act, type Reminder, type Done } from "../lib/schedule.ts";

const r = (p: Partial<Reminder>): Reminder =>
  ({ id: "1", title: "t", category: "Home", notes: "", unit: "day", every: 1, due: "2026-12-26", anchorDay: 26, ...p });

test("daily counts from the day it was done", () => assert.equal(nextDue(r({ every: 4 }), "2026-12-30"), "2027-01-03"));
test("weekly stays on its weekday, even when late", () => assert.equal(nextDue(r({ unit: "week" }), "2026-12-28"), "2027-01-02"));
test("weekly done early moves past the current due date only if reached", () =>
  assert.equal(nextDue(r({ unit: "week", due: "2027-01-02" }), "2027-01-02"), "2027-01-09"));
test("month end is kept", () => {
  assert.equal(nextDue(r({ unit: "month", anchorDay: 31 }), "2027-01-31"), "2027-02-28");
  assert.equal(nextDue(r({ unit: "month", anchorDay: 31 }), "2027-02-28"), "2027-03-31");
});
test("one-time items do not repeat", () => assert.equal(nextDue(r({ unit: "once" }), "2026-12-26"), null));
test("labels", () => {
  assert.equal(nextSaturday("2026-12-28"), "2027-01-02");
  assert.equal(dueLabel("2026-12-26", "2026-12-28"), "2 days late");
});

test("week figures match the mockup", () => {
  const h = (on: string, i: number): Done => ({ id: `${i}`, reminderId: "x", title: "t", on, previousDue: on, kind: "done" });
  const history = ["21", "21", "21", "21", "22", "22", "22", "22", "23"].map((d, i) => h(`2026-12-${d}`, i));
  const w = weekStats(history, [r({ due: "2026-12-23" }), r({ due: "2026-12-23" }), r({ due: "2026-12-23" })], "2026-12-23");
  assert.deepEqual([w.done, w.total, w.percent, w.start], [9, 12, 75, "2026-12-21"]);
  assert.deepEqual(w.days.map((d) => d.ticked), [true, true, false, false, false, false, false]);
});
test("snooze moves to tomorrow; a finished one-time item goes away", () => {
  assert.equal(act(r({}), "snoozed", "2026-12-28")?.due, "2026-12-29");
  assert.equal(act(r({ unit: "once" }), "done", "2026-12-28"), null);
});
