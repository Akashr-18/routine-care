"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { EMPTY, isDemo, loadData, saveData, type Data } from "@/lib/store";
import { act, toKey, type Kind, type Reminder } from "@/lib/schedule";
import { DEMO_TODAY, seedDemo } from "@/lib/demo";
import Today from "./Today";
import { AllReminders, History } from "./Lists";
import ReminderForm from "./ReminderForm";
import Vault from "./Vault";
import Icon, { type IconName } from "./Icon";

const TABS: [string, IconName][] = [["Today", "calendar"], ["All", "list"], ["Docs", "folder"], ["History", "chart"]];
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export default function App() {
  const [data, setData] = useState<Data>(EMPTY);
  const [today, setToday] = useState("");
  const [tab, setTab] = useState("Today");
  const [editing, setEditing] = useState<Reminder | "new" | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let loaded = false;
    let timer: ReturnType<typeof setInterval>;
    // Roll over to the new day if the app is left open overnight.
    const tick = () => loaded && setToday(isDemo() ? DEMO_TODAY : toKey(new Date()));
    (async () => {
      try {
        let saved = loadData();
        if (isDemo() && !saved.reminders.length) saveData((saved = await seedDemo()));
        setData(saved);
      } catch { setError("Saved data could not be read. Nothing will be overwritten until you reload successfully."); return; }
      loaded = true;
      tick();
      timer = setInterval(tick, 60_000);
    })();
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, []);

  const update = (change: (d: Data) => Data) =>
    setData((old) => {
      const next = change(old);
      try { saveData(next); setError(""); } catch { setError("This browser could not save. Free up space and try again."); }
      return next;
    });

  const mark = (r: Reminder, kind: Kind) =>
    update((d) => {
      const current = d.reminders.find((x) => x.id === r.id);
      if (!current || current.due > today) return d;
      const next = act(current, kind, today);
      return {
        ...d,
        reminders: next ? d.reminders.map((x) => (x.id === r.id ? next : x)) : d.reminders.filter((x) => x.id !== r.id),
        history: [{ id: uid(), reminderId: r.id, title: r.title, on: today, previousDue: current.due, kind, before: current }, ...d.history].slice(0, 500),
      };
    });

  const undo = (id: string) =>
    update((d) => {
      const h = d.history.find((x) => x.id === id);
      if (!h) return d;
      const exists = d.reminders.some((r) => r.id === h.reminderId);
      return {
        ...d,
        history: d.history.filter((x) => x.id !== id),
        reminders: exists ? d.reminders.map((r) => (r.id === h.reminderId ? { ...r, due: h.previousDue } : r))
          : h.before ? [...d.reminders, h.before] : d.reminders,
      };
    });

  if (!today) return <p className="p-8 text-muted">{error || "Loading"}</p>;

  const props = { data, today, update, mark, undo, edit: setEditing };
  return (
    <MotionConfig reducedMotion="user">
      <main className="mx-auto max-w-[430px] px-4 pb-32 pt-5">
        {tab !== "Docs" && (
          <header className="mb-4 flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-[10px] bg-ball font-score text-2xl font-bold">R</span>
            <h1 className="flex-1 font-score text-[22px] font-bold uppercase tracking-wider">Routine Care</h1>
            <span className="grid size-9 place-items-center rounded-full bg-line text-[13px] font-bold text-gold">AR</span>
          </header>
        )}
        {error && <p role="alert" className="mb-4 rounded-xl border border-ball p-3 text-sm">{error}</p>}
        <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}>
          {tab === "Today" && <Today {...props} />}
          {tab === "All" && <AllReminders {...props} />}
          {tab === "History" && <History {...props} />}
          {tab === "Docs" && <Vault data={data} today={today} update={update} />}
        </motion.div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 border-t border-line bg-bar pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid h-[76px] max-w-[430px] grid-cols-5">
          {TABS.map(([t, icon], i) => (
            <button key={t} onClick={() => setTab(t)} aria-current={tab === t ? "page" : undefined}
              style={{ gridColumnStart: i < 2 ? i + 1 : i + 2 }}
              className={`row-start-1 flex flex-col items-center justify-center gap-1 text-xs font-semibold ${tab === t ? "text-[#ff4655]" : "text-muted"}`}>
              <Icon name={icon} className="size-[22px]" />{t}
            </button>
          ))}
          <motion.button whileTap={{ scale: 0.9 }} onClick={() => setEditing("new")} aria-label="Add reminder"
            className="col-start-3 row-start-1 -mt-1 grid size-14 place-items-center self-start justify-self-center rounded-full bg-ball shadow-[0_6px_22px_#e11d2e88]">
            <Icon name="plus" className="size-6" />
          </motion.button>
        </div>
      </nav>

      <AnimatePresence>
        {editing && (
          <ReminderForm initial={editing === "new" ? null : editing} today={today}
            onClose={() => setEditing(null)}
            onSave={(r) => {
              update((d) => ({ ...d, reminders: d.reminders.some((x) => x.id === r.id)
                ? d.reminders.map((x) => (x.id === r.id ? r : x)) : [...d.reminders, r] }));
              setEditing(null);
            }}
            onDelete={(id) => { update((d) => ({ ...d, reminders: d.reminders.filter((x) => x.id !== id) })); setEditing(null); }} />
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
