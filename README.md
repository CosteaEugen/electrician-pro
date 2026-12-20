# ELECTRICIAN PRO

PWA (React + TypeScript + Tailwind + Vite) for electricians in Belgium. Interface: Romanian / French, dark / light.

## Status (stages)
| Stage | Content | State |
|---|---|---|
| 1 | Setup, UI, navigation, dashboard, responsive layout, PWA | done |
| 2 | Time tracking, automatic calculations, calendar, history, CSV | done |
| 3 | Materials, tools, tomorrow preparation | not started |
| 4 | Notifications, offline sync (Supabase) | not started |
| 5 | Technical calculator + manufacturer documentation | not started |
| 6 | PDF / Excel reports, final testing | not started |

Navigation entries for stages 3–6 open a screen stating the module is not built yet.
Data lives in IndexedDB on the device (works offline). `supabase/schema.sql` already contains the full schema + RLS for later stages; it is not connected yet.

## Setup
```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit + flow tests
npm run build && npm run preview   # production build with service worker (PWA)
```
Requires Node 20+. `.env.example` lists the Supabase variables (needed from Stage 4).

## Time-tracking rules
- Buttons: START GREEN, PLECARE GREEN, START CHANTIER, FINISH CHANTIER, FINISH ZI. Only valid next steps are enabled.
- Total = (end − start) − break. Depot, travel, chantier and return are consecutive slices of the same span, so nothing is counted twice; the break is subtracted once.
- Several chantiers per day = several entries. Every field is editable; past days can be added with "+ retroactive".
- An entry must start and end on the same calendar day (night shifts not supported yet).

## Android APK
The app is wrapped with Capacitor (`android/` folder, appId `be.electricianpro.app`).
**Without installing anything (recommended):** push the project to a GitHub repository -> tab *Actions* -> *Build Android APK* -> *Run workflow* -> download artifact `electrician-pro-apk` -> unzip -> copy `app-debug.apk` to the phone and open it (allow "install unknown apps").
**Locally** (needs Android Studio or SDK + JDK 21): `npm run build && npx cap sync android && cd android && ./gradlew assembleDebug` -> `android/app/build/outputs/apk/debug/app-debug.apk`.
This is a debug-signed APK, fine for your own phone. A Play Store release would need a release keystore.

## Install as an app
Open the deployed URL (HTTPS required) → Android/Chrome: "Install app"; iOS/Safari: Share → "Add to Home Screen"; Windows/Chrome/Edge: install icon in the address bar. Deploy `dist/` on any static host (Netlify, Vercel, Cloudflare Pages, Supabase hosting).

## Structure
```
src/lib/time.ts      calculations, validation, week helpers
src/lib/db.ts        IndexedDB (Dexie), start/finish actions, recent chantiers
src/lib/i18n.tsx     RO/FR dictionary, language + theme
src/pages/           Dashboard, Time, History, Settings, Soon (placeholder)
src/components/      ActionPanel, EntryModal, EntryCard
supabase/schema.sql  database schema + Row Level Security
```
