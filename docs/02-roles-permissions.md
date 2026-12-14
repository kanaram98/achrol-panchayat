# 2 · Roles & permissions

## Roles

| Role | Key | Login | Who |
|---|---|---|---|
| Pradhan | `pradhan` | Mobile + WhatsApp OTP | Exactly **one** active Pradhan at a time |
| Permitted staff | `staff` | Mobile + WhatsApp OTP | Secretary, computer operator, Up-Sarpanch… anyone the Pradhan adds |
| Ward member | `ward` | Mobile + WhatsApp OTP | One or more per ward; has a `ward` number |
| Villager | — | **No login** | Everyone else |

A staff account exists only if the Pradhan added that mobile number to `members`. Logging in with any other number is refused (`not-a-member`).

## Permissions the Pradhan can grant

Stored per member as `members/{uid}.perms`, a map of `permission → true`. The Pradhan implicitly has every permission. Any permission can be given to a `staff` **or** a `ward` member, and to as many people as the Pradhan wants.

| Permission | Allows |
|---|---|
| `notices.post` | Create and edit own notices (incl. audio), send them as push notifications |
| `box.control` | Open and close the complaint box |
| `complaints.assign` | Assign and reassign named complaints, reject complaints |
| `content.edit` | Edit schemes, contacts, gallery, village info, and team cards of people **without** a login |
| `works.manage` | Development works: add and update works (stage, progress, photos, contractor, linked complaints), add payments, show or hide a work from villagers. Removing a payment or a work stays with the Pradhan. |
| `budget.manage` | Panchayat budget: add money received and other spending (honorarium, power bill, repairs, office), MGNREGA person-days, show or hide the year's budget. Removing an entry stays with the Pradhan. |
| `polls.manage` | Create, open and close polls |
| `reports.view` | Complaints dashboard (counts incl. anonymous complaints, without their details) and Gram Sabha report export |
| `families.manage` | Village register: ward details, add and edit families (survey). Panchayat only: villagers never see it. Deleting a family stays with the Pradhan. |

**Dashboards.** Each tab opens for the members who hold its permission: complaints for `reports.view`; works & budget for `works.manage` or `budget.manage` (monthly other spending only with `budget.manage`); village & families and scheme gaps for `families.manage`. The summary tab shows only the numbers and charts of the tabs the member can open. Members with none of these have no dashboard.

**Never grantable (Pradhan only):**
- delete anything (complaints, notices, content, media, members)
- add, edit, deactivate or remove members; grant or revoke permissions
- see **anonymous** complaints that are not yet assigned; assign anonymous complaints
- read the activity log
- hand over the Pradhan role (`transferPradhan`)

## What each role can do

✅ = yes · 🔸 = only with that permission · ❌ = no

| Action | Pradhan | Staff | Ward member | Villager |
|---|---|---|---|---|
| Read notices, schemes, contacts, team, works, gallery | ✅ | ✅ | ✅ | ✅ |
| File a complaint (box open) | ✅ | ✅ | ✅ | ✅ |
| Check a complaint's status (number + last 4 digits of the mobile; no notes) | ✅ | ✅ | ✅ | ✅ |
| See named complaints + assignee | ✅ | ✅ | ✅ | ❌ |
| See anonymous complaints | ✅ all | only if assigned to them | only if assigned to them | ❌ |
| See complainant name & mobile (named complaints) | ✅ | ✅ | ✅ | ❌ |
| Add internal note | ✅ any | on complaints assigned to them | on complaints assigned to them | ❌ |
| Assign / reassign complaint | ✅ | 🔸 `complaints.assign` (named only) | 🔸 `complaints.assign` (named only) | ❌ |
| Update status (in progress / resolved) | ✅ any | assigned to them | assigned to them | ❌ |
| Reject or reopen a complaint | ✅ | 🔸 `complaints.assign` | 🔸 `complaints.assign` | ❌ |
| Delete a complaint | ✅ | ❌ | ❌ | ❌ |
| Open / close the complaint box | ✅ | 🔸 `box.control` | 🔸 `box.control` | ❌ |
| Post / edit notices | ✅ any | 🔸 own only | 🔸 own only | ❌ |
| Edit content (schemes, gallery…) | ✅ | 🔸 `content.edit` | 🔸 `content.edit` | ❌ |
| Development works and payments | ✅ | 🔸 `works.manage` | 🔸 `works.manage` | See visible works: totals only, no payee names |
| Budget entries | ✅ | 🔸 `budget.manage` | 🔸 `budget.manage` | See the visible year's totals only |
| Remove a work payment, a budget entry or a work | ✅ | ❌ | ❌ | ❌ |
| Edit **own** team card: photo, address, show/hide number and address, meeting hours, message | ✅ | ✅ | ✅ | ❌ |
| Edit anyone's team card (incl. name, designation, ward, mobile) | ✅ | ❌ | ❌ | ❌ |
| Manage polls | ✅ | 🔸 `polls.manage` | 🔸 `polls.manage` | Vote |
| Dashboard & reports | ✅ | 🔸 per dashboard | 🔸 per dashboard | ❌ |
| Manage members & permissions | ✅ | ❌ | ❌ | ❌ |
| Activity log | ✅ | ❌ | ❌ | ❌ |
| Delete anything | ✅ | ❌ | ❌ | ❌ |

## How it is enforced

| Layer | What it does |
|---|---|
| **`members/{uid}` document** | Single source of truth: `role`, `ward`, `perms`, `active`. Security rules and functions read it on every request, so a change (grant, revoke, deactivate) takes effect **immediately**; no waiting for tokens to refresh. |
| **Firestore & Storage rules** | Enforce read access and every direct write (see [doc 4](04-security-rules.md)). |
| **Cloud Functions** | Re-check the caller's role/permissions before every workflow action (see [doc 5](05-api.md)). |
| **UI** | Hides what a role can't do. This is convenience only; it is never relied on for security. |

Custom auth claims are **not** used for permissions. They would need up to an hour to refresh, and a revoked person could keep acting until then.

## Life of a member account

1. **Add:** the Pradhan enters name, mobile, role, ward, designation and permissions → `upsertMember`. This creates their login and their public card on the Team page. The member can log in at once.
2. **First login:** the member enters their mobile → OTP on WhatsApp → `verifyOtp` signs them in. They stay signed in on that phone.
3. **Own profile:** under **मेरी प्रोफ़ाइल** (My profile) they add a photo (camera or gallery) and address, choose whether their number and address are public, and set meeting hours and a short message. Changes go live at once and are logged.
4. **Change permissions:** `upsertMember` again; effective on their next action.
5. **Deactivate** (e.g. on leave): `setMemberActive(false)` sets `active=false` and revokes their sessions. Their past notes and assignments stay; the Pradhan should reassign their open complaints. Their team card stays visible but they can no longer edit it.
6. **Remove:** `deleteMember`. Only allowed when they have no open assigned complaints. Their team card and photo are removed too.
7. **New Pradhan after elections:** the current Pradhan runs `transferPradhan` (requires a fresh OTP). The old Pradhan becomes `staff` with no permissions, or is deactivated, and the top (`head`) card on the Team page moves to the new Pradhan. If the old Pradhan is unavailable, the developer runs the `set-pradhan` admin script with a written request from the panchayat secretary (see [doc 8](08-deployment-operations.md)).

## Audit

Every workflow action and every content edit writes an entry to `activity` (who, what, when, which record). Content edits are captured by Firestore triggers with auth context, so a client cannot skip logging. Only the Pradhan can read the log.
