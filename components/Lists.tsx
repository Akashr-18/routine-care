"use client";
import { useState } from "react";
import { CATEGORIES, describe, dueLabel } from "@/lib/schedule";
import Icon, { categoryIcon } from "./Icon";
import type { Props } from "./types";

export const chip = (on: boolean) =>
  `shrink-0 rounded-full border px-3 py-1.5 text-sm ${on ? "border-ball bg-ball font-bold" : "border-line text-muted"}`;

export function AllReminders({ data, today, edit }: Props) {
  const [category, setCategory] = useState("All");
  const list = data.reminders.filter((r) => category === "All" || r.category === category).sort((a, b) => a.due.localeCompare(b.due));
  return (
    <>
      <h2 className="heading mb-3">All reminders</h2>
      <div className="flex gap-2 overflow-x-auto pb-3">
        {["All", ...CATEGORIES].map((c) => (
          <button key={c} onClick={() => setCategory(c)} aria-pressed={category === c} className={chip(category === c)}>{c}</button>
        ))}
      </div>
      <ul className="space-y-[11px]">
        {list.map((r) => (
          <li key={r.id}>
            <button onClick={() => edit(r)} className="card flex w-full items-center gap-3 p-3 text-left">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-wine text-rose"><Icon name={categoryIcon[r.category] ?? "check"} className="size-[22px]" /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{r.title}</span>
                <span className="text-[13px] text-muted">{r.category} · {describe(r)}</span>
              </span>
              <span className="text-[13px] text-gold">{dueLabel(r.due, today)}</span>
            </button>
          </li>
        ))}
      </ul>
      {!list.length && <p className="py-6 text-muted">Nothing here yet. Use the plus button to add a reminder.</p>}
    </>
  );
}
