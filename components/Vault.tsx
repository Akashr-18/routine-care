"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { DOC_CATEGORIES, deleteDoc, fileOf, listDocs, cloudOn, type Bucket, type Data, type Doc } from "@/lib/store";
import { daysBetween, fromKey } from "@/lib/schedule";
import type { DocDraft } from "./DocumentForm";
import { chip } from "./Lists";
import Sheet from "./Sheet";
import DocumentPreview from "./DocumentPreview";
import { isApp, shareFile } from "@/lib/native";
import Icon, { type IconName } from "./Icon";

const ATTENTION_DAYS = 60;
const bucketIcon = (n: string): IconName =>
  /insur/i.test(n) ? "shield" : /bill|utilit/i.test(n) ? "receipt" : /ident|id\b/i.test(n) ? "id" : "folder";

// A checklist item is covered by a file added for it, or one with the same name.
const fills = (d: Doc, need: string) => d.need === need || d.name.toLowerCase() === need.toLowerCase();

type Update = (c: (d: Data) => Data) => void;

export default function Vault({ data, today, update, saved, addDocument }: {
  data: Data; today: string; update: Update; saved: number; addDocument: (d: DocDraft) => void;
}) {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [bucketName, setBucket] = useState("");
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<Doc | null>(null);
  const [pinSheet, setPinSheet] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState(false);

  const refresh = () => listDocs().then((d) => setDocs(d.sort((a, b) => b.added.localeCompare(a.added))))
    .catch(() => setError("Your documents could not be loaded. Check your connection and reload."));
  useEffect(() => { refresh(); }, [saved]);
  // Lock again when the app goes to the background.
  useEffect(() => {
    const hide = () => document.hidden && data.pin && setUnlocked(false);
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, [data.pin]);

  if (data.pin && !unlocked) return <LockScreen pin={data.pin} onOpen={() => { setUnlocked(true); setRemoving(false); }} />;

  const bucket = data.buckets.find((b) => b.name === bucketName);
  const query = search.trim().toLowerCase();
  const matches = docs.filter((d) => `${d.name} ${d.category} ${d.buckets.join(" ")}`.toLowerCase().includes(query));
  const shown = matches.filter((d) => (!bucket || d.buckets.includes(bucket.name)) && (category === "All" || d.category === category));
  const attention = docs.filter((d) => d.expires && daysBetween(today, d.expires) <= ATTENTION_DAYS)
    .sort((a, b) => a.expires.localeCompare(b.expires));

  const when = (d: Doc) => {
    const n = daysBetween(today, d.expires);
    const verb = d.renews ? "Renews" : "Expires";
    return n < 0 ? "Expired" : n === 0 ? `${verb} today` : `${verb} in ${n} ${n === 1 ? "day" : "days"}`;
  };
  const reminded = (d: Doc) => data.reminders.some((r) => r.id === `doc-${d.id}`);
  const remind = (d: Doc) => update((x) => {
    // A week before the date, or today if that has passed.
    const week = new Date(fromKey(d.expires).getTime() - 7 * 864e5).toLocaleDateString("en-CA");
    const due = week > today ? week : today;
    return { ...x, reminders: [...x.reminders, { id: `doc-${d.id}`, title: `Renew: ${d.name}`, category: "Task", notes: "",
      unit: "once", every: 1, due, anchorDay: fromKey(due).getDate(), order: Date.now() }] };
  });

  const row = (d: Doc) => (
    <li key={d.id}>
      <button onClick={() => setOpen(d)} className="card flex w-full items-center gap-3 p-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{d.name}</span>
          <span className="text-[13px] text-muted">{d.category} · {d.buckets.join(", ")}</span>
        </span>
        {d.expires && <span className="text-[13px] text-gold">{when(d)}</span>}
      </button>
    </li>
  );

  return (
    <>
      <header className="flex items-start justify-between gap-3 -mt-0.5">
        <div>
          <h1 className="font-score text-[28px] font-bold uppercase leading-8 tracking-wider">Document Vault</h1>
          <p className="text-[13px] text-muted">Everything important, in one place</p>
        </div>
        <button onClick={() => (data.pin ? setUnlocked(false) : setPinSheet(true))}
          aria-label={data.pin ? "Vault is unlocked. Lock it" : "Set a PIN"}
          className="mt-0.5 flex h-[30px] shrink-0 items-center gap-1.5 rounded-full border border-line bg-stand px-3 text-xs font-bold text-gold">
          <Icon name={data.pin ? "unlock" : "lock"} className="size-3.5" />{data.pin ? "Unlocked" : "Set PIN"}
        </button>
      </header>

      <label className="mt-3 flex h-[50px] items-center gap-3 rounded-2xl border border-line bg-stand px-4 text-muted">
        <Icon name="search" className="size-[18px]" />
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search documents"
          placeholder="Search Aadhaar, policy, bill…" className="min-w-0 flex-1 bg-transparent text-base text-chalk outline-none" />
      </label>
      <div className="mt-4 h-[2.5px] bg-chalk" />
      {error && <p role="alert" className="mt-3 rounded-xl border border-ball p-3 text-sm">{error}</p>}

      {!bucket && query ? (
        <>
          <ul className="mt-5 space-y-[11px]">{matches.map(row)}</ul>
          {!matches.length && <p className="mt-5 text-muted">No documents match that search.</p>}
        </>
      ) : !bucket ? (
        <>
          <h2 className="heading mb-2.5 mt-3">Buckets</h2>
          <ul className="grid grid-cols-2 gap-[11px]">
            {data.buckets.map((b) => {
              const files = docs.filter((d) => d.buckets.includes(b.name));
              const ready = b.needs.filter((n) => files.some((f) => fills(f, n))).length;
              const fill = b.needs.length ? ready / b.needs.length : files.length ? 1 : 0;
              return (
                <li key={b.name}>
                  <motion.button whileTap={{ scale: 0.97 }} onClick={() => { setBucket(b.name); setCategory("All"); }} className="card h-[134px] w-full p-[14px] text-left">
                    <span className="grid size-10 place-items-center rounded-[10px] bg-wine text-rose"><Icon name={bucketIcon(b.name)} className="size-5" /></span>
                    <span className="mt-2.5 block truncate text-[15px] font-bold">{b.name}</span>
                    <span className="block text-xs text-muted">{b.needs.length ? `${ready} of ${b.needs.length} ready` : `${files.length} ${files.length === 1 ? "file" : "files"}`}</span>
                    <span className="mt-2.5 block h-[5px] overflow-hidden rounded-full bg-line">
                      <motion.span className={`block h-full rounded-full ${b.needs.length && fill < 1 ? "bg-ball" : "bg-amber"}`} initial={false} animate={{ width: `${fill * 100}%` }} />
                    </span>
                  </motion.button>
                </li>
              );
            })}
            <li>
              <button onClick={() => setCreating(true)} className="flex h-[134px] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#34343f] text-sm font-bold">
                <Icon name="plus" className="size-6 text-gold" />New bucket
              </button>
            </li>
          </ul>
          {attention.length > 0 && (
            <>
              <h2 className="heading mb-3 mt-5">Needs attention</h2>
              <ul className="space-y-[10px]">
                {attention.map((d) => (
                  <li key={d.id} className="card flex items-center gap-3 p-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#3a2e19] text-amber"><Icon name="clock" className="size-[22px]" /></span>
                    <button onClick={() => setOpen(d)} className="min-w-0 flex-1 text-left">
                      <span className="block truncate text-[15px] font-bold">{d.name}</span>
                      <span className="block text-[13px] text-gold">{when(d)}</span>
                    </button>
                    <button className="btn-main !min-h-10 !px-3 disabled:bg-line" disabled={reminded(d)} onClick={() => remind(d)}>
                      {reminded(d) ? "Reminder set" : "Remind me"}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      ) : (
        <>
          <div className="my-4 flex items-center justify-between gap-2">
            <button className="btn-quiet" onClick={() => setBucket("")}>Back</button>
            <h2 className="heading min-w-0 truncate">{bucket.name}</h2>
            <button className="btn-main shrink-0" onClick={() => addDocument({ bucket: bucket.name })}>Add file</button>
          </div>
          {bucket.needs.length > 0 && (
            <ul className="card mb-3 space-y-1.5 p-3 text-sm">
              {bucket.needs.map((n) => {
                const has = docs.some((d) => d.buckets.includes(bucket.name) && fills(d, n));
                return (
                  <li key={n} className={`flex items-center gap-2 ${has ? "" : "text-muted"}`}>
                    <Icon name={has ? "check" : "clock"} className={`size-4 ${has ? "text-amber" : ""}`} />{n}{has ? "" : ", missing"}
                    {!has && <button className="ml-auto font-bold text-gold" onClick={() => addDocument({ bucket: bucket.name, need: n, name: n })}>Add</button>}
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex gap-2 overflow-x-auto pb-3">
            {["All", ...DOC_CATEGORIES].map((c) => (
              <button key={c} onClick={() => setCategory(c)} aria-pressed={category === c} className={chip(category === c)}>{c}</button>
            ))}
          </div>
          <ul className="space-y-[11px]">{shown.map(row)}</ul>
          {!shown.length && <p className="py-4 text-muted">No files to show. Use Add file to store a PDF or photo here.</p>}
          {!docs.some((d) => d.buckets.includes(bucket.name)) && (
            <button className="btn-quiet mt-2" onClick={() => { update((d) => ({ ...d, buckets: d.buckets.filter((b) => b.name !== bucket.name) })); setBucket(""); }}>
              Delete this empty bucket
            </button>
          )}
        </>
      )}

      <p className="mt-6 text-xs text-muted">{cloudOn() ? "Files are private to your account, but not end-to-end encrypted." : "Files stay on this device and are not encrypted."} The PIN only hides this screen. Keep your originals.</p>
      {data.pin && (
        <button className="btn-quiet mt-3" onClick={() => {
          if (!removing) return setRemoving(true);
          update((d) => ({ ...d, pin: "" })); setRemoving(false); setUnlocked(false);
        }}>{removing ? "Tap again to remove the PIN" : "Remove PIN lock"}</button>
      )}

      <AnimatePresence>
        {creating && <NewBucket key="new" buckets={data.buckets} onClose={() => setCreating(false)}
          onCreate={(b) => { update((d) => ({ ...d, buckets: [...d.buckets, b] })); setCreating(false); }} />}
        {pinSheet && <SetPin key="pin" onClose={() => setPinSheet(false)}
          onSet={(pin) => { update((d) => ({ ...d, pin })); setUnlocked(true); setPinSheet(false); }} />}
        {open && <ViewFile key="view" doc={open} onClose={() => setOpen(null)} onDelete={async () => {
          try { await deleteDoc(open.id); setOpen(null); refresh(); } catch { setError("The file could not be deleted. Try again."); setOpen(null); }
        }} />}
      </AnimatePresence>
    </>
  );
}

const pinProps = { type: "password", inputMode: "numeric", pattern: "[0-9]{4}", maxLength: 4, required: true, title: "4 digits", autoComplete: "off" } as const;

function LockScreen({ pin, onOpen }: { pin: string; onOpen: () => void }) {
  const [value, setValue] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const wrong = value.length === 4 && value !== pin;
  return (
    <div className="pt-1 text-center">
      <div className="mb-20 flex justify-end">
        <button onClick={() => input.current?.focus()} aria-label="Vault is locked. Enter PIN to unlock"
          className="flex h-[30px] items-center gap-1.5 rounded-full border border-ball bg-wine px-3 text-xs font-bold text-gold">
          <Icon name="lock" className="size-3.5" />Locked
        </button>
      </div>
      <Icon name="lock" className="mx-auto size-10 text-gold" />
      <h1 className="heading my-3">Vault locked</h1>
      <p className="mb-3 text-sm text-muted">Enter your PIN to unlock</p>
      <input ref={input} {...pinProps} autoFocus aria-label="Enter your PIN" value={value} className="field !w-40 text-center tracking-[0.5em]"
        onChange={(e) => { setValue(e.target.value); if (e.target.value === pin) onOpen(); }} />
      <p role="alert" className="mt-2 h-5 text-sm text-gold">{wrong ? "Wrong PIN. Try again." : ""}</p>
    </div>
  );
}

function SetPin({ onClose, onSet }: { onClose: () => void; onSet: (pin: string) => void }) {
  const [pin, setPin] = useState("");
  return (
    <Sheet title="Set a vault PIN" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); onSet(pin); }}>
        <label className="block">4 digits. Write it down, there is no reset.
          <input {...pinProps} autoFocus className="field mt-1" value={pin} onChange={(e) => setPin(e.target.value)} />
        </label>
        <button className="btn-main w-full">Lock the vault with this PIN</button>
      </form>
    </Sheet>
  );
}

function NewBucket({ buckets, onClose, onCreate }: { buckets: Bucket[]; onClose: () => void; onCreate: (b: Bucket) => void }) {
  const [name, setName] = useState("");
  const [needs, setNeeds] = useState("");
  const [error, setError] = useState("");
  return (
    <Sheet title="New bucket" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => {
        e.preventDefault();
        const clean = name.trim();
        if (!clean) return setError("Type a bucket name first.");
        if (buckets.some((b) => b.name.toLowerCase() === clean.toLowerCase())) return setError(`A bucket called ${clean} already exists.`);
        onCreate({ name: clean, needs: [...new Set(needs.split(",").map((n) => n.trim()).filter(Boolean))] });
      }}>
        <label className="block">Name
          <input className="field mt-1" autoFocus maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="block">Documents it should hold (optional, separated by commas)
          <input className="field mt-1" value={needs} onChange={(e) => setNeeds(e.target.value)} />
        </label>
        {error && <p role="alert" className="text-sm text-gold">{error}</p>}
        <button className="btn-main w-full">Create bucket</button>
      </form>
    </Sheet>
  );
}

function ViewFile({ doc, onClose, onDelete }: { doc: Doc; onClose: () => void; onDelete: () => void }) {
  const [file, setFile] = useState<Blob | null>(null);
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    let u = "";
    let closed = false;
    fileOf(doc).then((f) => {
      if (closed) return;
      u = URL.createObjectURL(f);
      setFile(f); setUrl(u);
    }).catch(() => !closed && setFailed(true));
    return () => { closed = true; URL.revokeObjectURL(u); };
  }, [doc]);
  return (
    <Sheet title={doc.name} onClose={onClose}>
      {file ? <DocumentPreview file={file} name={doc.name} />
        : <p role="status" className="mb-3 text-sm text-muted">{failed ? "The file could not be fetched. Check your connection and open it again." : "Loading file"}</p>}
      <p className="mb-3 break-all text-sm text-muted">{doc.fileName}, {((doc.size ?? 0) / 1024).toFixed(0)} KB</p>
      <div className="flex gap-2">
        {isApp()
          ? <button className="btn-main flex-1" disabled={!file} onClick={() => shareFile(file!, doc.fileName).catch(() => setFailed(true))}>Save or share</button>
          : <a className="btn-main flex-1" href={url || undefined} download={doc.fileName}>Download</a>}
        <button className="btn-quiet" onClick={() => (confirm ? onDelete() : setConfirm(true))}>{confirm ? "Tap again to delete" : "Delete"}</button>
      </div>
    </Sheet>
  );
}
