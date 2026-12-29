"use client";
import { useEffect, useState } from "react";
import { setUser, supabase } from "@/lib/cloud";
import { cloudOn } from "@/lib/store";
import App, { type Account } from "./App";

/** Shows the sign-in screen until there is a Google session. */
export default function AuthGate() {
  const [state, setState] = useState<{ id: string; account: Account } | "out" | "local" | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!cloudOn()) return setState("local");
    // Google or Supabase report a failed sign-in in the address.
    const params = new URLSearchParams(location.hash.slice(1) || location.search);
    setError(params.get("error_description") ?? "");
    const { data } = supabase!.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      if (!user) return setState("out");
      setState((old) => {
        if (typeof old === "object" && old?.id === user.id) return old;
        setUser(user.id);
        const email = user.email ?? "your account";
        return { id: user.id, account: { email, name: user.user_metadata.full_name ?? email } };
      });
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (state === null) return <p className="p-8 text-muted">Loading</p>;
  if (state === "local") return <App />;
  // The key gives every account a fresh app, so nothing carries over between users.
  if (state !== "out") return <App key={state.id} account={state.account} />;

  return (
    <main className="mx-auto flex min-h-dvh max-w-[430px] flex-col items-center justify-center px-6 text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-ball font-score text-4xl font-bold">R</span>
      <h1 className="mt-4 font-score text-4xl font-bold uppercase tracking-wider">Routine Care</h1>
      <p className="mt-2 text-sm text-muted">Your reminders, notes and documents, private to your account.</p>
      <button className="btn mt-8 w-full bg-white text-[#1f1f1f]" onClick={async () => {
        setError("");
        const { error } = await supabase!.auth.signInWithOAuth({ provider: "google",
          options: { redirectTo: location.origin, queryParams: { prompt: "select_account" } } });
        if (error) setError(error.message);
      }}>Continue with Google</button>
      <p className="mt-3 text-xs text-muted">New here? The same button creates your account.</p>
      {error && <p role="alert" className="mt-4 text-sm text-gold">Sign-in failed: {error}</p>}
    </main>
  );
}
