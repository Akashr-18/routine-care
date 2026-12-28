"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { describe, dueLabel, fromKey, weekStats, type Done, type Reminder } from "@/lib/schedule";
import Icon, { categoryIcon } from "./Icon";
import type { Props } from "./types";

const fmt = (k: string, o: Intl.DateTimeFormatOptions) => fromKey(k).toLocaleDateString("en-GB", o).replace(",", "");
const NOTE = { done: "Done · nice work", skipped: "Skipped", snoozed: "Snoozed to tomorrow" };
const point = (p: number, r: number) => [110 - r * Math.cos(Math.PI * p), 108 - r * Math.sin(Math.PI * p)];

export default function Today({ data, today, update, mark, undo, edit }: Props) {
  const [photoError, setPhotoError] = useState("");
  const todays = data.history.filter((h) => h.on === today);
  const count = (k: Done["kind"]) => todays.filter((h) => h.kind === k).length;
  const due = data.reminders.filter((r) => r.due <= today);
  const done = count("done");
  const total = done + due.length;
  const ratio = total ? done / total : 0;
  const week = weekStats(data.history, data.reminders, today);

  // Open and handled cards share one list, so a ticked card stays where it was.
  const cards: { key: string; order: number; r?: Reminder; h?: Done }[] = [
    ...due.map((r) => ({ key: r.id, order: r.order ?? 0, r })),
    ...todays.filter((h) => !due.some((r) => r.id === h.reminderId))
      .map((h) => ({ key: h.reminderId, order: h.before?.order ?? 0, h, r: h.before })),
  ].sort((a, b) => a.order - b.order);

  const pickPhoto = async (file?: File) => {
    if (!file) return;
    try {
      const img = await createImageBitmap(file);
      const scale = Math.min(1, 900 / img.width);
      const c = document.createElement("canvas");
      c.width = img.width * scale; c.height = img.height * scale;
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      update((d) => ({ ...d, photo: c.toDataURL("image/jpeg", 0.8) }));
      setPhotoError("");
    } catch { setPhotoError("That image could not be opened. Try a JPG or PNG."); }
  };

  const tiles = [["Due now", due.length], ["Completed", done], ["Skipped", count("skipped")], ["Snoozed", count("snoozed")]] as const;
  const [nx, ny] = point(week.percent / 100, 77);

  return (
    <>
      <section className="relative h-[166px] overflow-hidden rounded-[20px] p-[18px]"
        style={{ background: "linear-gradient(115deg,#ae1d29 0%,#a9111e 55%,#58151a 100%)" }}>
        {data.photo && <div className="absolute inset-0 bg-cover bg-top opacity-55" style={{ backgroundImage: `url(${data.photo})`, maskImage: "linear-gradient(90deg,transparent 25%,black)" }} />}
        <div className="absolute inset-0" style={{ background: "repeating-linear-gradient(90deg,transparent 0 28px,#ffffff0b 28px 56px)" }} />
        <label className="absolute right-3 top-2.5 z-10 cursor-pointer text-[13px] font-bold text-[#d9682c]">
          {data.photo ? "Change photo" : "Celebration photo"}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => pickPhoto(e.target.files?.[0])} />
        </label>
        <div className="relative">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-gold">Today · {fmt(today, { weekday: "short", day: "numeric", month: "short" })}</p>
          <p className="mt-1 flex items-baseline gap-2 font-score font-bold">
            <span className="text-[72px] leading-[0.95]">{done}/{total}</span><span className="text-lg uppercase tracking-wide">Done</span>
          </p>
          <p className="max-w-[175px] text-sm leading-[19px]">
            {total === 0 ? "No tasks in today’s innings." : due.length === 0 ? "Innings complete. Well played." : `${due.length} more to finish today’s innings.`}
          </p>
        </div>
        <svg viewBox="0 0 100 100" className="absolute right-[20px] top-[34px] size-[100px] -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r="44" fill="none" stroke="#ffffff33" strokeWidth="10" />
          <motion.circle cx="50" cy="50" r="44" fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round"
            initial={false} animate={{ pathLength: ratio, opacity: ratio ? 1 : 0 }} />
        </svg>
        <span className="absolute right-[20px] top-[34px] grid size-[100px] place-items-center font-score text-[28px] font-bold">{Math.round(ratio * 100)}%</span>
      </section>
      {photoError && <p role="alert" className="mt-2 text-sm text-gold">{photoError}</p>}

      <dl className="mt-4 grid grid-cols-4 gap-2">
        {tiles.map(([label, n], i) => (
          <div key={label} className={`flex h-[74px] flex-col-reverse items-center justify-center rounded-2xl border ${i === 0 ? "border-ball bg-ball" : "border-line bg-stand"}`}>
            <dt className={`text-xs ${i === 0 ? "font-bold" : "text-muted"}`}>{label}</dt>
            <dd className={`font-score text-[32px] font-bold leading-9 ${i === 1 ? "text-gold" : ""}`}>{n}</dd>
          </div>
        ))}
      </dl>

      <section className="card mt-4 p-[14px]">
        <div className="flex items-baseline justify-between">
          <h2 className="heading text-lg">This week</h2>
          <p className="text-[13px] text-muted">{fmt(week.start, { weekday: "short", day: "numeric" })} – {fmt(week.days[6].key, { weekday: "short", day: "numeric", month: "short" })}</p>
        </div>
        <svg viewBox="0 0 220 128" className="mx-auto mt-2 block w-[220px]" role="img" aria-label={`${week.percent}% of this week's tasks done`}>
          <defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="14" x2="206" y1="0" y2="0"><stop stopColor="#e11d2e" /><stop offset="1" stopColor="#f5a52e" /></linearGradient></defs>
          <path d="M14 108A96 96 0 0 1 206 108" fill="none" stroke="#26262f" strokeWidth="17" strokeLinecap="round" />
          {week.percent > 0 && <path d={`M14 108A96 96 0 0 1 ${point(week.percent / 100, 96).join(" ")}`} fill="none" stroke="url(#g)" strokeWidth="17" strokeLinecap="round" />}
          <motion.line x1="110" y1="108" initial={false} animate={{ x2: nx, y2: ny }} stroke="#f4f4f6" strokeWidth="4" strokeLinecap="round" />
          <circle cx="110" cy="108" r="8.5" fill="#f4f4f6" />
          <text x="14" y="127" textAnchor="middle" fontSize="12" fill="#9b9ba6">0%</text>
          <text x="206" y="127" textAnchor="middle" fontSize="12" fill="#9b9ba6">100%</text>
        </svg>
        <p className="-mt-1.5 text-center font-score text-[42px] font-bold leading-[44px]">{week.percent}%</p>
        <p className="text-center text-[13px] text-muted">of this week&apos;s tasks done</p>
        <p className="mt-1.5 border-t border-line pt-2.5 text-center text-xs text-muted">{week.done} of {week.total} tasks completed, Mon to today</p>
        <ul className="mt-2.5 grid grid-cols-7 justify-items-center text-xs text-muted">
          {week.days.map((d, i) => (
            <li key={d.key} className="flex flex-col items-center gap-2">
              <span className={`grid size-8 place-items-center rounded-full ${d.ticked ? "bg-ball text-white" : d.key === today ? "border-2 border-amber" : "bg-line"}`}>
                {d.ticked && <Icon name="check" className="size-4" />}
              </span>
              {"MTWTFSS"[i]}
            </li>
          ))}
        </ul>
      </section>

      <div className="mb-3 mt-[17px] flex items-baseline justify-between">
        <h2 className="heading">On the crease</h2><p className="text-[13px] text-muted">{due.length} left</p>
      </div>
      <ul className="space-y-[11px]">
        <AnimatePresence initial={false} mode="popLayout">
          {cards.map(({ key, r, h }) => (
            <motion.li key={key} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: 60 }}
              className={`card p-3 ${h ? "!border-amber/70" : ""}`}>
              <div className="flex items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-wine text-rose">
                  <Icon name={categoryIcon[r?.category ?? "Task"] ?? "check"} className="size-[22px]" />
                </span>
                <button className="min-w-0 flex-1 text-left" onClick={() => r && !h && edit(r)}>
                  <span className={`block truncate text-base font-bold ${h ? "text-muted line-through" : ""}`}>{h ? h.title : r!.title}</span>
                  <span className="block text-[13px] text-muted">
                    {h ? NOTE[h.kind] : `${r!.category} · ${r!.due < today ? dueLabel(r!.due, today) : r!.unit === "week" || r!.unit === "once" ? "Due today" : describe(r!)}`}
                  </span>
                </button>
                {h && <button className="btn-quiet" onClick={() => undo(h.id)}>Undo</button>}
              </div>
              {!h && (
                <div className="mt-2.5 grid grid-cols-[91fr_132fr_92fr] gap-2">
                  <motion.button whileTap={{ scale: 0.95 }} className="btn-main" onClick={() => mark(r!, "done")}>Done</motion.button>
                  <button className="btn-quiet whitespace-nowrap !px-1" onClick={() => mark(r!, "snoozed")}>Snooze 1 day</button>
                  <button className="btn-quiet" onClick={() => mark(r!, "skipped")}>Skip</button>
                </div>
              )}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {!cards.length && (
        <div className="card p-4 text-sm text-muted">
          <p>Nothing on the crease today.</p>
          <button className="btn-quiet mt-3" onClick={() => edit("new")}>Add a reminder</button>
        </div>
      )}
    </>
  );
}
