"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { EMPTY, isDemo, loadData, moveLocalData, saveData, cloudOn, type Data } from "@/lib/store";
import { Conflict, supabase } from "@/lib/cloud";
import { act, toKey, type Kind, type Reminder } from "@/lib/schedule";
import { DEMO_TODAY, seedDemo } from "@/lib/demo";
import Today from "./Today";
import { AllReminders } from "./Lists";
import History from "./History";
import DocumentForm, { type DocDraft } from "./DocumentForm";
import Sheet from "./Sheet";
import { photoUrl } from "@/lib/image";
import ReminderForm from "./ReminderForm";
import Vault from "./Vault";
import Icon, { type IconName } from "./Icon";

const TABS: [string, IconName][] = [["Today", "calendar"], ["All", "list"], ["Docs", "folder"], ["History", "chart"]];
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export type Account = { email: string; name: string };

export default function App({ account }: { account?: Account }) {
  const [data, setData] = useState<Data>(EMPTY);
  const latest = useRef<Data>(EMPTY); // the newest data, including changes not yet saved
  const unsaved = useRef<Data | null>(null);
  const saving = useRef(false);
  const [today, setToday] = useState("");
  const [tab, setTab] = useState("Today");
  const [editing, setEditing] = useState<Reminder | "new" | null>(null);
  const [error, setError] = useState("");
  const [choosing, setChoosing] = useState(false);
  const [draft, setDocument] = useState<DocDraft | null>(null);
  const [saved, setSaved] = useState(0);
  const [settings, setSettings] = useState(false);

  useEffect(() => {
    let loaded = false;
    let timer: ReturnType<typeof setInterval>;
    // Roll over to the new day if the app is left open overnight.
    const tick = () => loaded && setToday(isDemo() ? DEMO_TODAY : toKey(new Date()));
    const show = (d: Data) => { latest.current = d; setData(d); };
    (async () => {
      try {
        if (account) await moveLocalData(account.email);
        let saved = await loadData();
        if (isDemo() && !saved.reminders.length) await saveData((saved = await seedDemo()));
        show(saved);
      } catch { setError("Your data could not be loaded, so nothing will be changed. Check your connection and reload."); return; }
      loaded = true;
      tick();
      timer = setInterval(tick, 60_000);
    })();
    // Coming back to the app: pick up changes made on another device.
    const refresh = async () => {
      if (document.hidden || !loaded) return;
      tick();
      if (!cloudOn() || saving.current || unsaved.current) return;
      saving.current = true; // hold saves until we know what is stored
      try {
        const d = await loadData();
        if (unsaved.current) { unsaved.current = null; setError("This was updated from your account. Please redo your last change."); }
        show(d);
      } catch { /* keep what is on screen */ }
      saving.current = false;
      void flush();
    };
    const retry = () => void flush();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", retry);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh); window.removeEventListener("online", retry); };
  }, []);

  // One save at a time; changes made while saving are sent together afterwards.
  async function flush() {
    if (saving.current) return;
    saving.current = true;
    while (unsaved.current) {
      const next = unsaved.current;
      unsaved.current = null;
      try {
        await saveData(next);
        setError("");
      } catch (e) {
        if (e instanceof Conflict) {
          unsaved.current = null;
          try { latest.current = await loadData(); unsaved.current = null; setData(latest.current); setError("This was changed on another device, so it has been reloaded. Please redo your last change."); }
          catch { setError("Could not reload. Check your connection and reload the app."); }
        } else {
          unsaved.current ??= next; // keep it for the next try
          setError("Not saved. Check your connection; it will retry with your next change.");
          break;
        }
      }
    }
    saving.current = false;
  }

  const update = (change: (d: Data) => Data) => {
    latest.current = change(latest.current);
    setData(latest.current);
    unsaved.current = latest.current;
    void flush();
  };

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

  const initials = account ? account.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() : "AA";
  const props = { data, today, update, mark, undo, edit: setEditing };
  return (
    <MotionConfig reducedMotion="user">
      <main className="mx-auto max-w-[430px] px-4 pb-32 pt-5">
        {(tab === "Today" || tab === "All") && (
          <header className="mb-4 flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-[10px] bg-ball font-score text-2xl font-bold">R</span>
            <h1 className="flex-1 font-score text-[22px] font-bold uppercase tracking-wider">Routine Care</h1>
            <button onClick={() => setSettings(true)} aria-label="Account and settings" className="grid size-9 place-items-center rounded-full bg-line text-[13px] font-bold text-gold">{initials}</button>
          </header>
        )}
        {error && <p role="alert" className="mb-4 rounded-xl border border-ball p-3 text-sm">{error}</p>}
        <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}>
          {tab === "Today" && <Today {...props} />}
          {tab === "All" && <AllReminders {...props} />}
          {tab === "History" && <History {...props} initials={initials} settings={() => setSettings(true)} />}
          {tab === "Docs" && <Vault data={data} today={today} update={update} saved={saved} addDocument={setDocument} />}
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
          <motion.button whileTap={{ scale: 0.9 }} onClick={() => setChoosing(true)} aria-label="Add"
            className="col-start-3 row-start-1 -mt-1 grid size-14 place-items-center self-start justify-self-center rounded-full bg-ball shadow-[0_6px_22px_#e11d2e88]">
            <Icon name="plus" className="size-6" />
          </motion.button>
        </div>
      </nav>

      <AnimatePresence>
        {choosing && (
          <Sheet key="choose" title="What are you adding?" onClose={() => setChoosing(false)}>
            <div className="grid grid-cols-2 gap-3">
              {([["Reminder", "clock", () => setEditing("new")], ["Document", "folder", () => setDocument({})]] as const).map(([label, icon, go]) => (
                <button key={label} onClick={() => { setChoosing(false); go(); }} className="card flex h-28 flex-col items-center justify-center gap-2 font-bold">
                  <Icon name={icon} className="size-7 text-rose" />{label}
                </button>
              ))}
            </div>
          </Sheet>
        )}
        {draft && (
          <DocumentForm key="document" buckets={data.buckets} today={today} draft={draft}
            onClose={() => setDocument(null)} onSaved={() => { setDocument(null); setSaved((n) => n + 1); setTab("Docs"); }} />
        )}
        {settings && (
          <Sheet key="settings" title="Settings" onClose={() => setSettings(false)}>
            <p className="mb-3 break-all text-sm text-muted">{account ? `Signed in as ${account.email}` : "Saved on this device only."}</p>
            <label className="btn-quiet w-full cursor-pointer">
              {data.photo ? "Change background photo" : "Choose background photo"}
              <input type="file" accept="image/*" className="sr-only" onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try { const photo = await photoUrl(file); update((d) => ({ ...d, photo })); setSettings(false); }
                catch { setError("That image could not be opened. Try a JPG or PNG."); setSettings(false); }
              }} />
            </label>
            {data.photo && <button className="btn-quiet mt-3 w-full" onClick={() => { update((d) => ({ ...d, photo: "" })); setSettings(false); }}>Remove photo</button>}
            {account && <button className="btn-quiet mt-3 w-full" onClick={() => {
              if (unsaved.current && !confirm("Your last change is not saved yet. Sign out anyway?")) return;
              void supabase!.auth.signOut({ scope: "local" });
            }}>Sign out</button>}
          </Sheet>
        )}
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
