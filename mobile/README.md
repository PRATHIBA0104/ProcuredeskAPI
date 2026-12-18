# ProcureDesk mobile app

An Android and iOS app for ProcureDesk, built with **React Native + Expo + TypeScript** and **Expo Router**.
It talks to the same API as the website (`/api/v1`), so there is no second backend and no copied business rules:
roles, validation and tenant isolation are all enforced by the server.

By default the app connects to the live API (`https://procuredeskapi.onrender.com/api/v1`).

## Run it on your phone (step by step)

1. Install **Expo Go** on your phone (Play Store or App Store). It must support **Expo SDK 58**.
2. On your computer, open a terminal in this `mobile` folder and run:
   ```
   npm install
   npx expo start
   ```
3. Scan the QR code with Expo Go (Android) or the Camera app (iPhone). Phone and computer must be on the same Wi-Fi.
4. Sign in with the same account you use on the website.

The first request can take up to a minute because the free Render server sleeps when idle.

### Use a local API instead of the live one

Create a file named `.env` in this folder (it is git-ignored) with your computer's Wi-Fi address, not `localhost`:

```
EXPO_PUBLIC_API_URL=http://192.168.1.20:5000/api/v1
```

Restart `npx expo start` after changing it.

## What is in the app

| Area | Screens |
|---|---|
| Sign in | Login, create workspace |
| Dashboard | KPIs, savings, negotiations in progress, renewals with notice deadlines, status split, spend by category, activity |
| Vendors | List with search, filters, sort and load-more; add, edit, detail, contacts (tap to call or email), deactivate and reactivate |
| Contracts | List, add, edit, detail, notice-deadline banner, activate and terminate, documents (pick, upload, download and share, delete) |
| Deals | Negotiations: list, new, offers and counter-offers, mark agreed, approve or reject, reopen, cancel |
| Procurement | Requests and purchase orders: new request, add and compare quotes, submit, approve or reject, choose quote, create PO, mark received with invoice |
| Spend analysis | Monthly chart against last year, breakdown by vendor, category and contract |
| Savings ideas | Rule-based opportunities, original vs proposed, realised savings |
| Reports | Six reports with preview and CSV share or save |
| Notifications | List, mark read, bell with unread count |
| Team (admin) | Add people, change roles, set password, deactivate |
| Profile | Name, change password, sign out |

Buttons are shown or hidden by role exactly as on the website (viewer = read only; manager and admin approve; admin manages the team).

## Project layout

```
src/app/        Screens (Expo Router). (auth) = signed out, (app)/(tabs) = the five tabs, the rest are detail screens
src/components/ UI kit (ui.tsx), forms, documents panel, toast
src/context/    AuthContext (session, roles)
src/hooks/      useApi, usePagedList, useDebounced
src/lib/        API client, secure token storage, formatting, validation, labels, theme
src/types/      API shapes (same file as the website)
```

## How it differs from the website (on purpose)

* The sign-in token is kept in the phone's secure storage (Keychain / Keystore), not in localStorage.
* Lists use "Load more" instead of page numbers.
* Dates are typed as `YYYY-MM-DD` (no extra date-picker library).
* Money is formatted by hand in Indian grouping (10,00,000) so it looks the same on every phone.
* Downloads (documents, CSV reports) go to the phone's share sheet, where you can save to Files or Drive.
* Reports show each row as a small card instead of a wide table.

## Checks

```
npm run typecheck                 # TypeScript, strict
npx expo export --platform android   # compiles the full Android bundle
npx expo export --platform web       # compiles the web bundle (used for smoke tests)
```

## Honest limits

* Built and checked by compiling for Android and web, and by running the web build in a browser with a mock API. It has **not** been run on a physical phone or emulator yet, so test the flows once on your own device before demo day (document upload and the share sheet are the two native-only parts).
* No push notifications (the web app has none either; alerts are created when the app is opened).
* No offline mode: every screen needs a connection.
* Not published to the Play Store or App Store. To make an installable file later, use EAS Build (`npx eas build -p android --profile preview`), which needs a free Expo account.
