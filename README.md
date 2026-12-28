# Routine Care (Night Match)

Personal care reminders and a document vault. Next.js, React, TypeScript, Tailwind CSS, Framer Motion.
No login, server or database: everything is saved in the browser you use.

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

## Limits of this version
- No notifications: you open the app to see what is due.
- Data does not sync between devices, and clearing browser data erases it.
- Vault files are not encrypted. The optional PIN only hides the screen: the pill on Docs locks it, the PIN unlocks it, and "Remove PIN lock" turns it off.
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
| `lib/store.ts` | Saving on the device |
