"use client";
import { useState } from "react";
import { CATEGORIES, TEMPLATES, describe, fromKey, nextSaturday, type Reminder, type Unit } from "@/lib/schedule";
import { uid } from "./App";
import Sheet from "./Sheet";

export default function ReminderForm({ initial, today, onSave, onDelete, onClose }: {
  initial: Reminder | null; today: string;
  onSave: (r: Reminder) => void; onDelete: (id: string) => void; onClose: () => void;
}) {
  const [r, setR] = useState<Reminder>(initial ?? { id: uid(), title: "", category: CATEGORIES[0], notes: "", unit: "week", every: 1, due: today, anchorDay: 1, order: Date.now() });
  const [confirm, setConfirm] = useState(false);
  const set = (p: Partial<Reminder>) => setR((x) => ({ ...x, ...p }));

  return (
    <Sheet title={initial ? "Edit reminder" : "New reminder"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => {
        e.preventDefault();
        if (!r.title.trim()) return;
        const anchorDay = initial && initial.due === r.due ? initial.anchorDay : fromKey(r.due).getDate();
        onSave({ ...r, title: r.title.trim(), every: Math.max(1, Math.round(r.every) || 1), anchorDay });
      }}>
        {!initial && (
          <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Quick picks">
            {TEMPLATES.map((t) => (
              <button type="button" key={t.title} title={describe(t)}
                onClick={() => set({ title: t.title, category: t.category, unit: t.unit, every: t.every, due: t.weekend ? nextSaturday(today) : today })}
                className="shrink-0 rounded-full border border-line px-3 py-1.5 text-sm text-muted">{t.title}</button>
            ))}
          </div>
        )}
        <label className="block">What is it?
          <input className="field mt-1" required autoFocus maxLength={80} value={r.title} onChange={(e) => set({ title: e.target.value })} />
        </label>
        <label className="block">Category
          <select className="field mt-1" value={r.category} onChange={(e) => set({ category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label>Repeats
            <select className="field mt-1" value={r.unit} onChange={(e) => set({ unit: e.target.value as Unit })}>
              <option value="once">One time</option><option value="day">Days</option>
              <option value="week">Weeks</option><option value="month">Months</option>
            </select>
          </label>
          {r.unit !== "once" && (
            <label>Every
              <input type="number" min={1} max={365} className="field mt-1" value={r.every || ""} onChange={(e) => set({ every: Number(e.target.value) })} />
            </label>
          )}
        </div>
        <label className="block">Next due
          <input type="date" required className="field mt-1" value={r.due} onChange={(e) => set({ due: e.target.value })} />
        </label>
        <label className="block">Notes
          <textarea className="field mt-1" rows={2} value={r.notes} onChange={(e) => set({ notes: e.target.value })} />
        </label>
        <div className="flex gap-2 pt-1">
          <button className="btn-main flex-1">Save reminder</button>
          {initial && (
            <button type="button" className="btn-quiet" onClick={() => (confirm ? onDelete(r.id) : setConfirm(true))}>
              {confirm ? "Tap again to delete" : "Delete"}
            </button>
          )}
        </div>
      </form>
    </Sheet>
  );
}
