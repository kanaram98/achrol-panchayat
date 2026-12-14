# 5 · API

There is no REST server. The "API" is:
1. **Callable Cloud Functions**: for every action with workflow, secrets or limits.
2. **Firestore queries**: the reads the app makes directly (and content edits), guarded by [security rules](04-security-rules.md).
3. **Triggers and scheduled jobs**: run by the backend itself.

All functions: 2nd gen, region `asia-south1`, Node 22, `enforceAppCheck: true`. The app calls them with `httpsCallable(functions, 'name')`.

## Conventions

**Errors** are thrown as `HttpsError(code, message, { reason })`. The app shows a Hindi message per `reason`.

| `reason` | HTTP-style code | Hindi message shown |
|---|---|---|
| `box-closed` | `failed-precondition` | शिकायत पेटी अभी बंद है |
| `already-filed` | `already-exists` | इस नंबर से इस बार शिकायत दर्ज हो चुकी है |
| `device-limit` | `resource-exhausted` | इस फ़ोन से इस बार शिकायत दर्ज हो चुकी है |
| `otp-invalid` | `invalid-argument` | कोड गलत है |
| `otp-expired` | `deadline-exceeded` | कोड की समय-सीमा खत्म, नया कोड मंगाएं |
| `too-many-attempts` | `resource-exhausted` | बहुत ज़्यादा प्रयास, थोड़ी देर बाद कोशिश करें |
| `resend-too-soon` | `resource-exhausted` | {n} सेकंड बाद नया कोड मंगाएं |
| `daily-cap` | `resource-exhausted` | आज की सीमा पूरी, कल कोशिश करें |
| `ticket-invalid` | `unauthenticated` | सत्यापन दोबारा करें |
| `not-a-member` | `permission-denied` | यह नंबर पंचायत टीम में नहीं जुड़ा है |
| `member-inactive` | `permission-denied` | आपका खाता निष्क्रिय है, प्रधान से संपर्क करें |
| `no-permission` | `permission-denied` | आपको यह अनुमति नहीं है |
| `invalid-input` | `invalid-argument` | (field-specific) |
| `whatsapp-failed` | `unavailable` | कोड नहीं भेजा जा सका, दोबारा कोशिश करें |

**Auth levels** used below:
- **public**: no sign-in; App Check still required.
- **member**: signed in **and** `members/{uid}.active == true`.
- **perm:`x`**: member with permission `x` (the Pradhan has all).
- **pradhan**: Pradhan only.

**Phone input**: accepted as 10 digits (`9000000012`) or `+919000000012`; must be an Indian mobile (starts 6–9). Stored as E.164.

---

## Public callables

### `requestOtp`
Sends a 6-digit OTP on WhatsApp.

| | |
|---|---|
| Auth | public |
| Input | `{ phone: string, purpose: 'complaint' \| 'staff', deviceKey: string }` |
| Output | `{ sent: true, resendAfterSec: 30, expiresInSec: 300 }` |
| Errors | `box-closed`, `already-filed`, `not-a-member`, `member-inactive`, `resend-too-soon`, `too-many-attempts`, `daily-cap`, `whatsapp-failed`, `invalid-input` |

Steps:
1. Normalise phone; compute `phoneKey = HMAC(PHONE_HMAC_KEY, phone)`.
2. `purpose = complaint`: box must be open; `boxSessions/{session}/filers/{phoneKey}` must **not** exist (checked *before* sending, so no OTP is wasted on someone who already filed).
3. `purpose = staff`: an active member with this phone must exist.
4. Check limits (per number, per device, app-wide daily cap) from `settings/limits`.
5. Generate the code with `crypto.randomInt`; store `codeHash`, `expiresAt`, reset `attempts` in `otp/{phoneKey}`.
6. Send the WhatsApp authentication template ([doc 6](06-auth-otp-notifications.md#whatsapp-otp)).

### `verifyOtp`

| | |
|---|---|
| Auth | public |
| Input | `{ phone: string, code: string, purpose: 'complaint' \| 'staff' }` |
| Output (complaint) | `{ ticket: string, expiresInMin: 30 }` |
| Output (staff) | `{ customToken: string }`; the app then calls `signInWithCustomToken()` |
| Errors | `otp-invalid`, `otp-expired`, `too-many-attempts`, `invalid-input` |

- Compares `HMAC(code)` with `codeHash` in constant time; increments `attempts`; deletes the OTP doc on success.
- **Complaint**: returns a filing ticket `base64url(payload).HMAC(TICKET_KEY, payload)` with payload `{ phoneKey, sessionId, exp }`. The phone number itself is not inside the ticket.
- **Staff**: finds the Auth user by phone (created by `upsertMember`, so the uid is the one `members/{uid}` and the team card already use), updates `members/{uid}.lastLoginAt`, returns a custom token.

### `fileComplaint`

| | |
|---|---|
| Auth | public |
| Input | see below |
| Output | `{ number: 'ACH-2026-0061' }` |
| Errors | `box-closed`, `already-filed`, `device-limit`, `ticket-invalid`, `invalid-input` |

```ts
{
  ticket: string | null,          // null only for the no-WhatsApp fallback
  anonymous: boolean,             // true requires a ticket
  name: string | null,            // required when !anonymous, ≤ 60 chars
  phone: string | null,           // required when ticket is null (fallback) or named; anonymous: optional, checked against
                                  // the ticket and used only to make statusKey, never stored
  ward: number,                   // 1..settings/village.wardCount
  category: 'water' | 'electricity' | 'road' | 'drain' | 'sanitation' | 'streetlight' | 'other',
  description: string,            // 10..2000 chars
  landmark: string | null,
  location: { lat, lng } | null,
  photos: string[],               // up to 3 base64 JPEG/PNG/WebP, each ≤ 1 MB
  deviceKey: string
}
```

Steps (one Firestore transaction for 2–4):
1. Validate input. With a ticket: verify signature, expiry, and `sessionId == settings/box.sessionId`. Without a ticket: `anonymous` must be false and `phone` is required.
2. Create `boxSessions/{s}/filers/{phoneKey}`; if it already exists → `already-filed`. (The same key is used for named, anonymous and unverified complaints, so one number gets one complaint per session, whichever way it was filed.)
3. Unverified only: `boxSessions/{s}/devices/{deviceKey}.unverifiedCount < unverifiedPerDevice`, else `device-limit`.
4. Increment `counters/complaints-{year}`, write `complaints/{number}` with `status: 'new'`, `verified`, `anonymous`, `complainant` (`null` if anonymous), `statusKey` = `HMAC(PHONE_HMAC_KEY, 'status|' + number + '|' + last 4 digits)`, update session counts.
5. After commit: re-encode photos with `sharp` (strips EXIF/GPS) into `complaints/{number}/photos/`, update `photos`.
6. Activity `complaint.file`; push "नई शिकायत" to the Pradhan and holders of `complaints.assign` (anonymous → Pradhan only; the text never includes a name).

### `complaintStatus`

A villager checks one complaint with its number and the last 4 digits of the mobile it was filed from. No login.

| | |
|---|---|
| Auth | public |
| Input | `{ number: 'ACH-2026-0034', last4: '1234', deviceKey }` |
| Output | `{ number, category, ward, status, filedAt: ms, statusAt: ms, photos: string[] }` |
| Errors | `status-mismatch` (wrong digits **or** no such complaint: the same answer, so numbers can't be probed), `status-locked`, `status-too-many`, `invalid-input` |

- Matches `statusKey`; complaints filed before it existed fall back to the last 4 digits of `complainant.phone` (named only).
- **Never returns** the description, notes, names, the assignee, the reject reason or the filer's photos.
- `photos`: only for a resolved complaint, the resolution ("after") photos, re-encoded at 900 px as data URLs. Empty when the team added none: the villager then sees the status only.
- `statusAt`: when it was assigned, resolved or rejected; last update while in progress.
- **Limits** (`statusChecks/{id}`, today only, IST): 5 wrong tries per complaint number, then `status-locked` until the next day, even with the right digits; 20 checks per device a day → `status-too-many`.
- No activity entry.

### `registerDevice`
Saves a push token and subscribes it to topics.

| | |
|---|---|
| Auth | public (villager) or member |
| Input | `{ token: string, ward: number \| null, previousWard?: number \| null }` |
| Output | `{ topics: string[] }` |

Villager: subscribes the token to `all` and `ward-{n}` (unsubscribes from the previous ward topic). Member: also stores it in `members/{uid}/devices/` for direct messages.

### `votePoll`

| | |
|---|---|
| Auth | public |
| Input | `{ pollId: string, optionId: string, deviceKey: string }` |
| Output | `{ counts: {…}, total: number }` |
| Errors | `failed-precondition` (poll closed), `already-exists` (this device voted) |

---

## Staff callables

### Complaint box

| Function | Auth | Input | Effect |
|---|---|---|---|
| `openBox` | perm:`box.control` | `{ closesAt?: ISO string, message?: i18n, notify: boolean }` | New `boxSessions` doc; `settings/box.isOpen = true`; publishes a `box` notice; push "शिकायत पेटी खुल गई है" to topic `all` if `notify` |
| `closeBox` | perm:`box.control` | `{ nextOpening?: i18n }` | Closes the session; `isOpen = false`; tickets for that session stop working |

### Complaints

| Function | Auth | Input | Effect |
|---|---|---|---|
| `assignComplaint` | perm:`complaints.assign` (anonymous: pradhan) | `{ number, assigneeUid, note?, priority? }` | `status = assigned`, assignee fields, note `assign`, push to assignee. Assignee must be an active member. |
| `updateComplaint` | assignee or pradhan | `{ number, status: 'in_progress' \| 'resolved', note?, resolutionPhotos?: string[] }` | Status change + note; `resolved` requires a note; photo paths must be under `complaints/{number}/resolution/`. Push to Pradhan. |
| `rejectComplaint` | perm:`complaints.assign` (anonymous: pradhan) | `{ number, reason }` | `status = rejected`, `rejection`, note |
| `reopenComplaint` | pradhan | `{ number, assigneeUid?, note }` | Back to `assigned` |
| `addComplaintNote` | assignee or pradhan | `{ number, text }` | Adds note `note` |
| `deleteComplaint` | pradhan | `{ number, reason }` | Deletes complaint, notes, photos; activity keeps number + reason |

### Reports

| Function | Auth | Input | Effect |
|---|---|---|---|
| `complaintReport` | perm:`reports.view` | `{ from: ms, to: ms, open? }` (at most 400 days) | Read-only. Every complaint created in the period, anonymous ones included, as `{ number, ward, category, status, anonymous, assigneeUid, assigneeName, createdAt, resolvedAt, rejectReason }`: no description, name, phone, photo or location. Up to 5,000 rows (`truncated` if more). With `open: true` also `open`: every complaint still new / assigned / in progress, whenever filed, oldest first (the complaints dashboard). No activity entry. |

### Members

| Function | Auth | Input | Effect |
|---|---|---|---|
| `upsertMember` | pradhan | `{ uid?, name, phone, role: 'staff' \| 'ward', ward?, designation, perms }` | Create or update a member. Phone must be unique. Role `pradhan` cannot be set here. On create: makes the Auth user (phone set, so the uid exists before first login) and the linked `team` card (`group` office/ward, `showPhone` and `showAddress` true). On update: copies name, designation, ward and phone to that card. |
| `setMemberActive` | pradhan | `{ uid, active }` | Deactivating revokes refresh tokens and removes their push tokens |
| `deleteMember` | pradhan | `{ uid }` | Refused while they have open assigned complaints. Also deletes their `team` card and photo. |
| `transferPradhan` | pradhan, signed in within the last 5 min | `{ toUid, oldRole: 'staff' \| 'inactive' }` | New member becomes `pradhan`; old Pradhan becomes staff without permissions or inactive. The `head` team card moves to the new Pradhan. |

Every staff callable that changes something writes one `activity` entry.

---

### Family register

| Callable | Auth | Input | Effect |
|---|---|---|---|
| `saveFamily` | perm:`families.manage` | `{ id?, family }` (ward, house, head, mobile, last-4 Jan Aadhaar / ration card, ration category, job card, house and facilities, members with age, sex, last-4 Aadhaar, widow/disabled, pension and follow-up, `consent: true`) | Checks everything, refuses a second family with the same ward + house (`family-exists`), writes `families/{id}` (summary with scheme gaps) and `families/{id}/private/detail`, applies the change to the counts in `stats/village`, logs `family.create` / `family.update` with what changed. |
| `getFamily` | perm:`families.manage` | `{ id }` | Returns summary, detail and the last 15 changes. Logs `family.view`: the private detail is readable only this way. |
| `deleteFamily` | pradhan | `{ id, reason }` | Deletes both docs, takes the family out of `stats/village`, logs `family.delete`. |
| `saveWork` | perm:`works.manage` | `{ id, create, work }`: title, description, wards, kind, fund, fy, sanctioned amount and number, agency, place, stage, progress, dates, contractor, supervisor, linked complaints, photos, visible, note | One transaction writes `works/{id}` and its private detail; adds villager timeline entries for new stages and progress (with the note); if fy or fund changes, moves the money already paid between budgets. Logs `work.create` / `work.update`. |
| `setWorkVisible` | perm:`works.manage` | `{ id, visible }` | Shows or hides a work from villagers. |
| `addWorkPayment` | perm:`works.manage` | `{ id, payment: { at, label, to, amount } }` | Adds a payment; raises `spentAmount` and the budget's `src.{fund}.spent` and `worksSpent`. Logs `work.payment`. |
| `removeWorkPayment` | Pradhan | `{ id, pid, reason }` | Takes a payment off the work and the budget. Logs `work.payment.delete`. |
| `deleteWork` | Pradhan | `{ id, reason }` | Deletes the work and its private detail, takes its payments off the budget, deletes its photos. Logs `work.delete`. |
| `addBudgetEntry` | perm:`budget.manage` | `{ fy, kind: 'receipt' \| 'expense', entry: { at, fund, amount, note, head?, payee? } }` | Adds to the ledger and the counters (`src.{fund}.received` or `.spent`, `other.{head}`, `otherSpent`). Logs `budget.receipt` / `budget.expense`. |
| `removeBudgetEntry` | Pradhan | `{ fy, kind, eid, reason }` | Removes a ledger entry and takes it off the counters. Logs `budget.delete`. |
| `saveBudgetSettings` | perm:`budget.manage` | `{ fy, visible, mgnregaPersonDays }` | Shows or hides the year's budget; MGNREGA person-days. Logs `budget.update`. |
| `setFollowUp` | perm:`families.manage` | `{ id, kind, pid?, follow }`: `kind` a gap key, `pid` the member for a pension gap, `follow` `none` / `applied` / `sanctioned` (job card and facility gaps: `none` / `applied` only) | Changes one gap's follow-up from the scheme-gaps list, in the same transaction as `saveFamily` (summary, detail, history, counts). `gap-closed` if that gap no longer applies. Logs `family.update` with "फॉलो-अप: …". The gap itself stays until the benefit is recorded on the family. |

Ward facts (`wards/{n}`: areas, record counts, facilities) are written directly by members with `families.manage`; `onWardsWritten` logs the change.

## Triggers & scheduled jobs

| Name | Type | What it does |
|---|---|---|
| `onNoticeWritten` | Firestore `notices/{id}`, with auth context | When a notice becomes `published` with `notify`: push to `all` or the listed `ward-{n}` topics (urgent → high priority). Writes activity. |
| `onContentWritten` | Firestore `{schemes,contacts,team,gallery,polls,services,links,wards}/{id}`, with auth context | Writes activity entries for content changes (incl. a member editing their own card). When a `team` card's `photoPath` changes, deletes the old photo file. |
| `autoCloseBox` | Every 10 min | Closes the box if `closesAt` has passed; 1 hour before, pushes "पेटी आज {time} बजे बंद होगी" |
| `dailyCleanup` | Daily 03:00 IST | Deletes `filers`/`devices` of sessions closed > 30 days; activity > 2 years; stale FCM tokens |
| `whatsappWebhook` | HTTPS (optional) | Receives delivery status from Meta, verifies `X-Hub-Signature-256`, updates `otp.deliveryStatus` and a daily failure counter for monitoring |

---

## Queries the app runs

Direct Firestore reads. Lists use `limit()` and pagination (`startAfter`).

**Villager**

| Screen | Query |
|---|---|
| Home, complaint page | `onSnapshot(doc('settings/box'))` |
| Notice board | `notices` where `status == 'published'` order by `pinned` desc, `publishedAt` desc, limit 20 |
| Schemes | `schemes` where `active == true` order by `order` |
| Contacts / team | `contacts` / `team` order by `order`; tapping a card opens its details popup (`/team?p={id}`, so Back closes it) |
| Works | `works` where `fy == …` and `visible == true` order by `startDate` desc; `budgets/{fy}` (refused when hidden: the page then shows works only) |
| Work | `works/{id}` (refused when hidden: "not found") |
| Budget | `budgets/{fy}` and the year's visible works |
| Polls | `polls` where `status == 'open'`; `polls/{id}/results/summary` |

**Staff**

| Screen | Query |
|---|---|
| Complaints (Pradhan) | `complaints` order by `createdAt` desc (+ optional `status` / `ward` filter) |
| Complaints (others) | Q1: `complaints` where `anonymous == false` order by `createdAt` desc · Q2: `complaints` where `assigneeUid == me` order by `updatedAt` desc. Merge in the app, de-duplicate by id. |
| Assigned to me | Q2 above, filtered by `status in ['assigned','in_progress']` |
| Complaint detail | `complaints/{number}` + `complaints/{number}/notes` order by `at` |
| Dashboard counts | `getCountFromServer()` on `complaints` by status / ward / category (1 read per 1,000 matched) |
| Members picker | `members` where `active == true` |
| My profile | `team` where `memberUid == me` (one card); save with `updateDoc` of the self-editable fields; photo: crop square, resize to ≈ 512 px WebP in the browser, `uploadBytes` to `public/team/{id}/{Date.now()}.webp`, then set `photoPath` |
| Activity (Pradhan) | `activity` [where `target.type` in (kind) ] [where `actor.uid` == (member, `null` for villagers/system) ] where `at` >= (period start) order by `at` desc, limit 50, "see older" raises the limit by 50 (indexes in `firestore.indexes.json`) |
| Gram Sabha report | `complaintReport` rows for the period (so anonymous complaints are counted for any member with `reports.view`), plus `team`, `works` of the period's financial year and `polls`; the page is printed / saved as PDF and the CSV built in the browser |

**Content edits** (`notices`, `schemes`, `contacts`, `team`, `gallery`, `polls`) are plain `setDoc`/`updateDoc` calls with `updatedBy: uid` and `updatedAt: serverTimestamp()`; rules validate them. A member may also update their own `team` card (self-editable fields only).
