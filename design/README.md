# Design prototype: e-Panchayat Achrol

These are clickable HTML mock-ups of every screen in the app, rendered as PNG images at phone size (390px) and desktop size (1440px).
The same responsive page produces both layouts:
- **Phones:** a bottom tab bar.
- **Desktop:** a top navigation bar and two-column layouts.

> **All names, phone numbers, amounts and statistics are dummy data.** The only real details are the national helpline numbers (112, 108, 101, 1098, 181, 1912, the Kisan Call Centre) and scheme facts in general terms. Verify everything with the panchayat before the real app goes live.

## All screens at a glance

![Mobile screens](screenshots/overview-mobile.png)

![Desktop screens](screenshots/overview-desktop.png)

## Screen list

### Villager app (public)

| # | Screen | English | Mobile | Desktop | Prototype |
|---|---|---|---|---|---|
| 01 | **होम** | Home (complaint box status) | [mobile](screenshots/mobile/01-home.png) | [desktop](screenshots/desktop/01-home.png) | [HTML](prototype/index.html) |
| 02 | **होम (अंग्रेज़ी)** | Home (English toggle) | [mobile](screenshots/mobile/02-home-english.png) | [desktop](screenshots/desktop/02-home-english.png) | [HTML](prototype/home-en.html) |
| 03 | **सभी सेवाएं** | All services menu | [mobile](screenshots/mobile/03-more-menu.png) | [desktop](screenshots/desktop/03-more-menu.png) | [HTML](prototype/more.html) |
| 04 | **सूचना पट्ट** | Notice board | [mobile](screenshots/mobile/04-notices.png) | [desktop](screenshots/desktop/04-notices.png) | [HTML](prototype/notices.html) |
| 05 | **सूचना विवरण** | Notice detail (audio + share) | [mobile](screenshots/mobile/05-notice-detail.png) | [desktop](screenshots/desktop/05-notice-detail.png) | [HTML](prototype/notice-detail.html) |
| 06 | **सरकारी योजनाएं** | Government schemes (offline state) | [mobile](screenshots/mobile/06-schemes.png) | [desktop](screenshots/desktop/06-schemes.png) | [HTML](prototype/schemes.html) |
| 07 | **योजना विवरण** | Scheme detail | [mobile](screenshots/mobile/07-scheme-detail.png) | [desktop](screenshots/desktop/07-scheme-detail.png) | [HTML](prototype/scheme-detail.html) |
| 08 | **शिकायत: मोबाइल नंबर** | Complaint step 1: mobile number, anonymous switch, 181 | [mobile](screenshots/mobile/08-complaint-mobile.png) | [desktop](screenshots/desktop/08-complaint-mobile.png) | [HTML](prototype/complaint.html) |
| 09 | **शिकायत: WhatsApp कोड** | Complaint step 2: WhatsApp code | [mobile](screenshots/mobile/09-complaint-code.png) | [desktop](screenshots/desktop/09-complaint-code.png) | [HTML](prototype/complaint-otp.html) |
| 10 | **कोड नहीं मिला** | Code not received: resend, change number, no-WhatsApp option | [mobile](screenshots/mobile/10-complaint-code-help.png) | [desktop](screenshots/desktop/10-complaint-code-help.png) | [HTML](prototype/complaint-otp-help.html) |
| 11 | **शिकायत: विवरण** | Complaint step 3: details (named, verified) | [mobile](screenshots/mobile/11-complaint-form.png) | [desktop](screenshots/desktop/11-complaint-form.png) | [HTML](prototype/complaint-form.html) |
| 12 | **गुप्त शिकायत** | Complaint step 3: anonymous | [mobile](screenshots/mobile/12-complaint-anonymous.png) | [desktop](screenshots/desktop/12-complaint-anonymous.png) | [HTML](prototype/complaint-anon.html) |
| 13 | **शिकायत प्राप्त हुई** | Complaint received (number only) | [mobile](screenshots/mobile/13-complaint-received.png) | [desktop](screenshots/desktop/13-complaint-received.png) | [HTML](prototype/complaint-done.html) |
| 14 | **शिकायत पहले से दर्ज** | One complaint per number reached | [mobile](screenshots/mobile/14-complaint-already-filed.png) | [desktop](screenshots/desktop/14-complaint-already-filed.png) | [HTML](prototype/complaint-limit.html) |
| 15 | **शिकायत पेटी बंद** | Complaint box closed | [mobile](screenshots/mobile/15-complaint-box-closed.png) | [desktop](screenshots/desktop/15-complaint-box-closed.png) | [HTML](prototype/complaint-closed.html) |
| 16 | **पंचायत टीम** | Panchayat team | [mobile](screenshots/mobile/16-panchayat-team.png) | [desktop](screenshots/desktop/16-panchayat-team.png) | [HTML](prototype/team.html) |
| 17 | **सदस्य की जानकारी** | Team member details (popup) | [mobile](screenshots/mobile/17-team-member-details.png) | [desktop](screenshots/desktop/17-team-member-details.png) | [HTML](prototype/team-detail.html) |
| 18 | **आपातकालीन व हेल्पलाइन** | Emergency & helplines | [mobile](screenshots/mobile/18-emergency-contacts.png) | [desktop](screenshots/desktop/18-emergency-contacts.png) | [HTML](prototype/contacts.html) |
| 19 | **अचरोल के बारे में** | About Achrol | [mobile](screenshots/mobile/19-about-village.png) | [desktop](screenshots/desktop/19-about-village.png) | [HTML](prototype/about.html) |
| 20 | **कार्यालय सेवाएं** | Office services & links | [mobile](screenshots/mobile/20-office-services.png) | [desktop](screenshots/desktop/20-office-services.png) | [HTML](prototype/services.html) |
| 21 | **विकास कार्य व बजट** | Development works & budget | [mobile](screenshots/mobile/21-development-works.png) | [desktop](screenshots/desktop/21-development-works.png) | [HTML](prototype/works.html) |
| 22 | **फोटो गैलरी** | Photo gallery | [mobile](screenshots/mobile/22-gallery.png) | [desktop](screenshots/desktop/22-gallery.png) | [HTML](prototype/gallery.html) |
| 23 | **फोटो देखें** | Full-screen photo viewer | [mobile](screenshots/mobile/23-gallery-viewer.png) | [desktop](screenshots/desktop/23-gallery-viewer.png) | [HTML](prototype/gallery-view.html) |
| 24 | **मतदान व सुझाव** | Polls & suggestions | [mobile](screenshots/mobile/24-polls-suggestions.png) | [desktop](screenshots/desktop/24-polls-suggestions.png) | [HTML](prototype/polls.html) |
| 25 | **सूचना चालू करें** | Turn on notifications (choose ward) | [mobile](screenshots/mobile/25-notifications.png) | [desktop](screenshots/desktop/25-notifications.png) | [HTML](prototype/notify.html) |

### Staff panel (role-based)

| # | Screen | English | Mobile | Desktop | Prototype |
|---|---|---|---|---|---|
| 26 | **स्टाफ लॉगिन (WhatsApp कोड)** | Staff login (mobile + WhatsApp code) | [mobile](screenshots/mobile/26-staff-login-otp.png) | [desktop](screenshots/desktop/26-staff-login-otp.png) | [HTML](prototype/admin-login.html) |
| 27 | **डैशबोर्ड (प्रधान)** | Dashboard — Pradhan | [mobile](screenshots/mobile/27-pradhan-dashboard.png) | [desktop](screenshots/desktop/27-pradhan-dashboard.png) | [HTML](prototype/admin-dashboard.html) |
| 28 | **शिकायत प्रबंधन (प्रधान)** | Complaint management — Pradhan | [mobile](screenshots/mobile/28-pradhan-complaints.png) | [desktop](screenshots/desktop/28-pradhan-complaints.png) | [HTML](prototype/admin-complaints.html) |
| 29 | **शिकायत सौंपें / अस्वीकार** | Complaint detail: assign, reject, delete | [mobile](screenshots/mobile/29-complaint-assign.png) | [desktop](screenshots/desktop/29-complaint-assign.png) | [HTML](prototype/admin-complaint.html) |
| 30 | **शिकायत पेटी नियंत्रण** | Complaint box open/close & rules | [mobile](screenshots/mobile/30-complaint-box-control.png) | [desktop](screenshots/desktop/30-complaint-box-control.png) | [HTML](prototype/admin-box.html) |
| 31 | **सदस्य व अनुमतियां** | Members & permissions — Pradhan only | [mobile](screenshots/mobile/31-members-permissions.png) | [desktop](screenshots/desktop/31-members-permissions.png) | [HTML](prototype/admin-users.html) |
| 32 | **नया सदस्य जोड़ें** | Add member: role and permissions | [mobile](screenshots/mobile/32-add-member.png) | [desktop](screenshots/desktop/32-add-member.png) | [HTML](prototype/admin-member.html) |
| 33 | **वार्ड पंच — मेरी शिकायतें** | Ward member: assigned complaints | [mobile](screenshots/mobile/33-ward-member-view.png) | [desktop](screenshots/desktop/33-ward-member-view.png) | [HTML](prototype/admin-ward.html) |
| 34 | **शिकायत अपडेट (वार्ड पंच)** | Ward member: notes, mark resolved with photo | [mobile](screenshots/mobile/34-ward-complaint-update.png) | [desktop](screenshots/desktop/34-ward-complaint-update.png) | [HTML](prototype/admin-complaint-ward.html) |
| 35 | **मेरी प्रोफ़ाइल** | My Team card: photo, address, hours, show/hide | [mobile](screenshots/mobile/35-my-profile.png) | [desktop](screenshots/desktop/35-my-profile.png) | [HTML](prototype/admin-profile.html) |
| 36 | **नई सूचना (स्टाफ)** | Post notice — permitted staff | [mobile](screenshots/mobile/36-staff-post-notice.png) | [desktop](screenshots/desktop/36-staff-post-notice.png) | [HTML](prototype/admin-notice.html) |
| 37 | **सामग्री संपादन** | Content editing: types and works list | [mobile](screenshots/mobile/37-content-list.png) | [desktop](screenshots/desktop/37-content-list.png) | [HTML](prototype/admin-content.html) |
| 38 | **कार्य बदलें** | Edit a development work | [mobile](screenshots/mobile/38-content-edit.png) | [desktop](screenshots/desktop/38-content-edit.png) | [HTML](prototype/admin-content-edit.html) |
| 39 | **मतदान प्रबंधन** | Polls: live results, decision, new poll | [mobile](screenshots/mobile/39-polls-manage.png) | [desktop](screenshots/desktop/39-polls-manage.png) | [HTML](prototype/admin-polls.html) |
| 40 | **ग्राम सभा रिपोर्ट** | Gram Sabha report (no complainant names) | [mobile](screenshots/mobile/40-gram-sabha-report.png) | [desktop](screenshots/desktop/40-gram-sabha-report.png) | [HTML](prototype/admin-report.html) |
| 41 | **गतिविधि लॉग** | Activity log — Pradhan only | [mobile](screenshots/mobile/41-activity-log.png) | [desktop](screenshots/desktop/41-activity-log.png) | [HTML](prototype/admin-activity.html) |
| 42 | **प्रधान पद सौंपें** | Hand over the Pradhan role | [mobile](screenshots/mobile/42-pradhan-transfer.png) | [desktop](screenshots/desktop/42-pradhan-transfer.png) | [HTML](prototype/admin-transfer.html) |
| 43 | **वार्ड** | Wards: survey progress, complaints, works, scheme gaps | [mobile](screenshots/mobile/43-wards.png) | [desktop](screenshots/desktop/43-wards.png) | [HTML](prototype/admin-wards.html) |
| 44 | **वार्ड विवरण** | Ward detail: numbers, ration cards, facilities, families | [mobile](screenshots/mobile/44-ward-detail.png) | [desktop](screenshots/desktop/44-ward-detail.png) | [HTML](prototype/admin-ward-detail.html) |
| 45 | **परिवार रजिस्टर** | Family register: search and filters (panchayat only) | [mobile](screenshots/mobile/45-family-register.png) | [desktop](screenshots/desktop/45-family-register.png) | [HTML](prototype/admin-families.html) |
| 46 | **परिवार विवरण** | Family detail: members, cards, scheme status, consent | [mobile](screenshots/mobile/46-family-detail.png) | [desktop](screenshots/desktop/46-family-detail.png) | [HTML](prototype/admin-family.html) |
| 47 | **परिवार जोड़ें / बदलें** | Add or edit a family (survey form, Aadhaar last 4 only) | [mobile](screenshots/mobile/47-family-edit.png) | [desktop](screenshots/desktop/47-family-edit.png) | [HTML](prototype/admin-family-edit.html) |
| 48 | **डैशबोर्ड: गांव व परिवार** | Dashboard: households, BPL/APL, cards, facilities by ward | [mobile](screenshots/mobile/48-dash-village.png) | [desktop](screenshots/desktop/48-dash-village.png) | [HTML](prototype/admin-dash-village.html) |
| 49 | **डैशबोर्ड: योजना से छूटे** | Dashboard: scheme gaps and follow-up | [mobile](screenshots/mobile/49-dash-gaps.png) | [desktop](screenshots/desktop/49-dash-gaps.png) | [HTML](prototype/admin-dash-gaps.html) |
| 50 | **डैशबोर्ड: शिकायतें** | Dashboard: complaint trends, wards, members, overdue | [mobile](screenshots/mobile/50-dash-complaints.png) | [desktop](screenshots/desktop/50-dash-complaints.png) | [HTML](prototype/admin-dash-complaints.html) |
| 51 | **डैशबोर्ड: कार्य व बजट** | Dashboard: money by source, works status, delays | [mobile](screenshots/mobile/51-dash-works.png) | [desktop](screenshots/desktop/51-dash-works.png) | [HTML](prototype/admin-dash-works.html) |
| 52 | **विकास कार्य प्रबंधन** | Works: list with money and progress | [mobile](screenshots/mobile/52-works-manage.png) | [desktop](screenshots/desktop/52-works-manage.png) | [HTML](prototype/admin-works.html) |
| 53 | **कार्य विवरण (स्टाफ)** | Work detail: stages, payments, photos, updates | [mobile](screenshots/mobile/53-work-detail.png) | [desktop](screenshots/desktop/53-work-detail.png) | [HTML](prototype/admin-work.html) |
| 54 | **नया कार्य / अपडेट** | Add or edit a work: sanction, fund, stage, payments, photos | [mobile](screenshots/mobile/54-work-update.png) | [desktop](screenshots/desktop/54-work-update.png) | [HTML](prototype/admin-work-update.html) |
| 55 | **बजट प्रबंधन** | Budget: money by source, instalments received, other spending | [mobile](screenshots/mobile/55-budget-manage.png) | [desktop](screenshots/desktop/55-budget-manage.png) | [HTML](prototype/admin-budget.html) |
| 56 | **कार्य का विवरण** | Villager: one work with progress timeline | [mobile](screenshots/mobile/56-work-public.png) | [desktop](screenshots/desktop/56-work-public.png) | [HTML](prototype/work-detail.html) |
| 57 | **पंचायत का बजट** | Villager: where the money came from and went | [mobile](screenshots/mobile/57-budget-public.png) | [desktop](screenshots/desktop/57-budget-public.png) | [HTML](prototype/budget.html) |

## Roles and permissions

| Role | Who | Can do |
|---|---|---|
| **Pradhan** | Sarpanch (one person) | Everything. The **only** role that can delete anything, add or remove members, and grant or remove permissions. |
| **Permitted staff** | Anyone the Pradhan picks (one or more people, e.g. the VDO) | Only the permissions the Pradhan switches on (screens 31–32): post notices, open/close the complaint box, assign complaints, edit content, manage polls, view reports, family register, works, budget |
| **Ward member** | Ward panch | See **all** complaints and who each is assigned to; update only the complaints assigned to them |
| **Villager** | Everyone, no login | Read information; **file a complaint only while the box is open**. They get a complaint number, with no tracking in the app. |

Staff log in with **mobile number + WhatsApp code** (screen 26). Only numbers the Pradhan has added can log in. Every change is recorded in an activity log (screen 41).

### Complaint box (शिकायत पेटी)

- The Pradhan or an authorised person **opens and closes the box by hand**, e.g. weekly or every two weeks (screen 30).
- When the box opens, villagers who turned on notifications (screen 25) get a push notification. When it's closed, villagers see screen 15, with emergency numbers.
- Filing takes three steps (screens 08–12): **mobile number → WhatsApp code → complaint**. A named complaint needs name and ward; it also needs an **internet connection** (no offline queue).
- **Anonymous ("अपना नाम गुप्त रखें"):** still verified by the WhatsApp code, but name and number are not saved. Only the Pradhan sees it until it is assigned. The location button is hidden and the form asks for full details, because nobody can call back.
- **No WhatsApp?** After a minute without a code, a named complaint can be filed without one. It is marked "सत्यापित नहीं" (not verified) and the panchayat calls to confirm before acting. Anonymous complaints always need the code.
- Every complaint page points to the **Rajasthan Sampark helpline 181** for complaints about the Pradhan or the panchayat itself, and shows the privacy notice for the mobile number.
- **One complaint per mobile number** each time the box opens. A second attempt shows screen 14.
- An extra free check allows **one complaint per phone/browser** too, so nobody can bypass the limit by typing different numbers.
- Notes on a complaint are **internal**: only the panchayat team sees them.

### Staff panel

- **Complaint detail (screen 29):** assign to a member with a priority and an internal note, or reject with a reason (another department, duplicate, incomplete, outside the panchayat). A complaint filed without the WhatsApp code shows "सत्यापित नहीं" (not verified) and asks for a confirming call first. Only the Pradhan can delete.
- **Ward member (screens 33–34):** sees the complaints assigned to them, adds notes, and marks one resolved with a photo and a line on what was done.
- **Members (screens 31–32):** only the Pradhan adds, deactivates or removes members and switches the six permissions. Adding a member also creates their Team card.
- **My profile (screen 35):** every member edits their own Team card: photo, address, meeting hours and a message, with switches to show or hide the mobile number and the address. Name, post and number come from the panchayat record, and only the Pradhan can change them. Edits go live at once.
- **Content (screens 37–38):** a list for each content type, then a form. Changes go live at once and are logged; only the Pradhan can delete.
- **Polls (screen 39):** live results, closing a poll, and the panchayat's decision, which villagers see with the result. A poll's question and options cannot change once it starts.
- **Gram Sabha report (screen 40):** a printable PDF or CSV for a date range. It never contains a complainant's name or number.
- **Pradhan only:** the activity log (screen 41), which nobody can edit, and handing over the Pradhan role after elections (screen 42), confirmed with a fresh WhatsApp code.

### Village register, dashboards, works and budget (screens 43–57)

- **Panchayat only.** Wards, families and the village/gaps dashboards are never shown to villagers. The Pradhan sees them, and so do staff with the new "परिवार रजिस्टर" permission. Staff enter the survey.
- **Family register:** ward, house number, head, ration card category (AAY, BPL, State BPL, NFSA, APL, none), MGNREGA job card and days, facilities (house, toilet, tap, LPG, electricity), and members with age and pension.
- **What is not stored:** full Aadhaar, Jan Aadhaar or ration card numbers (last 4 digits only), card photos, caste or religion. A family is saved only with the family's consent. Opening a family and every change go into the activity log. Only the Pradhan can delete a family.
- **Scheme gaps (screen 49)** are counted from the survey, for example people aged 60+ with no pension, or families with no tap. Each person or family gets a follow-up status (nothing yet, applied, sanctioned), and a printable list can be taken to a camp.
- **Dashboards** share one tab bar: summary, complaints, works & budget, village & families, scheme gaps.
- **Works (52–54):** each work moves through six stages (proposal → sanction → work order → in progress → complete → final payment). Payment instalments add to the budget's spending automatically. A switch decides whether villagers see the work.
- **Budget (55):** money received is entered by source and instalment; other spending (wages, bills, repairs) is entered separately. Villagers see the totals, sources and spending by work (screens 56–57), but not instalment dates or the names of people paid.

## Design decisions

- **Hindi first.** Every screen is in Hindi, with an `हिं | EN` toggle in the header. Screen 02 shows the English version.
- **Built for low-end phones:**
  - large touch targets (48px buttons)
  - 16px minimum body text
  - icon plus label on every action
  - a bottom tab bar with *Complaint* in the middle as the main action
- **Status is never shown by colour alone.** Each complaint or work status (staff screens) pairs an icon with a label:
  - लंबित (pending): amber, clock
  - प्रगति पर (in progress): blue, spinner
  - हल (resolved): green, tick
  - अन्य विभाग (sent to another department): red, cross
- **Works offline.** Screen 06 shows the offline banner. Emergency numbers and schemes are cached on the phone.
- **WhatsApp sharing** for notices and scheme pages. Complaints go only through the box, so WhatsApp can't be used to get around the limits.
- **Audio notices** for residents who can't read. Staff record a voice note when posting a notice (screen 36).
- **No official emblems.** The app uses its own "अ" logo, so it can't be mistaken for an official government site.

### Colours

| Token | Hex | Use |
|---|---|---|
| Green 700 | `#12613f` | Primary actions, active navigation |
| Green 900 | `#0b3d2c` | Hero, footer, staff sidebar |
| Marigold 500 | `#e9a23b` | Accent (Rajasthan marigold) |
| Terracotta 600 | `#b5482a` | Urgent notices, emergency, complaint button |
| Sand | `#faf7f2` | Page background |

Font: **Noto Sans Devanagari**, which covers both Hindi and English. Icons: [Lucide](https://lucide.dev) (ISC licence).

## Viewing and re-rendering

**View:** open `prototype/index.html` in any browser. Every link works, so you can click through the whole app. Resize the window to see the mobile and desktop layouts.

**Re-render the images** after changing a page. This needs Node 18+ and Chrome or Edge installed:

```bash
cd design
npm install
npm run render                # all screens → screenshots/mobile + screenshots/desktop
node tools/render.mjs works   # just one screen
node tools/overview.mjs       # rebuild the two overview images
```

### Files

```
design/
├─ prototype/          clickable HTML mock-ups
│  ├─ css/style.css    design system (colours, type, components)
│  ├─ js/layout.js     shared header, bottom tab bar, footer, staff sidebar
│  └─ vendor/          Lucide icons
├─ screenshots/        rendered PNGs (mobile @2x, desktop @1x) + overviews
└─ tools/              render scripts and the screen list
```
