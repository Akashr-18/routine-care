// Signed in: everything is in Supabase under your account. Otherwise (and in ?demo) it stays in this browser.
import * as cloud from "./cloud.ts";
import type { Done, Reminder } from "./schedule";

export type Bucket = { name: string; needs: string[] }; // needs: documents you expect to keep in it
export type Data = { reminders: Reminder[]; history: Done[]; buckets: Bucket[]; pin: string; photo: string };
export type Doc = {
  id: string; name: string; buckets: string[]; category: string;
  expires: string; added: string; fileName: string;
  file?: Blob; // kept with the entry on this device; fetched on demand when signed in
  size?: number; type?: string;
  need?: string; renews?: boolean;
  bucket?: string; // first version: a single bucket
};

export const DOC_CATEGORIES = ["Identity", "Insurance", "Bills", "Vehicle", "Medical", "Other"];
export const EMPTY: Data = {
  reminders: [], history: [], pin: "", photo: "",
  buckets: [
    { name: "Health insurance", needs: ["Policy document", "Health card", "Premium receipt", "Claim form", "ID proof"] },
    { name: "Car insurance", needs: ["Policy document", "RC book", "Driving licence", "PUC certificate"] },
    { name: "Bills and utilities", needs: [] },
    { name: "Identity", needs: [] },
  ],
};

// "?demo" shows the mockup's sample data, stored apart from your own.
export const isDemo = () => new URLSearchParams(location.search).has("demo");
export const cloudOn = () => !!cloud.supabase && !isDemo();
const name = () => (isDemo() ? "routine-care-demo" : "routine-care");

// Fills gaps in data saved by earlier versions: plain bucket names, ticks without a kind.
function upgrade(saved: Partial<Data>): Data {
  const d = { ...EMPTY, ...saved };
  d.buckets = d.buckets.map((b: Bucket | string) => (typeof b === "string" ? { name: b, needs: [] } : b));
  d.history = d.history.map((h: Done) => ({ ...h, kind: h.kind ?? "done" }));
  return d;
}
function readLocal(): Data | null {
  const raw = localStorage.getItem(`${name()}-v1`);
  return raw ? upgrade(JSON.parse(raw)) : null;
}
export async function loadData(): Promise<Data> {
  if (!cloudOn()) return readLocal() ?? EMPTY;
  return upgrade(((await cloud.readData()) ?? {}) as Partial<Data>);
}
export async function saveData(d: Data) {
  if (cloudOn()) await cloud.writeData(d);
  else localStorage.setItem(`${name()}-v1`, JSON.stringify(d));
}

function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(name(), 1);
    open.onupgradeneeded = () => open.result.createObjectStore("docs", { keyPath: "id" });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("docs", mode);
      const req = work(tx.objectStore("docs"));
      tx.oncomplete = () => { db.close(); resolve(req.result as T); };
      tx.onabort = tx.onerror = () => { db.close(); reject(tx.error); };
    };
  });
}
// Documents saved by the first version had one bucket and different category names.
const RENAMED: Record<string, string> = { Policy: "Insurance", Bill: "Bills", "ID document": "Identity", Warranty: "Other" };
const tidy = (d: Doc): Doc => ({ ...d, buckets: d.buckets ?? [d.bucket!], category: RENAMED[d.category] ?? d.category,
  size: d.size ?? d.file?.size, type: d.type ?? d.file?.type });
const localDocs = async () => (await run<Doc[]>("readonly", (s) => s.getAll())).map(tidy);

export const listDocs = async () => (cloudOn() ? (await cloud.readDocs<Doc>()).map(tidy) : localDocs());
export async function putDoc(d: Doc) {
  const { file, ...meta } = tidy(d);
  if (cloudOn()) await cloud.writeDoc(d.id, meta, file!);
  else await run<void>("readwrite", (s) => s.put({ ...meta, file }));
}
export const fileOf = async (d: Doc) => d.file ?? cloud.readFile(d.id);
export const deleteDoc = (id: string) => (cloudOn() ? cloud.removeDoc(id) : run<void>("readwrite", (s) => s.delete(id)));

/** First sign-in: offer to move what was saved on this device into the empty account. */
export async function moveLocalData(email: string) {
  if (!cloudOn() || (await cloud.readData())) return;
  const local = readLocal();
  const docs = await localDocs().catch(() => []);
  if (!docs.length && !local?.reminders.length && !local?.history.length) return;
  if (!confirm(`Move the reminders and documents saved on this device into ${email}? Only do this if they are yours.`)) return;
  for (const d of docs) await putDoc(d);
  await cloud.writeData(local ?? EMPTY);
  // Cleared only after everything is uploaded, so the next person to sign in here can't get a copy.
  localStorage.removeItem(`${name()}-v1`);
  await run<void>("readwrite", (s) => s.clear());
}
