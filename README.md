# ई-पंचायत अचरोल · e-Panchayat Achrol

An installable web app (PWA) for **Gram Panchayat Achrol** (Jaipur, Rajasthan).
Villagers can use it to:
- find government schemes
- read panchayat notices
- reach panchayat members and emergency numbers
- file and track complaints

Panchayat staff get a simple panel to post notices and handle complaints from their phones.

> **Status: design prototype.** Everything in the repo uses **dummy data**. Real details will be added in Firebase after the panchayat confirms them.

![Mobile screens](design/screenshots/overview-mobile.png)

## What the app offers

**For villagers**
- Notice board and Gram Sabha dates, with audio versions and WhatsApp sharing
- Government schemes in plain Hindi: who is eligible, which documents to bring, how to apply
- File a complaint with a photo and get a tracking number (e.g. `ACH-2026-0042`)
- Panchayat team directory and emergency/helpline numbers with tap-to-call
- Development works and budget (transparency)
- Polls and a suggestion box
- Hindi/English toggle; works offline; install from the browser, no Play Store needed

**For the Sarpanch and panchayat office**
- Post notices that reach every phone as a push notification, with an optional voice recording
- Dashboard: complaints by ward and type, resolution time, app users
- Complaint management: assign to staff, update status, notify the villager
- Reports ready for Gram Sabha meetings

## Planned tech stack

| Layer | Choice |
|---|---|
| Frontend | React + Vite, Tailwind CSS, React Router, i18next (Hindi/English) |
| PWA | vite-plugin-pwa (Workbox): offline caching, install prompt |
| Backend | Firebase: Hosting, Firestore, Authentication, Storage, Cloud Messaging, Cloud Functions, App Check |
| Maps | Leaflet + OpenStreetMap |

## Roadmap

1. **Design prototype** (this repo, done): 20 screens, mobile and desktop
2. **Phase 1:** React PWA with all screens on dummy JSON data, offline support, Hindi/English
3. **Phase 2:** Firebase: staff login, live notices, complaint tracking, push notifications
4. **Phase 3:** polls, works/budget transparency, audio notices, gallery
5. **Go-live:** load real panchayat data and train staff

## Repository

```
design/      clickable HTML prototype + rendered screenshots → see design/README.md
```
