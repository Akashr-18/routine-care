import { test } from "node:test";
import assert from "node:assert/strict";
import { periods, count } from "../lib/history.ts";
import type { Done } from "../lib/schedule.ts";

const h: Done[] = [{ id: "1", reminderId: "n", title: "Cut nails", on: "2026-12-27", previousDue: "2026-12-26", kind: "done" }];

test("daily shows 7 days, newest first", () => {
  const d = periods(h, "2026-12-28", "Daily");
  assert.deepEqual([d.length, d[0].title, d[1].title, d[1].sub, count(d[1].items, "done")], [7, "Today", "Sunday", "Dec 27", 1]);
});
test("six weeks start on Sundays", () => {
  const w = periods(h, "2026-12-28", "Weekly");
  assert.deepEqual([w[0].key, w[5].key, w[0].items.length], ["2026-12-27", "2026-11-22", 1]);
});
test("six months cross the year", () => {
  const m = periods(h, "2027-01-03", "Monthly");
  assert.deepEqual([m[0].title, m[1].title, m[1].items.length, m[5].key], ["January", "December", 1, "2026-08-01"]);
});
