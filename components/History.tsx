"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { count, periods, shortDate, type View } from "@/lib/history";
import { fromKey } from "@/lib/schedule";
import Icon from "./Icon";
import type { Props } from "./types";

const KINDS = [["done", "Done", "#e11d2e"], ["skipped", "Skipped", "#f5823a"], ["snoozed", "Snoozed", "#9b9ba6"]] as const;
const dot = (colour: string) => <span className="size-1.5 shrink-0 rounded-full" style={{ background: colour }} />;
const LABEL = { Daily: "Last 7 days", Weekly: "Last 6 weeks", Monthly: "Last 6 months" };

export default function History({ data, today, settings, initials }: Props & { settings: () => void; initials: string }) {
  const [view, setView] = useState<View>("Daily");
  const [open, setOpen] = useState<string>("");
  const weeks = periods(data.history, today, "Weekly").reverse();
  const top = Math.max(4, ...weeks.flatMap((w) => KINDS.map(([k]) => count(w.items, k))));
  const list = periods(data.history, today, view);

  return (
    <>
      <header className="flex items-center gap-3">
        <span className="grid size-[45px] place-items-center rounded-xl bg-ball font-score text-2xl font-bold">R</span>
        <div className="flex-1">
          <p className="font-score text-2xl font-bold uppercase leading-6">Routine Care</p>
          <p className="text-[13px] text-muted">{fromKey(today).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }).replace(",", "")}</p>
        </div>
        <button onClick={settings} aria-label="Settings" className="grid size-9 place-items-center text-muted"><Icon name="gear" className="size-[19px]" /></button>
        <button onClick={settings} aria-label="Account" className="grid size-9 place-items-center rounded-full bg-stand font-score font-bold text-gold">{initials}</button>
      </header>

      <p className="mt-8 text-[11px] font-bold uppercase tracking-[0.3em] text-muted">Your consistency</p>
      <h1 className="font-score text-[34px] font-bold uppercase leading-10">History</h1>

      <section className="card mt-4 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[15px] font-bold">Last 6 weeks</h2>
          <ul className="flex gap-3 text-[11px] text-muted">
            {KINDS.map(([k, label, c]) => <li key={k} className="flex items-center gap-1.5">{dot(c)}{label}</li>)}
          </ul>
        </div>
        <div className="relative mt-3 h-[180px] overflow-hidden rounded-xl bg-night">
          {data.photo && <>
            <div className="absolute inset-0 bg-cover bg-center opacity-70" style={{ backgroundImage: `url(${data.photo})` }} />
            <div className="absolute inset-0 bg-gradient-to-t from-night via-night/30 to-night/40" />
          </>}
          {[4, 113, 149].map((y) => <div key={y} className="absolute inset-x-1 border-t border-dashed border-line" style={{ top: y }} />)}
          <div className="absolute inset-0 grid grid-cols-6">
            {weeks.map((w) => (
              <div key={w.key} role="img" aria-label={`Week of ${shortDate(w.key)}: ${KINDS.map(([k]) => `${count(w.items, k)} ${k}`).join(", ")}`} className="flex flex-col items-center">
                <div className="flex h-[149px] items-end gap-1">
                  {KINDS.map(([k, , c]) => {
                    const n = count(w.items, k);
                    return n > 0 && <motion.span key={k} className="w-2.5 rounded-t" style={{ background: c }} initial={{ height: 0 }} animate={{ height: (n / top) * 140 }} />;
                  })}
                </div>
                <span className="mt-1.5 text-[11px] text-muted">{shortDate(w.key)}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mt-6 grid grid-cols-3 rounded-xl bg-[#222229] p-1">
        {(["Daily", "Weekly", "Monthly"] as View[]).map((v) => (
          <button key={v} aria-pressed={view === v} onClick={() => { setView(v); setOpen(""); }}
            className={`rounded-lg py-1.5 text-[13px] font-bold ${view === v ? "bg-night text-chalk" : "text-muted"}`}>{v}</button>
        ))}
      </div>
      <p className="mx-1 my-2.5 text-[13px] text-muted">{LABEL[view]}</p>

      <ul className="card divide-y divide-line overflow-hidden">
        {list.map((p, i) => (
          <li key={p.key} className={i === 0 ? "bg-[#21141b]" : ""}>
            <button className="w-full p-4 text-left" aria-expanded={open === p.key} onClick={() => setOpen(open === p.key ? "" : p.key)}>
              <span className="flex items-start justify-between">
                <span>
                  <span className="block text-[15px] font-bold">{p.title}</span>
                  <span className="block text-xs text-muted">{p.sub}</span>
                </span>
                <motion.span animate={{ rotate: open === p.key ? 180 : 0 }} className="text-muted"><Icon name="chevron" className="size-[18px]" /></motion.span>
              </span>
              <span className="mt-2.5 flex gap-3.5 text-xs text-muted">
                {KINDS.map(([k, , c]) => <span key={k} className="flex items-center gap-1.5">{dot(c)}{count(p.items, k)} {k}</span>)}
              </span>
            </button>
            <AnimatePresence initial={false}>
              {open === p.key && (
                <motion.ul initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden px-4">
                  <div className="mb-3 space-y-2 border-l-2 border-line pl-3">
                    {p.items.map((h) => {
                      const [, label, c] = KINDS.find(([k]) => k === h.kind)!;
                      return (
                        <li key={h.id} className="flex items-center gap-2.5 text-sm">
                          {dot(c)}<span className="min-w-0 flex-1 truncate">{h.title}</span>
                          <span className="text-[11px] text-muted">{view === "Daily" ? label : `${label}, ${shortDate(h.on)}`}</span>
                        </li>
                      );
                    })}
                    {!p.items.length && <li className="text-xs text-muted">Nothing recorded.</li>}
                  </div>
                </motion.ul>
              )}
            </AnimatePresence>
          </li>
        ))}
      </ul>
    </>
  );
}
