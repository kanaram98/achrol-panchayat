# Technical documentation · e-Panchayat Achrol

These docs describe how the e-Panchayat Achrol PWA is built and run: architecture, roles, database, security rules, APIs, login and notifications, running cost and operations. They are written for whoever builds, reviews or maintains the app.

> **Status:** design stage. The app is not built yet; these docs are the agreed plan for Phase 2 (Firebase). Where a value still needs the panchayat's confirmation, the doc says **To confirm**.

| # | Doc | Read it for |
|---|---|---|
| 1 | [Architecture](01-architecture.md) | Stack, components, environments, repo layout |
| 2 | [Roles & permissions](02-roles-permissions.md) | Who can see and change what; how the Pradhan grants access |
| 3 | [Database schema](03-database-schema.md) | Every Firestore collection and Storage path, indexes, data retention |
| 4 | [Security rules](04-security-rules.md) | `firestore.rules` and `storage.rules`, with the test cases they must pass |
| 5 | [API](05-api.md) | Cloud Functions (inputs, outputs, errors) and the queries the app runs |
| 6 | [Login, OTP & notifications](06-auth-otp-notifications.md) | WhatsApp OTP, anonymous complaints, abuse limits, push notifications |
| 7 | [Running cost](07-running-cost.md) | Free quotas, monthly estimate, budget alerts |
| 8 | [Deployment & operations](08-deployment-operations.md) | Setup, secrets, deploys, backups, monitoring, handover |

## Decisions these docs are built on

| Topic | Decision |
|---|---|
| Control | The **Pradhan** has full control. Only the Pradhan can delete, manage members and grant permissions. |
| Staff | The Pradhan grants individual permissions (post notices, open the box, edit content…) to one or more staff. |
| Ward members | See all named complaints and who they're assigned to; update only the ones assigned to them. |
| Villagers | No account. Read everything public; file a complaint only while the complaint box is open; get a complaint number; check its status (not notes) with that number + the last 4 digits of the mobile. |
| Complaint box | Opened and closed manually by the Pradhan or a permitted person (e.g. weekly). |
| Limit | One complaint per mobile number per box opening. |
| OTP | Sent on **WhatsApp** (Meta WhatsApp Cloud API), for villagers and staff. Firebase SMS OTP was rejected as too expensive (~₹6 each). |
| No WhatsApp | A villager without WhatsApp can still file a **named** complaint; it is marked *not verified* and the ward member calls back before acting. |
| Anonymous | Optional. Still OTP-verified; the number is never stored, only a keyed hash for the one-per-number rule. Visible to the Pradhan only until assigned. |
| Escalation | The complaint page points to **Rajasthan Sampark, helpline 181**, for complaints about the Pradhan or the panchayat itself. |
| Scope | Achrol only (single panchayat, one Firebase project for production). |
| Data | Dummy data until go-live; no Aadhaar or bank details are ever collected. |

## Glossary

| Term | Meaning |
|---|---|
| Pradhan | Head of the gram panchayat (officially the *Sarpanch* in Rajasthan). Role key `pradhan`. |
| Ward member | वार्ड पंच, elected member for one ward. Role key `ward`. |
| Permitted staff | Anyone the Pradhan has given one or more permissions, e.g. the secretary or a computer operator. Role key `staff`. |
| Box session | One opening of the complaint box, from "open" to "close". The one-complaint limit resets each session. |
| `phoneKey` | HMAC-SHA256 of a mobile number with a server-only secret. Lets the server recognise a repeat number without storing the number. |
| Filing ticket | A short-lived signed token the server gives a villager after OTP, needed to submit a complaint. |
| Callable | A Firebase Cloud Function the app calls directly (`httpsCallable`). |
