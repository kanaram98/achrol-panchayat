# 4 · Security rules

Rules are the real enforcement of [roles & permissions](02-roles-permissions.md). The UI and Cloud Functions are not trusted to protect data on their own. Both files live at the repo root and are deployed with `firebase deploy --only firestore:rules,storage`.

Principles:
- **Deny by default.** Anything not matched below is denied.
- **Workflow data is server-only.** Complaints, members, the box, sessions, OTP, counters and activity are written only by Cloud Functions (Admin SDK, which bypasses rules). Rules deny all client writes to them.
- **Permissions are read live** from `members/{uid}` on each request, so revoking access works immediately.
- **Rules are not filters.** A query is rejected unless every document it *could* return is readable. So ward members and staff must query complaints with `where('anonymous', '==', false)` or `where('assigneeUid', '==', myUid)`; see the queries in [doc 5](05-api.md#queries-the-app-runs).

## firestore.rules

```js
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // ---------- helpers ----------
    function signedIn() { return request.auth != null; }
    function memberPath(uid) { return /databases/$(database)/documents/members/$(uid); }
    function me() { return get(memberPath(request.auth.uid)).data; }
    function isMember() {
      return signedIn()
        && exists(memberPath(request.auth.uid))
        && me().active == true;
    }
    function isPradhan() { return isMember() && me().role == 'pradhan'; }
    function can(perm) {
      return isMember() && (me().role == 'pradhan' || me().perms.get(perm, false) == true);
    }
    function canSeeComplaint(c) {
      return isMember()
        && (c.anonymous == false || isPradhan() || c.assigneeUid == request.auth.uid);
    }
    function isContent(col) {        // team has its own block below (people edit their own card)
      return col in ['schemes', 'contacts', 'works', 'gallery', 'services', 'links', 'budgets'];
    }
    function stamped(d) {            // every content write records who and when
      return d.updatedBy == request.auth.uid && d.updatedAt == request.time;
    }
    function validNotice(d) {
      return d.keys().hasOnly(['title', 'body', 'category', 'wards', 'audioPath', 'attachments',
                               'pinned', 'status', 'notify', 'publishedAt', 'expiresAt', 'event', 'source',
                               'createdBy', 'createdAt', 'updatedAt'])
        && d.title.hi is string && d.title.hi.size() > 0 && d.title.hi.size() <= 150
        && d.body.hi is string && d.body.hi.size() <= 5000
        && d.category in ['general', 'gramsabha', 'urgent', 'camp', 'water', 'electricity', 'scheme', 'box']
        && d.wards is list && d.wards.size() <= 50
        && d.status in ['draft', 'published']
        && d.updatedAt == request.time;
    }
    function validTeam(d, id) {
      return d.keys().hasOnly(['group', 'name', 'designation', 'ward', 'phone', 'showPhone', 'address', 'showAddress',
                               'photoPath', 'message', 'hours', 'order', 'memberUid', 'updatedAt', 'updatedBy'])
        && d.group in ['head', 'office', 'ward']
        && d.name.hi is string && d.name.hi.size() > 0 && d.name.hi.size() <= 80
        && d.showPhone is bool && d.showAddress is bool
        && (d.get('address', null) == null || (d.address is string && d.address.size() <= 300))
        && (d.get('message', null) == null || (d.message.hi is string && d.message.hi.size() <= 500))
        && (d.get('hours', null) == null || (d.hours.hi is string && d.hours.hi.size() <= 100))
        // a card can only point at a photo in its own folder
        && (d.get('photoPath', null) == null || d.photoPath.matches('public/team/' + id + '/[^/]+'));
    }
    // What a person may change on their own card. Name, designation, ward, mobile,
    // group, order and the login link stay with the Pradhan.
    function selfEditOnly() {
      return request.resource.data.diff(resource.data).affectedKeys()
        .hasOnly(['photoPath', 'address', 'showAddress', 'showPhone', 'hours', 'message', 'updatedAt', 'updatedBy']);
    }

    // ---------- public settings ----------
    match /settings/box     { allow read: if true;  allow write: if false; }
    match /settings/village { allow read: if true;  allow write: if false; }
    // settings/limits: no rule → denied to all clients

    // ---------- notices ----------
    match /notices/{id} {
      allow read: if resource.data.status == 'published' || can('notices.post');
      allow create: if can('notices.post')
        && request.resource.data.createdBy == request.auth.uid
        && validNotice(request.resource.data);
      allow update: if (isPradhan()
                        || (can('notices.post') && resource.data.createdBy == request.auth.uid))
        && request.resource.data.createdBy == resource.data.createdBy
        && validNotice(request.resource.data);
      allow delete: if isPradhan();
    }

    // ---------- public content ----------
    match /{col}/{id} {
      allow read: if isContent(col);
      allow create, update: if isContent(col) && can('content.edit') && stamped(request.resource.data);
      allow delete: if isContent(col) && isPradhan();
    }

    // ---------- team directory (public cards) ----------
    // A card with memberUid belongs to someone who logs in; upsertMember creates it.
    //   Pradhan: any card, any field.
    //   The person themselves: own card, photo/address/visibility/hours/message only; live at once.
    //   content.edit: cards of people without a login (e.g. Anganwadi worker).
    match /team/{id} {
      allow read: if true;
      allow create: if stamped(request.resource.data) && validTeam(request.resource.data, id)
        && (isPradhan() || (can('content.edit') && request.resource.data.memberUid == null));
      allow update: if stamped(request.resource.data) && validTeam(request.resource.data, id) && (
          isPradhan()
          || (can('content.edit') && resource.data.memberUid == null && request.resource.data.memberUid == null)
          || (isMember() && resource.data.memberUid == request.auth.uid && selfEditOnly()));
      allow delete: if isPradhan();
    }

    // ---------- polls ----------
    match /polls/{id} {
      allow read: if resource.data.status != 'draft' || can('polls.manage');
      allow create, update: if can('polls.manage')
        && request.resource.data.status in ['draft', 'open', 'closed'];
      allow delete: if isPradhan();
      match /results/{doc} { allow read: if true; allow write: if false; }
      match /votes/{v}     { allow read, write: if false; }
    }

    // ---------- complaints (server-written) ----------
    match /complaints/{number} {
      allow read: if canSeeComplaint(resource.data);
      allow write: if false;
      match /notes/{noteId} {
        allow read: if canSeeComplaint(get(/databases/$(database)/documents/complaints/$(number)).data);
        allow write: if false;
      }
    }

    // ---------- team accounts (server-written) ----------
    match /members/{uid} {
      allow read: if isMember();            // names/roles needed for assignee pickers
      allow write: if false;
      match /devices/{d} { allow read, write: if false; }
    }

    // ---------- box sessions ----------
    match /boxSessions/{id} {
      allow read: if isMember();            // counts for the dashboard
      allow write: if false;
      match /{sub}/{doc} { allow read, write: if false; }   // filers, devices: never readable
    }

    // ---------- audit log ----------
    match /activity/{id} {
      allow read: if isPradhan();
      allow write: if false;
    }

    // otp, counters, statusChecks and anything else: no rule → denied
  }
}
```

Notes:
- `match /{col}/{id}` only grants anything when `isContent(col)` is true, so it cannot open up `complaints`, `members` or other collections.
- `get()`/`exists()` on the same member document is counted once per request, so permission checks cost one extra read at most.
- `settings/village` is edited by the developer or through a small Pradhan-only function if the panchayat wants to edit it in the app (**To confirm**).

## storage.rules

```js
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {

    function memberPath() { return /databases/(default)/documents/members/$(request.auth.uid); }
    function m() { return firestore.get(memberPath()).data; }
    function isMember() {
      return request.auth != null && firestore.exists(memberPath()) && m().active == true;
    }
    function isPradhan() { return isMember() && m().role == 'pradhan'; }
    function can(p) { return isMember() && (m().role == 'pradhan' || m().perms.get(p, false) == true); }
    function complaint(n) { return firestore.get(/databases/(default)/documents/complaints/$(n)).data; }
    function canSeeComplaint(n) {
      let c = complaint(n);
      return isMember() && (c.anonymous == false || isPradhan() || c.assigneeUid == request.auth.uid);
    }
    function isImage(mb) {
      return request.resource.contentType.matches('image/(jpeg|png|webp)')
        && request.resource.size < mb * 1024 * 1024;
    }
    function isAudio(mb) {
      return request.resource.contentType.matches('audio/(webm|mp4|mpeg|ogg|aac)')
        && request.resource.size < mb * 1024 * 1024;
    }
    function isPdf(mb) {
      return request.resource.contentType == 'application/pdf'
        && request.resource.size < mb * 1024 * 1024;
    }
    // Same people who may edit the team card (see firestore.rules, team block).
    function canEditTeamPhoto(teamId) {
      let card = firestore.get(/databases/(default)/documents/team/$(teamId)).data;
      return isPradhan()
        || (isMember() && card.memberUid == request.auth.uid)
        || (can('content.edit') && card.memberUid == null);
    }

    // Public media
    match /public/notices/{noticeId}/{file} {
      allow read: if true;
      allow create, update: if can('notices.post') && (isImage(2) || isAudio(5) || isPdf(5));
      allow delete: if isPradhan();
    }
    // Profile photos: always a new file name (the app shrinks them to ~50 KB WebP first);
    // the old file is removed by the onContentWritten trigger.
    match /public/team/{teamId}/{file} {
      allow read: if true;
      allow create: if resource == null        // never overwrite: cached copies must stay correct
        && canEditTeamPhoto(teamId) && isImage(2);
      allow delete: if isPradhan();
    }
    match /public/{section}/{path=**} {
      allow read: if true;
      allow create, update: if section in ['works', 'gallery', 'schemes', 'village']
        && can('content.edit') && isImage(2);
      allow delete: if isPradhan();
    }

    // Complaint media
    match /complaints/{number}/photos/{file} {
      allow read: if canSeeComplaint(number);
      allow write: if false;                 // written by fileComplaint
    }
    match /complaints/{number}/resolution/{file} {
      allow read: if canSeeComplaint(number);
      allow create: if isMember()
        && (isPradhan() || complaint(number).assigneeUid == request.auth.uid)
        && isImage(2);
      allow delete: if isPradhan();
    }
  }
}
```

## Rules tests (must pass before every deploy)

Run with the emulator: `npm --prefix functions run test:rules`. Each line is one test.

**Public / villager (not signed in)**
- ✅ can read `settings/box`, published notices, schemes, contacts, team, works, gallery, open polls, poll results
- ❌ cannot read a draft notice
- ❌ cannot read or write any complaint, note, member, box session, OTP, counter, activity
- ❌ cannot write any notice or content
- ❌ cannot read complaint photos; ✅ can read `public/**` media

**Ward member (role `ward`, no extra permissions)**
- ✅ can list complaints with `where('anonymous','==',false)`
- ✅ can read an anonymous complaint assigned to them, and its notes and photos
- ❌ query without the `anonymous` filter is rejected
- ❌ cannot read an anonymous complaint assigned to someone else, or unassigned
- ❌ cannot write any complaint directly
- ✅ can upload a resolution photo to a complaint assigned to them; ❌ to any other complaint
- ❌ cannot create a notice or edit a scheme
- ❌ cannot read `activity`
- ❌ once `active=false`, can read nothing staff-only

**Staff with `notices.post`**
- ✅ can create a notice with `createdBy` = self; ❌ with someone else's uid
- ✅ can edit own notice; ❌ can edit another member's notice
- ❌ cannot delete any notice
- ❌ notice with a 200-char title, unknown category or extra field is rejected
- ✅ can upload notice audio ≤ 5 MB; ❌ 6 MB audio; ❌ `.exe` file

**Staff with `content.edit`**
- ✅ can create/update schemes, contacts, works, gallery with correct `updatedBy`/`updatedAt`
- ✅ can edit a team card without a login (`memberUid == null`); ❌ a member's own card; ❌ set `memberUid`
- ❌ cannot delete them
- ❌ cannot write `complaints` via the `/{col}/{id}` wildcard

**Team cards (any member, on their own card)**
- ✅ can change photo, address, show/hide number and address, hours and message on the card whose `memberUid` is their uid
- ❌ cannot change their own name, designation, ward or mobile
- ❌ cannot edit another person's card
- ❌ cannot point `photoPath` outside `public/team/{their card}/`
- ❌ address over 300 characters, or an edit without `updatedBy`/`updatedAt`, is rejected
- ❌ once `active=false`, cannot edit their card
- ✅ can upload a new image ≤ 2 MB to `public/team/{their card}/`; ❌ another card's folder; ❌ a non-image; ❌ overwrite an existing file; ❌ delete

**Pradhan**
- ✅ can edit any team card, any field, and upload any card's photo
- ✅ can read every complaint including unassigned anonymous ones
- ✅ can delete notices and content, read `activity`
- ❌ still cannot write complaints or members directly (must use functions)
