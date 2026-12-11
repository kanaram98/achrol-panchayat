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
| 01 | **होम** | Home | [mobile](screenshots/mobile/01-home.png) | [desktop](screenshots/desktop/01-home.png) | [HTML](prototype/index.html) |
| 02 | **होम (अंग्रेज़ी)** | Home (English toggle) | [mobile](screenshots/mobile/02-home-english.png) | [desktop](screenshots/desktop/02-home-english.png) | [HTML](prototype/home-en.html) |
| 03 | **सभी सेवाएं** | All services menu | [mobile](screenshots/mobile/03-more-menu.png) | [desktop](screenshots/desktop/03-more-menu.png) | [HTML](prototype/more.html) |
| 04 | **सूचना पट्ट** | Notice board | [mobile](screenshots/mobile/04-notices.png) | [desktop](screenshots/desktop/04-notices.png) | [HTML](prototype/notices.html) |
| 05 | **सूचना विवरण** | Notice detail (audio + share) | [mobile](screenshots/mobile/05-notice-detail.png) | [desktop](screenshots/desktop/05-notice-detail.png) | [HTML](prototype/notice-detail.html) |
| 06 | **सरकारी योजनाएं** | Government schemes (offline state) | [mobile](screenshots/mobile/06-schemes.png) | [desktop](screenshots/desktop/06-schemes.png) | [HTML](prototype/schemes.html) |
| 07 | **योजना विवरण** | Scheme detail | [mobile](screenshots/mobile/07-scheme-detail.png) | [desktop](screenshots/desktop/07-scheme-detail.png) | [HTML](prototype/scheme-detail.html) |
| 08 | **शिकायत दर्ज करें** | File a complaint | [mobile](screenshots/mobile/08-complaint-new.png) | [desktop](screenshots/desktop/08-complaint-new.png) | [HTML](prototype/complaint.html) |
| 09 | **शिकायत की स्थिति** | Track complaint | [mobile](screenshots/mobile/09-complaint-track.png) | [desktop](screenshots/desktop/09-complaint-track.png) | [HTML](prototype/track.html) |
| 10 | **पंचायत टीम** | Panchayat team | [mobile](screenshots/mobile/10-panchayat-team.png) | [desktop](screenshots/desktop/10-panchayat-team.png) | [HTML](prototype/team.html) |
| 11 | **आपातकालीन व हेल्पलाइन** | Emergency & helplines | [mobile](screenshots/mobile/11-emergency-contacts.png) | [desktop](screenshots/desktop/11-emergency-contacts.png) | [HTML](prototype/contacts.html) |
| 12 | **अचरोल के बारे में** | About Achrol | [mobile](screenshots/mobile/12-about-village.png) | [desktop](screenshots/desktop/12-about-village.png) | [HTML](prototype/about.html) |
| 13 | **कार्यालय सेवाएं** | Office services & links | [mobile](screenshots/mobile/13-office-services.png) | [desktop](screenshots/desktop/13-office-services.png) | [HTML](prototype/services.html) |
| 14 | **विकास कार्य व बजट** | Development works & budget | [mobile](screenshots/mobile/14-development-works.png) | [desktop](screenshots/desktop/14-development-works.png) | [HTML](prototype/works.html) |
| 15 | **फोटो गैलरी** | Photo gallery | [mobile](screenshots/mobile/15-gallery.png) | [desktop](screenshots/desktop/15-gallery.png) | [HTML](prototype/gallery.html) |
| 16 | **मतदान व सुझाव** | Polls & suggestions | [mobile](screenshots/mobile/16-polls-suggestions.png) | [desktop](screenshots/desktop/16-polls-suggestions.png) | [HTML](prototype/polls.html) |

### Staff panel (panchayat office)

| # | Screen | English | Mobile | Desktop | Prototype |
|---|---|---|---|---|---|
| 17 | **स्टाफ लॉगिन** | Staff login | [mobile](screenshots/mobile/17-admin-login.png) | [desktop](screenshots/desktop/17-admin-login.png) | [HTML](prototype/admin-login.html) |
| 18 | **डैशबोर्ड** | Admin dashboard | [mobile](screenshots/mobile/18-admin-dashboard.png) | [desktop](screenshots/desktop/18-admin-dashboard.png) | [HTML](prototype/admin-dashboard.html) |
| 19 | **शिकायत प्रबंधन** | Complaint management | [mobile](screenshots/mobile/19-admin-complaints.png) | [desktop](screenshots/desktop/19-admin-complaints.png) | [HTML](prototype/admin-complaints.html) |
| 20 | **नई सूचना भेजें** | Post notice (push + audio) | [mobile](screenshots/mobile/20-admin-new-notice.png) | [desktop](screenshots/desktop/20-admin-new-notice.png) | [HTML](prototype/admin-notice.html) |

## Design decisions

- **Hindi first.** Every screen is in Hindi, with an `हिं | EN` toggle in the header. Screen 02 shows the English version.
- **Built for low-end phones:**
  - large touch targets (48px buttons)
  - 16px minimum body text
  - icon plus label on every action
  - a bottom tab bar with *Complaint* in the middle as the main action
- **Status is never shown by colour alone.** Each complaint or work status pairs an icon with a label:
  - लंबित (pending): amber, clock
  - प्रगति पर (in progress): blue, spinner
  - हल (resolved): green, tick
  - अन्य विभाग (sent to another department): red, cross
- **Works offline.** Screen 06 shows the offline banner. Emergency numbers and schemes are cached on the phone.
- **WhatsApp everywhere.** Notices, scheme pages and complaints can be shared to village WhatsApp groups.
- **Audio notices** for residents who can't read. Staff record a voice note when posting a notice (screen 20).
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
