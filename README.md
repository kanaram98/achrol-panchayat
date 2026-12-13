# ई-पंचायत अचरोल · e-Panchayat Achrol

An installable web app (PWA) for **Gram Panchayat Achrol** (Jaipur, Rajasthan).
Villagers can use it to:
- find government schemes
- read panchayat notices
- reach panchayat members and emergency numbers
- file a complaint while the panchayat's complaint box is open

Panchayat staff get a role-based panel that the Pradhan controls.

> **Status: in development.** The villager side of the app runs locally on the Firebase emulator (milestones 1–2). Everything uses **dummy data**. Real details will be added in Firebase after the panchayat confirms them.

![Mobile screens](design/screenshots/overview-mobile.png)

## What the app offers

**For villagers**
- Notice board and Gram Sabha dates, with audio versions and WhatsApp sharing
- Government schemes in plain Hindi: who is eligible, which documents to bring, how to apply
- File a complaint (name, mobile, ward, photo) while the **complaint box** is open, optionally **anonymous**. The mobile number is verified by a WhatsApp OTP. One complaint per mobile number each time the box opens; the villager gets a complaint number (e.g. `ACH-2026-0061`), with no tracking in the app
- Panchayat team directory with photos (tap a card for full details: number, address, meeting hours) and emergency/helpline numbers with tap-to-call
- Development works and budget (transparency)
- Polls and a suggestion box
- Hindi/English toggle; works offline; install from the browser, no Play Store needed

**For the Pradhan and panchayat team** (role-based, mobile + WhatsApp OTP login)
- **Pradhan:** full control. The only role that can delete, add or remove members, and grant permissions to one or more people
- **Complaint box:** the Pradhan or an authorised person opens and closes it, e.g. weekly or every two weeks
- **Complaint management:** the Pradhan assigns complaints to ward members; ward members see all complaints and update the ones assigned to them
- **Permitted staff:** post notices (push notification + voice recording), edit content, or open the box, depending on what the Pradhan allows
- **My profile:** every member keeps their own Team page card up to date: photo, address, and whether their number and address are public
- Dashboard (complaints by ward and type, resolution time) and an activity log of every change

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | React + Vite + TypeScript, Tailwind CSS, React Router, i18next (Hindi/English) |
| PWA | vite-plugin-pwa (Workbox): offline caching, install prompt |
| Backend | Firebase: Hosting, Firestore, Authentication, Storage, Cloud Messaging, Cloud Functions, App Check |
| Maps | Leaflet + OpenStreetMap |
| OTP | WhatsApp Cloud API (authentication template) |

## Roadmap

| # | Milestone | Status |
|---|---|---|
| 0 | **Design prototype:** 42 screens, mobile and desktop: the villager app and the full staff panel | ✅ Done |
| 1 | **Setup:** React + Vite + TypeScript, Tailwind with the prototype's colours, PWA, Hindi/English, local Firebase emulator, dummy data in the real database shape | ✅ Done |
| 2 | **Villager pages:** home, notices, schemes, complaint box status, contacts, team (with details popup), works & budget, gallery, about, polls, office services | ✅ Done |
| 3 | **Complaint box:** WhatsApp OTP, named and anonymous complaints, one per number, complaint number | Next |
| 4 | **Staff panel:** login, Pradhan dashboard, assigning complaints, ward member view, box control, members & permissions, posting notices, content editing, polls, Gram Sabha report, activity log, my profile (photo, address), Pradhan handover | |
| 5 | **Security & alerts:** security rules with tests, push notifications | |
| 6 | **Online demo:** deploy to a Firebase dev project | |

Then go-live: load real panchayat data and train staff.

## Run it locally

Needs **Node 22+** and **Java 21+** (for the Firebase emulator). No Firebase account is needed: everything runs on your computer against the `demo-achrol-panchayat` emulator project.

```bash
npm run setup        # install root, app/ and functions/ packages
npm run emulators    # terminal 1: Firestore, Functions, Auth, Storage (UI at http://127.0.0.1:4000)
npm run seed         # terminal 2: load the dummy data (run again any time to reset it)
npm run dev          # terminal 2: the app at http://localhost:5180
```

- To try a phone on the same Wi-Fi, open the "Network" address `npm run dev` prints (the emulators also listen on the network).
- `npm --prefix functions run seed -- --box=closed` seeds the complaint box as closed.
- `npm run typecheck` and `npm run build` check and build everything.
- If the emulator log says Functions "failed to load … Timeout after 10000" on first start, run `npm --prefix functions run build` once while it is running; the emulator reloads them.
- `node design/tools/app-shots.mjs <folder>` (from `design/`, with the app running) saves mobile and desktop screenshots of every page.

## Repository

```
app/         the PWA (React + Vite + TypeScript): pages, components, Hindi/English text in src/locales
functions/   Cloud Functions (TypeScript) and scripts/seed.ts, the dummy data
firestore.rules, storage.rules, firestore.indexes.json, firebase.json   Firebase config
design/      clickable HTML prototype + rendered screenshots → see design/README.md
docs/        technical docs: architecture, roles, database, rules, API, OTP, cost, operations → see docs/README.md
```
