// Everything stays in this browser: reminders in localStorage, documents in IndexedDB.
import type { Done, Reminder } from "./schedule";

export type Bucket = { name: string; needs: string[] }; // needs: documents you expect to keep in it
export type Data = { reminders: Reminder[]; history: Done[]; buckets: Bucket[]; pin: string; photo: string };
export type Doc = {
  id: string; name: string; buckets: string[]; category: string;
  expires: string; added: string; fileName: string; file: Blob;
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
const name = () => (isDemo() ? "routine-care-demo" : "routine-care");

export function loadData(): Data {
  const raw = localStorage.getItem(`${name()}-v1`);
  if (!raw) return EMPTY;
  const d = { ...EMPTY, ...JSON.parse(raw) };
  // Data saved by the first version: plain bucket names, ticks without a kind.
  d.buckets = d.buckets.map((b: Bucket | string) => (typeof b === "string" ? { name: b, needs: [] } : b));
  d.history = d.history.map((h: Done) => ({ ...h, kind: h.kind ?? "done" }));
  return d;
}
export const saveData = (d: Data) => localStorage.setItem(`${name()}-v1`, JSON.stringify(d));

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
export const listDocs = async () => (await run<Doc[]>("readonly", (s) => s.getAll()))
  .map((d) => ({ ...d, buckets: d.buckets ?? [d.bucket!], category: RENAMED[d.category] ?? d.category }));
export const putDoc = (d: Doc) => run<void>("readwrite", (s) => s.put(d));
export const deleteDoc = (id: string) => run<void>("readwrite", (s) => s.delete(id));
