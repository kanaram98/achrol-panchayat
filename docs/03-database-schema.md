# 3 · Database schema

Firestore (Native mode, `asia-south1`, database `(default)`). Timestamps are Firestore `Timestamp` (shown as `ts`). Text shown to villagers is bilingual: `{ hi: string, en?: string }` (shown as `i18n`). Mobile numbers are stored in E.164 form, e.g. `+919000000012`.

## Collections at a glance

| Path | Holds | Public read | Written by |
|---|---|---|---|
| `settings/box` | Is the complaint box open | ✅ | Functions |
| `settings/village` | Village facts, ward count | ✅ | Functions / Pradhan via console |
| `settings/limits` | OTP and filing limits | ❌ | Developer (console) |
| `notices/{id}` | Notices & Gram Sabha announcements | ✅ published only | Staff with `notices.post` |
| `schemes/{id}` | Government schemes | ✅ | Staff with `content.edit` |
| `contacts/{id}` | Emergency & helpline numbers | ✅ | `content.edit` |
| `team/{id}` | Public panchayat directory | ✅ | Pradhan; each member their own card; `content.edit` for cards without a login |
| `works/{id}` | Development works (villagers read only `visible` ones) | ✅ | callables only (`works.manage`) |
| `works/{id}/private/detail` | Contractor, supervisor, linked complaints, payments, staff log | ❌ | callables only |
| `budgets/{fy}` | Money received and spent per financial year: counters (villagers read only if `visible`) | ✅ | callables only (`budget.manage`, work payments) |
| `budgets/{fy}/private/ledger` | Each receipt and other-spending entry, with payee | ❌ | callables only |
| `gallery/{id}` | Photos | ✅ | `content.edit` |
| `services/{id}` | Office services (documents, time, fee) | ✅ | `content.edit` |
| `links/{id}` | Government portal links | ✅ | `content.edit` |
| `polls/{id}` (+ `results`, `votes`) | Polls | ✅ (not drafts) | `polls.manage`; votes & results by Functions |
| `complaints/{number}` (+ `notes`) | Complaints | ❌ team only | Functions only |
| `members/{uid}` (+ `devices`) | Staff accounts & permissions | ❌ team only | Functions only |
| `boxSessions/{id}` (+ `filers`, `devices`) | Each box opening and who filed | ❌ team reads counts | Functions only |
| `otp/{phoneKey}` | Pending OTP codes | ❌ | Functions only |
| `counters/{name}` | Complaint number sequence | ❌ | Functions only |
| `statusChecks/{id}` | Today's status-check counters: `n-{number}` wrong tries, `d-{deviceKey}` checks | ❌ | Functions only |
| `activity/{id}` | Audit log | ❌ Pradhan only | Functions only |

`team` and `members` are separate on purpose: `team` is the public directory (anyone may be listed, e.g. the ANM or patwari), `members` is the private list of people who can log in. Adding a member also creates their `team` card (linked by `memberUid`), so every member has a public profile they can keep up themselves.

---

## settings/box

```ts
{
  isOpen: boolean,
  sessionId: string | null,      // current boxSessions id while open
  openedAt: ts | null,
  openedBy: { uid, name } | null,
  closesAt: ts | null,           // optional auto-close time
  message: i18n | null,          // e.g. "इस बार पानी व सफ़ाई की शिकायतें प्राथमिकता से"
  nextOpening: i18n | null,      // shown when closed, e.g. "अगली बार लगभग 18 दिसंबर"
  lastClosedAt: ts | null,       // "last open until …" on the closed screen
  updatedAt: ts
}
```

## settings/village

```ts
{
  name: i18n,                    // ग्राम पंचायत अचरोल
  district: i18n, state: i18n,
  block: i18n | null,            // panchayat samiti; null = to confirm
  pin: string | null,
  wardCount: number,             // To confirm with panchayat
  population: number | null, households: number | null, literacy: number | null,   // literacy in %
  about: i18n,
  facilities: { icon: string, name: i18n, detail: i18n }[],   // icon: see "Icons" below
  office: {
    address: i18n,
    hours: { label: i18n, value: i18n }[],   // rows shown as-is, e.g. "सोम – शनि" / "सुबह 10:00 – शाम 5:00"
    openDays: number[],          // 0 = Sunday; drives the "open now" badge
    openFrom: string, openTo: string,        // "10:00", "17:00"
    phone: string | null, email: string | null,
    lat: number | null, lng: number | null
  },
  updatedAt: ts
}
```

**Icons.** Fields named `icon` hold a [Lucide](https://lucide.dev/icons) icon name such as `house` or `heart-pulse`. The app only draws names listed in `app/src/components/Icon.tsx` (others show a plain circle), so add a name there before using it in data.

## settings/limits (server-only; defaults)

```ts
{
  otpTtlSec: 300,                // code valid 5 min
  otpResendAfterSec: 30,
  otpMaxSendsPerNumberPerDay: 5,
  otpMaxSendsPerDevicePerDay: 5,
  otpMaxVerifyAttempts: 5,       // per code
  otpDailyCap: 300,              // whole app, protects the bill
  ticketTtlMin: 30,              // time to finish the form after OTP
  maxPhotos: 3,
  maxPhotoBytes: 1048576,        // after client compression
  unverifiedPerDevice: 1         // named complaints filed without OTP
}
```

## notices/{id}

```ts
{
  title: i18n,                   // hi required, ≤ 150 chars
  body: i18n,                    // ≤ 5000 chars
  category: 'general' | 'gramsabha' | 'urgent' | 'camp' | 'water' | 'electricity' | 'scheme' | 'box',
  wards: number[],               // [] = whole village
  audioPath: string | null,      // public/notices/{id}/audio.webm
  attachments: { path, name, type, size? }[],
  pinned: boolean,
  status: 'draft' | 'published',
  notify: boolean,               // send push when published
  publishedAt: ts | null,
  expiresAt: ts | null,          // hide from "current" after this
  event: {                       // set for meetings and camps: shown as "upcoming", can be added to the calendar
    at: ts, endAt: ts | null, place: i18n, chair: i18n | null
  } | null,
  source: i18n | null,           // who issued it, e.g. "जलदाय विभाग"
  createdBy: uid, createdAt: ts, updatedAt: ts
}
```

`box` notices announce a box opening (`openBox` posts one) and link to the complaint box screen instead of a notice page.

## schemes/{id}

```ts
{
  name: i18n, level: 'central' | 'state' | 'both',
  category: 'housing' | 'employment' | 'farmer' | 'pension' | 'health'
          | 'education' | 'women-child' | 'sanitation' | 'food' | 'energy',
  icon: string, tone: 'green' | 'gold' | 'red' | 'blue',
  summary: i18n, description: i18n,
  highlights: { label: i18n, value: i18n, note: i18n }[],   // the 2–4 key figures at the top
  eligibility: i18n[], notEligible: i18n | null, documents: i18n[],
  howToApply: { title: i18n, detail: i18n }[],               // numbered steps
  officialUrl: string | null,
  featured: boolean,             // shown on the home screen
  order: number, active: boolean, updatedAt: ts, updatedBy: uid
}
```

## contacts/{id}

```ts
{ scope: 'helpline' | 'local',
  icon: string, name: i18n, phone: string,
  display?: string,              // how to show the number if not the raw value, e.g. "1800-180-1551"
  note: i18n | null,             // e.g. "मुफ्त, 24 घंटे"
  sos: boolean,                  // the big red 112 button
  urgent?: boolean,              // also shown in the emergency tiles (108, 101)
  order: number, updatedAt: ts, updatedBy: uid }
```

## team/{id}

```ts
{ group: 'head' | 'office' | 'ward',
  name: i18n, designation: i18n, ward: number | null, phone: string | null,
  showPhone: boolean,            // "show my number"
  address: string | null,        // plain text in any language, ≤ 300 chars, shown as typed
  showAddress: boolean,          // "show my address" (default true)
  photoPath: string | null,      // public/team/{id}/{timestamp}.webp: a new file per upload
  message: i18n | null,          // short message (≤ 500), shown on the card popup
  hours: i18n | null,            // when they can be met (≤ 100), e.g. "सोम–शुक्र, सुबह 11 से 1"
  order: number,
  memberUid: string | null,      // link to members/{uid} if they also log in
  updatedAt: ts, updatedBy: uid }
```

Who changes what:

| Fields | Who |
|---|---|
| `photoPath`, `address`, `showAddress`, `showPhone`, `hours`, `message` | The person themselves (card with their `memberUid`), live at once; or the Pradhan |
| `name`, `designation`, `ward`, `phone`, `group`, `order`, `memberUid` | Pradhan only (`upsertMember` keeps them in step with `members`) |
| Any field of a card **without** a login (`memberUid == null`) | Pradhan or `content.edit` |

Photos are cropped square and shrunk on the phone (≈ 512 px WebP, ~50 KB) before upload; EXIF/location data is dropped by the re-encode. Every change lands in `activity` through `onContentWritten`, so the Pradhan can see and undo it.

## works/{id}

Written only by the works callables (`saveWork`, `addWorkPayment`, …), so the budget counters always match the payments.

```ts
{ fy: string,                    // Indian financial year, e.g. "2026-27"
  title: i18n, description: i18n | null,
  wards: number[],               // [] = whole village
  kind: 'road' | 'water' | 'drain' | 'building' | 'light' | 'pond' | 'other',
  fund: 'fc15' | 'mgnrega' | 'sfc' | 'mla' | 'mp' | 'own' | 'other',
  fundSource: i18n,              // label of `fund`, kept for older readers
  sanctionedAmount: number,      // rupees
  spentAmount: number,           // sum of the payments
  stage: 'proposal' | 'sanctioned' | 'order' | 'ongoing' | 'done' | 'paid',
  status: 'planned' | 'ongoing' | 'completed',   // derived from stage
  stageDates: { [stage]: ts },   // when each stage was reached
  progress: number,              // 0–100 (100 once done)
  sanctionNo: string | null, agency: string | null, place: string | null,
  startDate: ts | null, endDate: ts | null,      // endDate: target, or the day it was finished
  photos: { before: string[], after: string[] }, // public/works/{id}/…, ≤ 12 each
  timeline: { at: ts, text: i18n }[],            // villager-facing history, ≤ 30
  visible: boolean,              // false: staff only
  updatedAt: ts, updatedBy: uid }
```

`works/{id}/private/detail` (staff with `works.manage` or `budget.manage`):

```ts
{ contractor: string | null, supervisor: string | null,
  complaints: string[],          // linked complaint numbers, ≤ 5
  payments: { id, at: ms, label, to: string | null, amount, by }[],
  log: { at: ms, by: name, text }[] }            // ≤ 40, newest first
```

## budgets/{fy}

One document per financial year (id = `fy`): counters kept by the works and budget callables, read by the villager works and budget pages. Created with `visible: true` on the first entry of a year.

```ts
{ fy: string, visible: boolean,
  src: { [fund]: { received: number, spent: number } },   // rupees; spent = work payments + other spending from that fund
  other: { honorarium?, electricity?, repairs?, office?: number },
  worksSpent: number, otherSpent: number, receiptCount: number,
  mgnregaPersonDays: number | null,
  updatedAt: ts }
```

`budgets/{fy}/private/ledger` (`budget.manage` only): `{ receipts: { id, at, fund, amount, note, by }[], expenses: { id, at, fund, head, payee, amount, note, by }[], log: { at, by, text }[] }`.

## gallery/{id}

```ts
{ path: string | null,           // null only in dummy data: draws a coloured placeholder
  caption: i18n, album: i18n | null,
  kind: 'photo' | 'video', count: number | null,  // count = photos in the album, if this is its cover
  tone: number,                  // placeholder colour 1–6
  featured?: boolean, wide?: boolean,             // larger tiles in the "all" view
  workId: string | null, takenAt: ts | null, order: number,
  updatedAt: ts, updatedBy: uid }
```

## services/{id}

Office services ("what to bring, how long").

```ts
{ icon: string, name: i18n, documents: i18n, duration: i18n, fee: i18n | null,
  order: number, updatedAt: ts, updatedBy: uid }
```

## links/{id}

Useful government portals.

```ts
{ icon: string, name: i18n, url: string, order: number, updatedAt: ts, updatedBy: uid }
```

## polls/{id}

```ts
{ question: i18n, options: { id: string, label: i18n }[],
  status: 'draft' | 'open' | 'closed',
  wards: number[], closesAt: ts | null,
  outcome: i18n | null,          // after closing: what the panchayat did about it
  outcomeStatus: 'done' | 'progress' | null,
  createdBy: uid, createdAt: ts, updatedAt: ts }

polls/{id}/results/summary   { counts: { [optionId]: number }, total: number, updatedAt: ts }   // Functions only
polls/{id}/votes/{deviceKey} { optionId, at: ts }                                              // Functions only
```

Polls are one vote per device (no OTP); results are indicative, which the poll screen says.

---

## complaints/{number}

Document id = the complaint number, e.g. `ACH-2026-0061`.

```ts
{
  number: 'ACH-2026-0061',
  year: 2026, seq: 61,
  boxSessionId: string,

  category: 'water' | 'electricity' | 'road' | 'drain' | 'sanitation' | 'streetlight' | 'other',
  description: string,           // ≤ 2000 chars
  ward: number,
  landmark: string | null,       // ≤ 200 chars
  location: { lat: number, lng: number } | null,   // only if the villager taps "use my location"
  photos: string[],              // complaints/{number}/photos/1.jpg …

  anonymous: boolean,
  verified: boolean,             // OTP done (always true when anonymous)
  complainant: { name: string, phone: string } | null,   // null when anonymous
  // Note: phoneKey is NOT stored here; it lives in boxSessions/{id}/filers.
  statusKey: string | null,      // HMAC(PHONE_HMAC_KEY, 'status|' + number + '|' + last 4 digits): lets the villager
                                 // check the status (complaintStatus); reveals nothing about the number

  status: 'new' | 'assigned' | 'in_progress' | 'resolved' | 'rejected',
  priority: 'normal' | 'urgent',
  assigneeUid: string | null,    // top-level so rules and queries can use it
  assigneeName: string | null,
  assignedAt: ts | null, assignedBy: uid | null,

  resolution: { note: string, photos: string[], at: ts, by: uid } | null,
  rejection: { reason: string, at: ts, by: uid } | null,

  createdAt: ts, updatedAt: ts
}
```

**Status flow**

```
new ──assign──▶ assigned ──▶ in_progress ──▶ resolved
 │                 │              │
 └──────reject─────┴──────────────┴──▶ rejected
resolved / rejected ──reopen (Pradhan)──▶ assigned
```

### complaints/{number}/notes/{id}

Internal only; never shown to the villager.

```ts
{ type: 'note' | 'status' | 'assign' | 'reject' | 'reopen',
  text: string,                  // ≤ 1000 chars
  from: string | null, to: string | null,   // for status/assign changes
  by: { uid, name, role }, at: ts }
```

## members/{uid}

`uid` is the Firebase Auth uid. `upsertMember` creates the Auth user (with the phone number) when the Pradhan adds someone, so the uid exists before their first login; `verifyOtp` finds that user by phone number.

```ts
{
  name: string, phone: string,   // E.164
  role: 'pradhan' | 'staff' | 'ward',
  ward: number | null,           // required for role 'ward'
  designation: i18n,             // सरपंच, सचिव, वार्ड पंच (वार्ड 5)…
  perms: { 'notices.post'?: true, 'box.control'?: true, 'complaints.assign'?: true,
           'content.edit'?: true, 'polls.manage'?: true, 'reports.view'?: true },
  active: boolean,
  lastLoginAt: ts | null,
  createdAt: ts, createdBy: uid, updatedAt: ts, updatedBy: uid
}

members/{uid}/devices/{tokenId}   { token: string, platform: 'android' | 'ios' | 'desktop', updatedAt: ts }   // FCM tokens, Functions only
```

## boxSessions/{id}

```ts
{ openedAt: ts, openedBy: { uid, name }, closedAt: ts | null, closedBy: { uid, name } | null,
  autoClosed: boolean,
  counts: { total: number, anonymous: number, unverified: number } }

boxSessions/{id}/filers/{phoneKey}    { complaintNumber: string, at: ts }   // one per number per session
boxSessions/{id}/devices/{deviceKey}  { unverifiedCount: number, at: ts }   // for the no-OTP fallback
```

## otp/{phoneKey}

```ts
{ purpose: 'complaint' | 'staff',
  codeHash: string,              // HMAC(OTP_PEPPER, code + phoneKey)
  expiresAt: ts,                 // TTL policy deletes the doc after expiry
  attempts: number,
  sendsToday: number, sendsDay: '2026-12-11', lastSentAt: ts,
  waMessageId: string | null, deliveryStatus: 'sent' | 'delivered' | 'failed' | null }
```

## statusChecks/{id} (server-only)

`n-{number}`: `{ day: '2026-12-14', fails: number }`, wrong tries for one complaint today. `d-{deviceKey}`: `{ day, count }`, checks from one phone today. Old days are ignored and removed by `dailyCleanup` after 7 days.

## counters/{name}

`counters/complaints-2026 { seq: number }`, incremented inside the `fileComplaint` transaction. A new year starts a new counter, so numbers restart at `ACH-2027-0001`.

## activity/{id}

```ts
{ at: ts,
  actor: { uid: string | null, name: string, role: string } ,   // null uid = villager or system
  action: string,                // see list below
  target: { type: string, id: string },
  summary: string }              // human-readable, Hindi
```

Actions: `box.open`, `box.close`, `box.autoClose`, `complaint.file`, `complaint.assign`, `complaint.status`, `complaint.note`, `complaint.reject`, `complaint.reopen`, `complaint.delete`, `member.add`, `member.update`, `member.deactivate`, `member.delete`, `pradhan.transfer`, `notice.create`, `notice.update`, `notice.delete`, `content.create`, `content.update`, `content.delete`, `poll.*`.

Anonymous complaint entries never contain a name or number.

---

## Village register (panchayat only)

Readable only by the Pradhan and members with `families.manage`; never by villagers. No full Aadhaar, Jan Aadhaar or ration card numbers (last 4 digits only), no card photos, no caste or religion.

- **`wards/{n}`**: `{ areas, records: { families, population }, facilities: [{ kind, count, bad, note }], updatedAt, updatedBy }`. Written by members (rules check the shape and the stamp).
- **`families/{id}`** (server-written): `{ ward, house, houseKey, mohalla, head, size, male, female, ration, jobCard, jobDays, houseType, toilet, tap, lpg, power, gaps[], gapCount, gapPeople[{ pid, name, age, kind, follow }], follow, consent: { at, by }, createdAt, createdBy, updatedAt, updatedBy }`. `ration`: aay, bpl, sbpl, nfsa, apl, none. Facilities: yes, no, applied.
- **`families/{id}/private/detail`** (server only, read through `getFamily`): `{ phone, janAadhaar4, rationLast4, members: [{ id, name, rel, sex, age, aadhaar4, widow, disabled, pension, follow, note }], history: [{ at, by, text }] }`.
- **`stats/village`** (server-written): counts per ward under `w.<n>`: `fam, ppl, male, female, job, jobDays, gapFam, ration.<cat>, house.<type>, has.<facility>, gap.<kind>`. Kept by `saveFamily` / `deleteFamily` as the difference between the old and new family, so the wards page and dashboards read one document.

Scheme gaps: a member aged 60+, widowed or disabled with no pension; no ration card; kutcha house without PM Awas; BPL/AAY/State BPL family without a job card; no toilet, tap, gas or electricity.

## Cloud Storage paths

| Path | Contents | Read | Write |
|---|---|---|---|
| `public/notices/{noticeId}/…` | Notice images, audio (≤ 5 MB), PDFs | Anyone | `notices.post` |
| `public/team/{teamId}/{file}` | Profile photos (≤ 2 MB image, new file name each time, never overwritten) | Anyone | Same people who may edit that card; delete: Pradhan (and the cleanup trigger) |
| `public/works/{id}/…` | Work photos (≤ 2 MB) | Anyone | `works.manage` |
| `public/gallery/…`, `public/schemes/…`, `public/village/…` | Content images (≤ 2 MB) | Anyone | `content.edit` |
| `complaints/{number}/photos/{n}.jpg` | Villager's photos | Who can see the complaint | Functions only (re-encoded, metadata stripped) |
| `complaints/{number}/resolution/{file}` | "Work done" photos | Who can see the complaint | Assignee or Pradhan (≤ 2 MB image) |

Public media is loaded with plain `…/o/{path}?alt=media` URLs (the rules make `public/` world-readable, so no token or Storage SDK is needed) and cached on the phone by the service worker. **Complaint media must be loaded with `getBlob()`**, never `getDownloadURL()`: a download URL works for anyone who has the link, which would bypass the rules.

---

## Indexes (`firestore.indexes.json`)

| Collection | Fields | Used by |
|---|---|---|
| `notices` | `status` ↑, `pinned` ↓, `publishedAt` ↓ | Villager notice board |
| `notices` | `status` ↑, `category` ↑, `publishedAt` ↓ | Notice filter chips |
| `complaints` | `anonymous` ↑, `createdAt` ↓ | Team list (named complaints) |
| `complaints` | `anonymous` ↑, `status` ↑, `createdAt` ↓ | Team list with status filter |
| `complaints` | `anonymous` ↑, `ward` ↑, `createdAt` ↓ | Team list with ward filter |
| `complaints` | `assigneeUid` ↑, `status` ↑, `updatedAt` ↓ | "Assigned to me" |
| `complaints` | `status` ↑, `createdAt` ↓ | Pradhan list with status filter |
| `complaints` | `boxSessionId` ↑, `createdAt` ↓ | Per-session report |
| `works` | `fy` ↑, `startDate` ↓ | Staff works list (one financial year) |
| `works` | `fy` ↑, `visible` ↑, `startDate` ↓ | Villager works page (visible works of one year) |
| `schemes` | `active` ↑, `order` ↑ | Schemes page |
| `polls` | `status` ↑, `createdAt` ↓ | Polls page |

TTL policy: `otp.expiresAt`.

## Data retention

| Data | Kept for | How it's removed |
|---|---|---|
| `otp` docs | Until expiry + up to 24 h | Firestore TTL |
| `boxSessions/*/filers` and `devices` | 30 days after the session closes | `dailyCleanup` job |
| `statusChecks` | 7 days | `dailyCleanup` job |
| Complaints, notes, photos | 3 years (**To confirm**), then exported for the panchayat and deleted | Yearly manual task |
| Activity log | 2 years (**To confirm**) | `dailyCleanup` job |
| FCM tokens | Until the token is reported invalid | Removed on send failure |
| Notices, content | Until deleted by the Pradhan | — |

## Dummy data

The prototype's dummy data will be seeded in exactly this shape by `functions/scripts/seed.ts` (dev project only), so going live means replacing records, not changing code.
