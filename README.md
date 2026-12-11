# ई-पंचायत अचरोल · e-Panchayat Achrol

An installable web app (PWA) for **Gram Panchayat Achrol** (Jaipur, Rajasthan).
Villagers can use it to:
- find government schemes
- read panchayat notices
- reach panchayat members and emergency numbers
- file a complaint while the panchayat's complaint box is open

Panchayat staff get a role-based panel that the Pradhan controls.

> **Status: design prototype.** Everything in the repo uses **dummy data**. Real details will be added in Firebase after the panchayat confirms them.

![Mobile screens](design/screenshots/overview-mobile.png)

## What the app offers

**For villagers**
- Notice board and Gram Sabha dates, with audio versions and WhatsApp sharing
- Government schemes in plain Hindi: who is eligible, which documents to bring, how to apply
- File a complaint (name, mobile, ward, photo) while the **complaint box** is open. One complaint per mobile number each time the box opens; the villager gets a complaint number (e.g. `ACH-2026-0061`), with no tracking in the app
- Panchayat team directory and emergency/helpline numbers with tap-to-call
- Development works and budget (transparency)
- Polls and a suggestion box
- Hindi/English toggle; works offline; install from the browser, no Play Store needed

**For the Pradhan and panchayat team** (role-based, mobile + OTP login)
- **Pradhan:** full control. The only role that can delete, add or remove members, and grant permissions to one or more people
- **Complaint box:** the Pradhan or an authorised person opens and closes it, e.g. weekly or every two weeks
- **Complaint management:** the Pradhan assigns complaints to ward members; ward members see all complaints and update the ones assigned to them
- **Permitted staff:** post notices (push notification + voice recording), edit content, or open the box, depending on what the Pradhan allows
- Dashboard (complaints by ward and type, resolution time) and an activity log of every change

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
