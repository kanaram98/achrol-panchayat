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
| 08 | **शिकायत दर्ज करें** | File a complaint (box open) | [mobile](screenshots/mobile/08-complaint-form.png) | [desktop](screenshots/desktop/08-complaint-form.png) | [HTML](prototype/complaint.html) |
| 09 | **शिकायत प्राप्त हुई** | Complaint received (number only) | [mobile](screenshots/mobile/09-complaint-received.png) | [desktop](screenshots/desktop/09-complaint-received.png) | [HTML](prototype/complaint-done.html) |
| 10 | **शिकायत पहले से दर्ज** | One complaint per number reached | [mobile](screenshots/mobile/10-complaint-already-filed.png) | [desktop](screenshots/desktop/10-complaint-already-filed.png) | [HTML](prototype/complaint-limit.html) |
| 11 | **शिकायत पेटी बंद** | Complaint box closed | [mobile](screenshots/mobile/11-complaint-box-closed.png) | [desktop](screenshots/desktop/11-complaint-box-closed.png) | [HTML](prototype/complaint-closed.html) |
| 12 | **पंचायत टीम** | Panchayat team | [mobile](screenshots/mobile/12-panchayat-team.png) | [desktop](screenshots/desktop/12-panchayat-team.png) | [HTML](prototype/team.html) |
| 13 | **आपातकालीन व हेल्पलाइन** | Emergency & helplines | [mobile](screenshots/mobile/13-emergency-contacts.png) | [desktop](screenshots/desktop/13-emergency-contacts.png) | [HTML](prototype/contacts.html) |
| 14 | **अचरोल के बारे में** | About Achrol | [mobile](screenshots/mobile/14-about-village.png) | [desktop](screenshots/desktop/14-about-village.png) | [HTML](prototype/about.html) |
| 15 | **कार्यालय सेवाएं** | Office services & links | [mobile](screenshots/mobile/15-office-services.png) | [desktop](screenshots/desktop/15-office-services.png) | [HTML](prototype/services.html) |
| 16 | **विकास कार्य व बजट** | Development works & budget | [mobile](screenshots/mobile/16-development-works.png) | [desktop](screenshots/desktop/16-development-works.png) | [HTML](prototype/works.html) |
| 17 | **फोटो गैलरी** | Photo gallery | [mobile](screenshots/mobile/17-gallery.png) | [desktop](screenshots/desktop/17-gallery.png) | [HTML](prototype/gallery.html) |
| 18 | **मतदान व सुझाव** | Polls & suggestions | [mobile](screenshots/mobile/18-polls-suggestions.png) | [desktop](screenshots/desktop/18-polls-suggestions.png) | [HTML](prototype/polls.html) |

### Staff panel (role-based)

| # | Screen | English | Mobile | Desktop | Prototype |
|---|---|---|---|---|---|
| 19 | **स्टाफ लॉगिन (OTP)** | Staff login (mobile + OTP) | [mobile](screenshots/mobile/19-staff-login-otp.png) | [desktop](screenshots/desktop/19-staff-login-otp.png) | [HTML](prototype/admin-login.html) |
| 20 | **डैशबोर्ड (प्रधान)** | Dashboard — Pradhan | [mobile](screenshots/mobile/20-pradhan-dashboard.png) | [desktop](screenshots/desktop/20-pradhan-dashboard.png) | [HTML](prototype/admin-dashboard.html) |
| 21 | **शिकायत प्रबंधन (प्रधान)** | Complaint management — Pradhan | [mobile](screenshots/mobile/21-pradhan-complaints.png) | [desktop](screenshots/desktop/21-pradhan-complaints.png) | [HTML](prototype/admin-complaints.html) |
| 22 | **शिकायत पेटी नियंत्रण** | Complaint box open/close & rules | [mobile](screenshots/mobile/22-complaint-box-control.png) | [desktop](screenshots/desktop/22-complaint-box-control.png) | [HTML](prototype/admin-box.html) |
| 23 | **सदस्य व अनुमतियां** | Members & permissions — Pradhan only | [mobile](screenshots/mobile/23-members-permissions.png) | [desktop](screenshots/desktop/23-members-permissions.png) | [HTML](prototype/admin-users.html) |
| 24 | **वार्ड पंच — मेरी शिकायतें** | Ward member: assigned complaints | [mobile](screenshots/mobile/24-ward-member-view.png) | [desktop](screenshots/desktop/24-ward-member-view.png) | [HTML](prototype/admin-ward.html) |
| 25 | **नई सूचना (स्टाफ)** | Post notice — permitted staff | [mobile](screenshots/mobile/25-staff-post-notice.png) | [desktop](screenshots/desktop/25-staff-post-notice.png) | [HTML](prototype/admin-notice.html) |

## Roles and permissions

| Role | Who | Can do |
|---|---|---|
| **Pradhan** | Sarpanch (one person) | Everything. The **only** role that can delete anything, add or remove members, and grant or remove permissions. |
| **Permitted staff** | Anyone the Pradhan picks (one or more people, e.g. the VDO) | Only the permissions the Pradhan switches on: view dashboard, view all complaints, update complaints, assign complaints, post notices, open/close the complaint box, edit content |
| **Ward member** | Ward panch | See **all** complaints and who each is assigned to; update only the complaints assigned to them |
| **Villager** | Everyone, no login | Read information; **file a complaint only while the box is open**. They get a complaint number, with no tracking in the app. |

Staff log in with **mobile number + OTP**. Only numbers the Pradhan has added can log in. Every change is recorded in an activity log.

### Complaint box (शिकायत पेटी)

- The Pradhan or an authorised person **opens and closes the box by hand**, e.g. weekly or every two weeks (screen 22).
- When the box opens, villagers get a push notification. When it's closed, villagers see screen 11, with emergency numbers.
- Filing needs **name, mobile number and ward**, plus an **internet connection** (no offline queue).
- **One complaint per mobile number** each time the box opens. A second attempt shows screen 10.
- An extra free check allows **one complaint per phone/browser** too, so nobody can bypass the limit by typing different numbers. Verifying villagers' numbers by OTP is a possible later step; it would cost one SMS per complaint.
- Notes on a complaint are **internal**: only the panchayat team sees them.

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
- **Audio notices** for residents who can't read. Staff record a voice note when posting a notice (screen 25).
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
