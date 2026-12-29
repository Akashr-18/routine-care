// Things the Android app (Capacitor) has to do differently from a browser.
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { supabase } from "./cloud.ts";

export const isApp = () => Capacitor.isNativePlatform();
// Also listed in AndroidManifest.xml and in Supabase > Authentication > URL Configuration.
const APP_REDIRECT = "com.akashr18.routinecare://login";

/** Google blocks sign-in inside app web views, so the app opens the phone's browser and comes back by link. */
export async function signInWithGoogle(): Promise<string> {
  const { data, error } = await supabase!.auth.signInWithOAuth({ provider: "google", options: {
    redirectTo: isApp() ? APP_REDIRECT : location.origin,
    skipBrowserRedirect: isApp(),
    queryParams: { prompt: "select_account" },
  } });
  if (error) return error.message;
  if (isApp()) await Browser.open({ url: data.url });
  return "";
}

let handled = "";
async function finish(link: string | undefined, fail: (message: string) => void) {
  if (!link?.startsWith(APP_REDIRECT) || link === handled) return;
  handled = link;
  const url = new URL(link);
  const code = url.searchParams.get("code");
  const problem = url.searchParams.get("error_description");
  await Browser.close().catch(() => {});
  if (!code) return fail(problem ?? "Google did not return a sign-in code.");
  const { error } = await supabase!.auth.exchangeCodeForSession(code);
  if (error) fail(error.message);
}

export function listenForSignIn(fail: (message: string) => void) {
  if (!isApp()) return () => {};
  const listener = App.addListener("appUrlOpen", ({ url }) => void finish(url, fail));
  // Android may have closed the app while the browser was open.
  void App.getLaunchUrl().then((l) => finish(l?.url, fail));
  return () => void listener.then((l) => l.remove());
}

/** Web views ignore download links, so the app hands the file to Android's share sheet (save, open, send). */
export async function shareFile(file: Blob, fileName: string) {
  const base64 = await new Promise<string>((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done((reader.result as string).split(",")[1]);
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(file);
  });
  const { uri } = await Filesystem.writeFile({ path: fileName.replace(/[^\w.-]+/g, "_"), data: base64, directory: Directory.Cache });
  await Share.share({ files: [uri] }).catch((e: Error) => { if (!/cancel/i.test(e.message)) throw e; });
}
