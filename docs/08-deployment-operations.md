# 8 · Deployment & operations

## Accounts and ownership

| Account | Owned by | Purpose |
|---|---|---|
| Google account for production | **The panchayat** (a dedicated Gmail created for the app) | Owns the production Firebase project and its data |
| Developer Google account | Developer | Owner on both projects; owns the dev project |
| Billing account | As agreed in the service agreement | Card linked to the production project (Blaze) |
| Meta Business account | The panchayat, developer as admin | WhatsApp number and OTP template |
| GitHub repo | Developer | Code; no secrets in the repo |
| Domain (optional) | The panchayat | Custom URL |

Two Owners on production (panchayat + developer) means the panchayat never loses access to its data, and the developer can still maintain it.

## First-time setup

1. Create Firebase projects `achrol-panchayat-dev` and `achrol-panchayat`; upgrade production to **Blaze**.
2. Create Firestore (Native) in **`asia-south1`**. This cannot be changed later.
3. Enable Authentication (no providers needed; custom tokens), Storage (bucket in `asia-south1`), Cloud Messaging (generate the Web Push **VAPID** key), App Check (reCAPTCHA Enterprise site key).
4. Set the TTL policy: collection group `otp`, field `expiresAt`.
5. Set secrets:
   ```sh
   firebase functions:secrets:set WHATSAPP_TOKEN
   firebase functions:secrets:set WHATSAPP_PHONE_NUMBER_ID
   firebase functions:secrets:set WHATSAPP_APP_SECRET     # webhook signature (optional)
   firebase functions:secrets:set PHONE_HMAC_KEY          # 32 random bytes, never rotate casually
   firebase functions:secrets:set OTP_PEPPER              # 32 random bytes
   firebase functions:secrets:set TICKET_KEY              # 32 random bytes
   ```
   Generate random values with `openssl rand -base64 32`. Store a copy of `PHONE_HMAC_KEY` offline; if it is lost, the one-per-number check only resets, but keep it stable anyway.
6. Write `settings/limits`, `settings/village`, `settings/box` (`isOpen: false`).
7. Create the first Pradhan: `npm --prefix functions run script:set-pradhan -- --project achrol-panchayat --phone +91XXXXXXXXXX --name "…"`.
8. Deploy (below), then set a **budget alert** ([doc 7](07-running-cost.md#budget-alerts)) and **Firestore backups**:
   ```sh
   gcloud firestore backups schedules create --database='(default)' \
     --recurrence=daily --retention=7d --project=achrol-panchayat
   ```
9. Artifact Registry: accept the cleanup policy that `firebase deploy` offers for function images.

App config (`app/.env.production`, not secret but not committed with real keys if preferred):
```
VITE_FIREBASE_API_KEY=…
VITE_FIREBASE_PROJECT_ID=achrol-panchayat
VITE_FIREBASE_APP_ID=…
VITE_FIREBASE_MESSAGING_SENDER_ID=…
VITE_FCM_VAPID_KEY=…
VITE_APPCHECK_SITE_KEY=…
```

## Local development

```sh
npm install                       # root workspace: app + functions
firebase emulators:start          # Auth, Firestore, Functions, Storage, Hosting
npm --prefix functions run seed   # dummy data into the emulator
npm --prefix app run dev          # Vite dev server, connects to emulators
```

In the emulator, OTPs are printed to the Functions log (`OTP_SENDER=log`), so no WhatsApp messages are sent.

## Deploying

| Step | Command |
|---|---|
| Run tests (rules + functions) | `npm test` |
| Deploy to dev | `firebase deploy -P dev` |
| Check on a real cheap Android phone | Login, file complaint (named + anonymous), push, offline |
| Deploy to production | `firebase deploy -P prod --only hosting,functions,firestore:rules,firestore:indexes,storage` |

Release checklist:
- [ ] Rules tests pass
- [ ] Tested on dev with the WhatsApp test number
- [ ] Indexes deployed before the code that needs them
- [ ] Service worker version bumped (users get the update on next open)
- [ ] Note the release in `CHANGELOG.md`

A GitHub Actions workflow that deploys `main` to dev automatically is optional; production deploys stay manual.

## Backups and restore

| What | How | Kept |
|---|---|---|
| Firestore | Managed daily backup schedule | 7 days |
| Firestore (yearly archive) | `gcloud firestore export` to a bucket before yearly deletion of old complaints | As the panchayat decides |
| Storage (photos, audio) | Not backed up by default; optional monthly `gsutil rsync` to a second bucket | — |
| Code | GitHub | — |

Restore: `gcloud firestore databases restore` into a **new** database, check it, then switch. Practise once before go-live.

## Monitoring

| Watch | Where | Action |
|---|---|---|
| Function errors | Cloud Logging alert on `severity>=ERROR` → email | Investigate within a day |
| OTPs sent today | `otp` sends counter / Meta dashboard | If near the cap, check for abuse; close the box if needed |
| WhatsApp delivery failures | `whatsappWebhook` counter (optional) | Many failures → template or number problem |
| Bill | Budget alert emails | Check usage in the console |

## Routine tasks

| When | Task |
|---|---|
| Each box session | Pradhan / permitted staff open and close the box (in the app) |
| Monthly | Check bill, function errors, OTP volume |
| Yearly | Renew domain; review Graph API version; export and delete complaints older than the retention period; review member list with the Pradhan |
| After panchayat elections | `transferPradhan`; update `team`, ward members, permissions |

## Changing the Pradhan without the old Pradhan

If the old Pradhan is unavailable, the developer runs:
```sh
npm --prefix functions run script:set-pradhan -- --project achrol-panchayat --uid <newUid>
```
Only on a **written request from the panchayat secretary**, recorded in `activity` with the request reference.

## Incident playbook

| Problem | First steps |
|---|---|
| OTP spam / bill spike | Lower `settings/limits.otpDailyCap` to 0 (stops all OTP), close the box, check App Check metrics, then restore |
| WhatsApp OTP not arriving | Check Meta status and template status; check `WHATSAPP_TOKEN` validity; the named-complaint fallback keeps filing working |
| Staff member's phone lost | Pradhan deactivates the member (revokes sessions), reactivates after they get a new phone |
| Wrong data published | Pradhan edits or deletes; activity log shows who changed it |
| Rules deployed wrong | Redeploy the previous `firestore.rules` from git |

## Handover

At go-live the panchayat receives:
- the production project under its own Google account (developer stays as co-owner while support continues)
- a one-page staff guide in Hindi (login, box, assigning, resolving, notices) and the phone battery settings
- the list of who has which permission
- these docs and the repo link
