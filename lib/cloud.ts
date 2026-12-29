// Supabase: Google sign-in, one data row per user, private files. Access rules are in supabase/schema.sql.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const supabase = url && key ? createClient(url, key, { auth: { flowType: "pkce" } }) : null;

const BUCKET = "rc-vault";
let userId = "";
let version = 0; // of the data row we last read; 0 means there is none yet
export const setUser = (id: string) => { userId = id; version = 0; };

export class Conflict extends Error {}
const check = <T extends { error: unknown }>(r: T) => { if (r.error) throw r.error; return r; };

export async function readData(): Promise<unknown | null> {
  const { data } = check(await supabase!.from("rc_data").select("data, version").eq("user_id", userId).maybeSingle());
  version = data?.version ?? 0;
  return data?.data ?? null;
}

/** Fails with Conflict if another device saved since we last read, so nothing is silently overwritten. */
export async function writeData(value: unknown) {
  if (!version) {
    const { error } = await supabase!.from("rc_data").insert({ user_id: userId, data: value });
    if (error) throw error.code === "23505" ? new Conflict() : error;
    version = 1;
    return;
  }
  const { data } = check(await supabase!.from("rc_data").update({ data: value, version: version + 1 })
    .eq("user_id", userId).eq("version", version).select("version"));
  if (!data?.length) throw new Conflict();
  version += 1;
}

const path = (id: string) => `${userId}/${id}`;

export async function readDocs<T>(): Promise<T[]> {
  const { data } = check(await supabase!.from("rc_docs").select("meta").eq("user_id", userId));
  return data!.map((r) => r.meta as T);
}

export async function writeDoc(id: string, meta: unknown, file: Blob) {
  check(await supabase!.storage.from(BUCKET).upload(path(id), file, { contentType: file.type, upsert: true }));
  const { error } = await supabase!.from("rc_docs").upsert({ user_id: userId, id, meta });
  if (error) { await supabase!.storage.from(BUCKET).remove([path(id)]); throw error; }
}

export async function readFile(id: string): Promise<Blob> {
  return check(await supabase!.storage.from(BUCKET).download(path(id))).data!;
}

export async function removeDoc(id: string) {
  // File first: if it fails, the entry stays and can be deleted again.
  check(await supabase!.storage.from(BUCKET).remove([path(id)]));
  check(await supabase!.from("rc_docs").delete().eq("user_id", userId).eq("id", id));
}
