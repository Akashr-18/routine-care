"use client";
import { useState } from "react";
import { DOC_CATEGORIES, putDoc, type Bucket } from "@/lib/store";
import { prepare } from "@/lib/image";
import { uid } from "./App";
import Icon from "./Icon";
import Sheet from "./Sheet";

const MAX_MB = 10;
export type DocDraft = { name?: string; bucket?: string; need?: string };

const chip = (on: boolean) => `h-[45px] rounded-full border px-[17px] text-[13px] font-bold ${on ? "border-ball bg-ball text-white" : "border-line bg-stand text-muted"}`;

export default function DocumentForm({ buckets, today, draft, onClose, onSaved }: {
  buckets: Bucket[]; today: string; draft: DocDraft; onClose: () => void; onSaved: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState("");
  const [name, setName] = useState(draft.name ?? "");
  const [category, setCategory] = useState(DOC_CATEGORIES[0]);
  const [linked, setLinked] = useState<string[]>(draft.bucket ? [draft.bucket] : []);
  const [expires, setExpires] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const choose = async (from: string, input: HTMLInputElement) => {
    const picked = input.files?.[0];
    input.value = "";
    if (!picked) return;
    setBusy(true); setError("");
    try {
      if (!/^(application\/pdf|image\/(jpeg|png|webp))$/.test(picked.type)) throw new Error();
      const ready = await prepare(picked, from === "Scan");
      if (ready.size > MAX_MB * 1024 * 1024) throw new Error();
      setFile(ready); setSource(from);
    } catch { setError(`Choose a PDF, JPG, PNG or WebP under ${MAX_MB} MB.`); }
    setBusy(false);
  };

  const sources = [
    { label: "Scan", icon: "scan", accept: "image/*", capture: true },
    { label: "Upload", icon: "upload", accept: "application/pdf,image/jpeg,image/png,image/webp", capture: false },
    { label: "Camera", icon: "camera", accept: "image/*", capture: true },
  ] as const;

  return (
    <Sheet title="Add document" onClose={onClose}>
      <form onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        if (!file) return setError("Add the document first with Scan, Upload or Camera.");
        if (!linked.length) return setError("Pick at least one bucket.");
        setBusy(true);
        try {
          await putDoc({ id: uid(), name: name.trim() || file.name, category, buckets: linked, expires, need: draft.need,
            added: `${today} ${Date.now()}`, fileName: file.name, file });
          onSaved();
        } catch { setError("The file could not be saved. Check your connection and free space, then try again."); setBusy(false); }
      }}>
        <p className="mb-2.5 text-[13px] text-muted">Source</p>
        <div className="grid grid-cols-3 gap-2.5">
          {sources.map((s) => (
            <label key={s.label} className={`flex h-[65px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border bg-stand text-[13px] font-bold focus-within:border-gold ${source === s.label ? "border-ball text-chalk" : "border-line text-muted"}`}>
              <Icon name={s.icon} className="size-5" />{s.label}
              <input type="file" className="sr-only" accept={s.accept} capture={s.capture ? "environment" : undefined} onChange={(e) => choose(s.label, e.target)} />
            </label>
          ))}
        </div>
        {(file || busy) && <p className="mt-2 break-all text-xs text-gold">{busy ? "Preparing file" : `Ready: ${file!.name}, ${Math.ceil(file!.size / 1024)} KB`}</p>}

        <label className="mt-6 block text-[13px] text-muted">Name
          <input className="field mt-2.5 !h-[49px] !bg-night !px-3.5" maxLength={80} placeholder="Aadhaar card" value={name} onChange={(e) => setName(e.target.value)} />
        </label>

        <p className="mb-2.5 mt-6 text-[13px] text-muted">Category</p>
        <div className="flex flex-wrap gap-2">
          {DOC_CATEGORIES.map((c) => <button type="button" key={c} aria-pressed={category === c} onClick={() => setCategory(c)} className={chip(category === c)}>{c}</button>)}
        </div>

        <p className="mb-2.5 mt-6 text-[13px] text-muted">Link to buckets</p>
        <div className="flex flex-wrap gap-2">
          {buckets.map((b) => {
            const on = linked.includes(b.name);
            return <button type="button" key={b.name} aria-pressed={on} className={chip(on)}
              onClick={() => setLinked(on ? linked.filter((x) => x !== b.name) : [...linked, b.name])}>{b.name}</button>;
          })}
        </div>
        <p className="mt-3 text-xs text-muted">Store once, use in many</p>

        <label className="mt-6 block text-[13px] text-muted">Expiry date (optional)
          <input type="date" className="field mt-2.5 !h-[49px] !px-3.5" value={expires} onChange={(e) => setExpires(e.target.value)} />
        </label>
        {error && <p role="alert" className="mt-3 text-sm text-gold">{error}</p>}
        <button className="btn-main mt-4 !h-[49px] w-full" disabled={busy}>Save to vault</button>
      </form>
    </Sheet>
  );
}
