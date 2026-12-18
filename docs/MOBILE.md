# Mobile app: migration plan and status

Goal: an Android and iOS client for ProcureDesk without touching the backend.

## 1. Analysis of the web app

| Part | Reusable as is | Rewritten for mobile |
|---|---|---|
| REST API (Express) | Yes, unchanged | n/a |
| `types/index.ts` | Copied unchanged | n/a |
| Labels and rules (`vendorMeta`, `contractMeta`, `workflowMeta`, `validation`) | Copied (import path only) | n/a |
| API client | Same contract (Bearer token, `ApiError.fieldErrors`) | Token in SecureStore; events via a small emitter; uploads and downloads use file URIs |
| Auth context and role helpers | Same logic | n/a |
| `useApi` hook | Same logic | n/a |
| Formatting | Same output | Hand-written INR grouping and UTC dates (no `Intl` dependency) |
| Pages, tables, forms, dialogs | No | Rebuilt with View, Text, Pressable, TextInput, ScrollView, Modal and StyleSheet |
| Next.js routing | No | Expo Router (file-based; signed-out and signed-in screens separated with `Stack.Protected`) |

Not carried over: Next.js server components, the landing page, web-only CSS.

## 2. Order of work (one slice at a time, type-checked after each)

1. Foundation: Expo project, config, API client, secure token, auth context, UI kit, navigation shell.
2. Sign in and register.
3. Dashboard.
4. Vendors (list, form, detail).
5. Contracts (list, form, detail, documents).
6. Negotiations.
7. Procurement.
8. Spend, savings ideas, reports.
9. Notifications, team, profile, More menu.
10. Verification and documentation.

## 3. Verification done

* `tsc --noEmit` (strict): no errors.
* `expo export --platform android`: Hermes bundle builds.
* `expo export --platform web`: builds; opened in Chromium at phone size with a mocked API: sign-in, dashboard, vendors list, vendor detail and spend chart render with no console errors.

## 4. Not verified

* Running on a physical phone or an emulator.
* Document upload and download through the share sheet (native-only code paths).
* Every screen against the live API (only the screens above were exercised, with mock data).
* ESLint (`expo lint` needs to download packages that the build sandbox blocks). Run `npx expo lint` once on your machine.
