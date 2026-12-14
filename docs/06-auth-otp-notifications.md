# 6 · Login, OTP & notifications

## WhatsApp OTP

OTP codes are sent through Meta's **WhatsApp Cloud API** using an **authentication template**. That is Meta's message category for one-time codes, and it's the cheapest one: about ₹0.115 + GST per message in India at the time of writing; check [doc 7](07-running-cost.md).

### Setup (one-time)

| Step | Notes |
|---|---|
| Meta Business account + WhatsApp Business app in Meta for Developers | Free |
| A dedicated phone number | Must **not** be active on the normal WhatsApp app. A panchayat office landline works (Meta verifies it by voice call). A new SIM also works but must be kept recharged, or the telco may recycle the number. |
| Business verification | Needs a document (e.g. GST, Udyam or an official letter). Before verification Meta limits how many people can be messaged per day; that limit is well above Achrol's needs, but confirm the current number on Meta's site. |
| Authentication template | Name `achrol_otp`, language Hindi (`hi`) and English (`en`), body is Meta's fixed text "{{1}} is your verification code", with the security disclaimer and "expires in 5 minutes" footer, plus a **copy code** button |
| Permanent access token | From a system user in Business Manager; stored in Secret Manager as `WHATSAPP_TOKEN` |
| Payment method | Card on the Meta business account; set a monthly spending limit |

### Sending

```http
POST https://graph.facebook.com/{API_VERSION}/{WHATSAPP_PHONE_NUMBER_ID}/messages
Authorization: Bearer {WHATSAPP_TOKEN}
Content-Type: application/json

{
  "messaging_product": "whatsapp",
  "to": "919000000012",
  "type": "template",
  "template": {
    "name": "achrol_otp",
    "language": { "code": "hi" },
    "components": [
      { "type": "body",   "parameters": [ { "type": "text", "text": "482113" } ] },
      { "type": "button", "sub_type": "url", "index": "0",
        "parameters": [ { "type": "text", "text": "482113" } ] }
    ]
  }
}
```

Pin `API_VERSION` in config and review it yearly; Meta retires old Graph API versions.

In the emulator and the dev project, a stub sender logs the code instead of calling Meta (`OTP_SENDER=log`).

### Code handling

- 6 digits from `crypto.randomInt`, valid 5 minutes, max 5 wrong tries per code.
- Only `HMAC(OTP_PEPPER, code + phoneKey)` is stored, never the code itself.
- Resend after 30 s; max 5 sends per number per day and 5 per device per day.
- App-wide daily cap (default 300) so a bot can never run up a large bill.
- OTP for complaints is only sent **while the box is open**.

## Villager verification flow

```
Complaint page (box open)
 ├─ [ ] अपना नाम गुप्त रखें        ← anonymous switch
 ├─ Mobile number → "WhatsApp पर कोड भेजें"
 │    └─ already filed this session? → stop here, show "already filed" screen
 ├─ Enter code → verified ✓ (ticket valid 30 min)
 └─ Name (if not anonymous), ward, category, details, photos → submit → complaint number
```

### No WhatsApp? (named complaints only)

If the code doesn't arrive, after 60 seconds the screen offers **"WhatsApp नहीं है? बिना कोड के दर्ज करें"** (no WhatsApp? file without a code):
- allowed only for **named** complaints; anonymous complaints always need the code
- the complaint is saved with `verified: false` and shows a **"सत्यापित नहीं"** (not verified) badge to the team
- the ward member should call the number before acting on it
- the one-per-number rule still applies, plus one unverified complaint per phone per session

## Anonymous complaints

| Topic | Rule |
|---|---|
| Who can choose it | Any villager filing a complaint |
| Verification | OTP **required** |
| What is stored | No name, no phone. Only the `phoneKey` (keyed hash) in `boxSessions/{id}/filers/`, deleted 30 days after the box closes |
| One per number | Works as for named complaints, using `phoneKey` |
| Status check | With the complaint number and the last 4 digits of the mobile. The app sends the verified number once while filing; the server checks it against the ticket, keeps only `statusKey` (a keyed hash of number + last 4 digits) and discards the number |
| Who sees it | **Pradhan only** until assigned; after assignment, the Pradhan and the assignee. Other staff and ward members never see it (rules-enforced). |
| Who can assign it | Pradhan only |
| Photos | Re-encoded on the server; EXIF and GPS location removed |
| Location pin | The "use my location" button is hidden in anonymous mode |
| Notifications & logs | Never include a name or number; function logs never print the phone number |
| Form hint | "पूरी जानकारी लिखें — आपसे संपर्क नहीं हो पाएगा" (write full details; you can't be contacted) |
| Escalation | Complaint page footer: "प्रधान या पंचायत के बारे में शिकायत? राजस्थान संपर्क हेल्पलाइन **181**" |

**Why the hash is safe:** there are only about 4 billion possible Indian mobile numbers (10 digits starting with 6–9). A computer can hash all of them quickly, so a plain SHA-256 hash could be reversed by trying them all. `phoneKey` uses HMAC with `PHONE_HMAC_KEY`, a secret held only in Secret Manager and readable only by Cloud Functions. Someone with database access but not the key cannot turn a `phoneKey` back into a number. A person with project Owner rights could read the secret, so only the developer and the panchayat's own account hold Owner.

**Privacy notice shown on the form** (required consent text under India's DPDP Act, 2023; **To confirm** wording with the panchayat):
> आपका मोबाइल नंबर केवल सत्यापन और शिकायत से जुड़े संपर्क के लिए उपयोग होगा। गुप्त शिकायत में आपका नाम और नंबर सहेजा नहीं जाता।
> (Your mobile number is used only for verification and contact about this complaint. For anonymous complaints, your name and number are not saved.)

## Staff login

1. Staff login page: mobile number → `requestOtp(purpose: 'staff')`. Only numbers in `members` (active) get a code.
2. Code → `verifyOtp` → custom token → `signInWithCustomToken`.
3. The session persists on that device (Firebase Auth uses IndexedDB). Staff need a new code only on a new phone, after logging out, or after being deactivated and reactivated.
4. "Log out of all devices" for the Pradhan: `setMemberActive` off/on, or a future `revokeSessions` function.

Sensitive actions (`transferPradhan`) require a sign-in within the last 5 minutes (`auth_time` claim).

## App Check

App Check (reCAPTCHA Enterprise provider) is **enforced on all callables**, so only the real app can call them. This blocks scripts that try to send OTPs to random numbers. The dev project uses the App Check debug token.

---

## Push notifications

Firebase Cloud Messaging through the app's service worker. Works when the app is closed and the phone is locked. No refresh is needed. On screen, Firestore real-time listeners update lists instantly.

### Asking permission

The app never shows the browser prompt on first open. On the second visit (and any time from More → "सूचना सेटिंग") it shows a Hindi popup (prototype screen 25): what the notifications are for (box opening, urgent notices, Gram Sabha and camps), an optional ward choice, and **"हां, सूचना चाहिए"** (yes, notify me) / "अभी नहीं" (not now). Only that tap triggers `Notification.requestPermission()`; on "granted" the app calls `registerDevice` with the chosen ward. No mobile number is asked.

### Topics and recipients

| Recipient | How |
|---|---|
| All villagers | Topic `all` |
| One ward | Topic `ward-{n}` (a condition can combine up to 5 topics; more wards → several sends) |
| A staff member | Their tokens in `members/{uid}/devices` |

### Events

| Event | To | Title / body (Hindi) | Opens |
|---|---|---|---|
| Box opened | `all` | शिकायत पेटी खुल गई है / आज शाम 5 बजे तक शिकायत दर्ज करें | Complaint page |
| Box closes in 1 hour | `all` | शिकायत पेटी 1 घंटे में बंद होगी | Complaint page |
| Notice published (notify on) | `all` or wards | Notice title / first line | Notice |
| Urgent notice | `all` or wards, high priority | ⚠️ + title | Notice |
| New complaint | Pradhan + `complaints.assign` holders (anonymous → Pradhan) | नई शिकायत · वार्ड 5 · पानी | Complaint |
| Complaint assigned | Assignee | आपको नई शिकायत सौंपी गई / ACH-2026-0042 · हैंडपंप खराब | Complaint |
| Complaint resolved / updated by assignee | Pradhan | शिकायत हल हुई / ACH-… | Complaint |

Payload: `webpush.notification` (title, body, icon, badge, `tag` for de-duplication) and `webpush.fcmOptions.link` (deep link). Invalid tokens (`messaging/registration-token-not-registered`) are deleted when a send fails.

### Limits to know

| Situation | Behaviour |
|---|---|
| Android, Chrome | ✅ Works when closed or locked |
| iPhone | ✅ Only iOS 16.4+ **and** the app added to the Home Screen |
| Permission denied | No push; the app still shows a badge and live lists when opened |
| Xiaomi / Vivo / Oppo / Realme battery saving | Can delay messages. The staff guide includes "allow Chrome to run in background". |
| Staff miss a push | The staff panel shows an unread count of assigned complaints, so nothing is lost |
