# 1 · Architecture

## Overview

There is no server of our own. The app is a static PWA served by Firebase Hosting; all data and logic live in Firebase services, plus one external service (WhatsApp Cloud API) for OTP messages.

```mermaid
flowchart LR
  subgraph Phones["Villager & staff phones / office computer"]
    PWA["PWA (React)<br/>service worker + offline cache"]
  end

  subgraph Firebase["Firebase project · asia-south1 (Mumbai)"]
    Hosting["Hosting<br/>app files"]
    Firestore[("Firestore<br/>data")]
    Storage[("Cloud Storage<br/>photos, audio")]
    Auth["Authentication<br/>staff sessions"]
    Functions["Cloud Functions<br/>OTP, complaints, box, members"]
    FCM["Cloud Messaging<br/>push notifications"]
    AppCheck["App Check<br/>bot protection"]
    Secrets["Secret Manager"]
  end

  WA["Meta WhatsApp<br/>Cloud API"]

  PWA -- load app --> Hosting
  PWA -- read public data,<br/>staff reads & content edits --> Firestore
  PWA -- callables --> Functions
  PWA -- upload/download media --> Storage
  Functions --> Firestore
  Functions --> Storage
  Functions -- custom token --> Auth
  Functions -- send push --> FCM
  FCM -- notification --> PWA
  Functions -- OTP template --> WA
  WA -- WhatsApp message --> Phones
  Functions -. reads .-> Secrets
  AppCheck -. guards .-> Functions
```

### Two ways the app talks to the backend

| Path | Used for | Why |
|---|---|---|
| **Direct Firestore/Storage SDK** (guarded by security rules) | Reading public content; staff reading complaints; permitted staff editing notices, schemes, contacts, team, works, gallery, polls | Simple CRUD, real-time listeners, offline cache |
| **Callable Cloud Functions** | Everything with workflow or secrets: OTP, filing complaints, box open/close, assigning and updating complaints, members and permissions, poll votes | Needs secrets, transactions, rate limits or an audit trail the client must not be able to skip |

Rule of thumb: **complaints, members, the box and OTP are never written by the client directly**; rules deny those writes and functions do them with the Admin SDK.

## Tech stack

| Layer | Choice | Notes |
|---|---|---|
| UI | React 19 + Vite, React Router | Plain JavaScript or TypeScript (recommend TypeScript for `functions/`) |
| Styling | Tailwind CSS | Design tokens from `design/prototype/css/style.css` (green `#12613f`, marigold `#e9a23b`, terracotta `#b5482a`, sand `#faf7f2`) |
| Font | Noto Sans Devanagari, self-hosted | Renders Hindi offline |
| PWA | vite-plugin-pwa (Workbox) | Precache app shell; runtime cache for public Firestore data and images; FCM handled in the same service worker |
| i18n | i18next | Hindi default, English toggle; content docs carry `{hi, en}` fields |
| Maps | Leaflet + OpenStreetMap | No API key |
| Images | browser-image-compression (client) + `sharp` (server) | Client shrinks to ≤ 1 MB; server re-encodes, strips EXIF/GPS |
| Backend | Firebase: Hosting, Firestore, Auth, Storage, Cloud Messaging, Cloud Functions (2nd gen, Node 22), App Check (reCAPTCHA Enterprise), Secret Manager | Blaze plan (pay as you go) |
| OTP channel | Meta **WhatsApp Cloud API**, *authentication* template | ~₹0.14 per OTP incl. GST, see [running cost](07-running-cost.md) |
| Tests | Vitest, `@firebase/rules-unit-testing`, Firebase Emulator Suite | Rules tests are mandatory, see [security rules](04-security-rules.md) |

## Environments

| | Dev | Production |
|---|---|---|
| Firebase project | `achrol-panchayat-dev` | `achrol-panchayat` |
| Owner | Developer's Google account | **Panchayat-owned Google account**; developer added as Owner |
| Data | Dummy seed data | Real data |
| WhatsApp | Test number from Meta (free test messages) or emulator stub that logs the OTP | Panchayat's business number |
| URL | `achrol-panchayat-dev.web.app` | `achrol-panchayat.web.app`, later a custom domain (**To confirm**) |

Locations are permanent once chosen: **Firestore `asia-south1`**, **Functions `asia-south1`**, **Storage bucket `asia-south1`** (see the cost note in [doc 7](07-running-cost.md)).

## Repository layout (planned)

```
achrol-panchayat/
├─ app/                     React PWA
│  ├─ src/
│  │  ├─ pages/             villager pages, staff pages
│  │  ├─ features/          complaints, notices, box, members…
│  │  ├─ lib/firebase.ts    SDK init, App Check, emulator switch
│  │  └─ i18n/hi.json, en.json
│  └─ public/               icons, manifest assets
├─ functions/               Cloud Functions (TypeScript)
│  ├─ src/
│  │  ├─ otp/               requestOtp, verifyOtp, WhatsApp sender
│  │  ├─ complaints/        fileComplaint, assign, update, notes, delete
│  │  ├─ box/               openBox, closeBox, autoCloseBox
│  │  ├─ members/           upsertMember, setMemberActive, transferPradhan…
│  │  ├─ notify/            registerDevice, push helpers, triggers
│  │  └─ lib/               auth guards, limits, phoneKey, activity log
│  └─ scripts/              seed dummy data, create first Pradhan
├─ firestore.rules
├─ storage.rules
├─ firestore.indexes.json
├─ firebase.json, .firebaserc
├─ design/                  prototype + screenshots
└─ docs/                    these docs
```

## Key flows

### Villager files a complaint

```mermaid
sequenceDiagram
  actor V as Villager
  participant App as PWA
  participant F as Cloud Functions
  participant DB as Firestore
  participant WA as WhatsApp API

  App->>DB: listen settings/box
  DB-->>App: isOpen = true
  V->>App: enter mobile (+ "keep my name secret"?)
  App->>F: requestOtp(phone, purpose=complaint)
  F->>DB: box open? already filed this session? limits ok?
  F->>WA: send OTP template
  WA-->>V: "4821 is your verification code"
  V->>App: enter OTP
  App->>F: verifyOtp(phone, code)
  F-->>App: filing ticket (30 min)
  V->>App: ward, category, details, photos
  App->>F: fileComplaint(ticket, …)
  F->>DB: transaction: claim phoneKey for session, next number, write complaint
  F-->>App: ACH-2026-0061
  F-)App: push "नई शिकायत" to Pradhan & assigners
```

### Pradhan assigns, ward member resolves

```mermaid
sequenceDiagram
  actor P as Pradhan
  actor W as Ward member
  participant F as Cloud Functions
  participant DB as Firestore
  participant FCM as Cloud Messaging

  P->>F: assignComplaint(id, wardMemberUid, note)
  F->>DB: status=assigned, assignee, note, activity
  F->>FCM: push to ward member's devices
  FCM-->>W: "आपको नई शिकायत सौंपी गई"
  W->>F: updateComplaint(id, in_progress)
  W->>F: updateComplaint(id, resolved, note, photo)
  F->>DB: status, resolution, activity
  F->>FCM: push to Pradhan
```
