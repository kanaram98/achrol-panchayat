# 7 · Running cost

Monthly cost of running the app for Achrol. The development fee and support contract are **not** in this repo.

> Prices are from provider pages as of December 2026, converted at about ₹86 = $1. Providers change prices; check the official pricing pages before quoting anyone.

## Assumptions

| Item | Assumption |
|---|---|
| Active villagers | ~300 people open the app on a given day |
| Staff | ~15 members |
| Complaint box | Opens weekly; ~20 complaints each time, up to 3 photos each |
| OTP | ~90 villager + ~30 staff = **~120 WhatsApp OTPs a month** |
| Media | ~2–5 GB of photos and audio after the first year |

## Firebase free quotas (Blaze plan)

| Service | Free each day / month | Achrol estimate | Within free? |
|---|---|---|---|
| Firestore reads | 50,000 / day | ~15,000 / day (offline cache cuts repeats) | ✅ |
| Firestore writes | 20,000 / day | < 1,000 / day | ✅ |
| Firestore storage | 1 GiB | < 100 MB | ✅ |
| Cloud Functions | 2 M calls / month, 400,000 GB-s, 200,000 CPU-s | < 10,000 calls | ✅ |
| Hosting | 10 GB stored, 360 MB / day transfer | App ~2 MB, cached after the first visit | ✅ |
| Cloud Messaging | Unlimited, free | — | ✅ |
| App Check (reCAPTCHA Enterprise) | 10,000 checks / month | A few thousand | ✅ |
| Secret Manager | 6 active secret versions, 10,000 accesses / month | 6 secrets | ✅ |
| Cloud Scheduler | 3 jobs per billing account | 2 jobs | ✅ |

**Cloud Storage:** the free storage tier only applies to buckets in some US regions. Our bucket is in Mumbai (`asia-south1`) for speed, so it is billed from the first GB. At village scale that is still only a few rupees a month.

## Monthly estimate

| Item | ₹ / month |
|---|---|
| Firestore, Functions, Hosting, FCM, App Check, Secrets | 0 |
| Cloud Storage (2–5 GB + downloads by staff) | 10–40 |
| Function container images (Artifact Registry; cleanup policy on) | 0–40 |
| Firestore daily backups (7 days kept) | 5–20 |
| WhatsApp OTP (120 × ~₹0.136 incl. GST) | ~16 |
| **Total** | **~₹30–120** |

Plus, outside Firebase:

| Item | Cost |
|---|---|
| WhatsApp number upkeep | ₹0 with the panchayat office landline; otherwise the cheapest validity recharge for a dedicated SIM |
| Custom domain (optional, e.g. `.in`) | ~₹800–1,000 a year |
| Play Store listing (optional, not planned) | $25 one-time |

## What could raise the bill, and the guard against it

| Risk | Guard |
|---|---|
| Bot requesting OTPs to random numbers | App Check on every callable; OTP only while the box is open; per-number and per-device limits; app-wide daily cap (default 300 ≈ ₹41/day worst case) |
| A loop of function calls or writes | Budget alert; function `maxInstances` set low (e.g. 5) |
| Large uploads | Client compression; rules cap images at 2 MB and audio at 5 MB; max 3 photos per complaint |
| Many listeners re-reading data | Offline cache, `limit()` on every list, counts via aggregation queries |

## Budget alerts

| Where | Setting |
|---|---|
| Google Cloud Billing → Budgets | Budget **₹500/month** for the production project; email alerts at 50%, 90%, 100% to the developer and the panchayat account |
| Meta Business → Billing | Monthly spending limit (e.g. ₹200) on the WhatsApp account |
| App | `settings/limits.otpDailyCap` |

A budget alert only emails; it does not stop spending. The hard limits are the OTP cap and function `maxInstances`.

## Compared with the alternatives we considered

| OTP option | Per OTP | Setup | ~Year 1 for Achrol |
|---|---|---|---|
| **WhatsApp Cloud API (chosen)** | ~₹0.14 | Free; a number + Meta verification | ~₹200 + number upkeep |
| Indian SMS gateway (MSG91 etc.) | ~₹0.18–0.30 | DLT registration ~₹5,900 | ~₹6,300 |
| Firebase phone auth (SMS) | ~₹6 | None | ~₹8,600 |

If many villagers turn out not to have WhatsApp, an SMS gateway can be added as a fallback later; the OTP code is isolated in `functions/src/otp/` so only the sender changes.
