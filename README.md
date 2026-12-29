# Routine Care (Night Match)

Personal care reminders and a document vault. Next.js, React, TypeScript, Tailwind CSS, Framer Motion.
Google sign-in and per-user storage with Supabase. Until that is set up (below), the app saves in the browser only.

## Run it
1. Install Node.js 22.18 or newer.
2. Unzip into a new, empty folder and open a terminal in it.
3. `npm install`, then `npm run dev`, then open http://localhost:3000.

Add `?demo` to the address to see the mockup with sample data (dated 23 Dec 2026), kept apart from yours.
Tap "Celebration photo" (or the gear on History) to use a photo from your device. It shows on Today and behind the History chart.
"Scan" takes a photo and makes it high-contrast greyscale; it does not crop or straighten.

`npm test` checks the repeat-date and week rules.

## Put it online and on your phone
1. GitHub Desktop: File > Add local repository > choose the folder > create a repository > publish it as private.
2. Netlify: Add new project > Import from GitHub > pick it. Settings come from `netlify.toml`.
3. Open the Netlify link on your phone, then use "Add to Home screen" from the browser menu.

## Turn on Google sign-in
1. **Supabase:** open a project (your notes-app one works; tables here start with `rc_`). SQL Editor > paste `supabase/schema.sql` > Run.
2. **Supabase:** Authentication > Sign In / Providers > Google. Copy the callback URL shown there.
3. **Google Cloud Console:** create a project > Google Auth Platform > fill in the consent screen (External) > Clients > Create client > Web application.
   - Authorized JavaScript origins: your Netlify address and `http://localhost:3000`
   - Authorized redirect URIs: the Supabase callback URL from step 2
4. **Supabase:** paste the Client ID and Client Secret into the Google provider and enable it.
5. **Supabase:** Authentication > URL Configuration. Add your Netlify address and `http://localhost:3000` to Redirect URLs. Set Site URL to the Netlify address (in a shared project, leave it).
6. **Netlify:** add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (see `env.example`), then trigger a new deploy.
7. While the Google app is in "Testing", only the test users you list can sign in. Publish it to let anyone sign up.

Signed in, the app needs a connection. On first sign-in it offers to move data saved on that device into your account.

## Android app (APK)
GitHub builds it on every push to `main`. Download `routine-care.apk` from the repo's **Releases** page, open it on the phone and allow the install.

For Google sign-in in the app:
1. GitHub repo > Settings > Secrets and variables > Actions > Variables: add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
2. Supabase > Authentication > URL Configuration > Redirect URLs: add `com.akashr18.routinecare://login`.
3. Actions > Build APK > Run workflow.

This is a test (debug) build. Each build is signed with a new key, so uninstall the old one before installing a new one. Uninstalling erases anything saved on the phone only.

## Limits of this version
- No notifications: you open the app to see what is due.
- Without sign-in, data does not sync between devices, and clearing browser data erases it.
- Vault files are not end-to-end encrypted: whoever owns the Supabase project can open them. The optional PIN only hides the screen: the pill on Docs locks it, the PIN unlocks it, and "Remove PIN lock" turns it off.
- Existing Base44 reminders are not imported; add them again (the quick picks under + help).
- It needs a connection to load.

## Where things are
| File | What it does |
|---|---|
| `components/App.tsx` | Tabs and saving |
| `components/Today.tsx` | Scoreboard and today's list |
| `components/Lists.tsx` | All reminders |
| `components/History.tsx`, `lib/history.ts` | History chart and day, week, month lists |
| `components/DocumentForm.tsx` | Add document screen |
| `components/DocumentPreview.tsx` | Photo and PDF preview |
| `components/Vault.tsx` | Buckets, categories, files |
| `lib/schedule.ts` | Repeat rules and templates |
| `lib/store.ts` | Saving, on the device or in the account |
| `lib/cloud.ts`, `supabase/schema.sql` | Supabase calls and access rules |
| `components/AuthGate.tsx` | Google sign-in screen |
