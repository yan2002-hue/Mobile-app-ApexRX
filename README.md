# ApexRX mobile (patients)

The ApexRX patient app for Android and iOS, built with Expo (SDK 58), Expo Router and TypeScript.

This project is separate from the website (`apexrx-smart`). It only calls the existing ApexRX API and never changes it.

## What it does

| Tab / screen | What the patient can do | API |
|---|---|---|
| **Search** | Type a medicine (suggestions as you type) and see how many pharmacies have it | `GET /search/medicines` |
| Pharmacies for a medicine | Sort by nearest (phone location) or lowest price, see availability, price and how fresh the information is. Exact quantities are never shown | `GET /search/pharmacies` |
| Pharmacy | Address, distance, call, directions (Google Maps), the medicines it lists, with Reserve | `GET /search/pharmacies/{location_id}` |
| Reserve (modal) | Check whether it can be reserved, choose a quantity, contact phone, note, send | `GET /reservations/options`, `POST /reservations` |
| **Reservations** | List of the patient's requests with their status and deadlines | `GET /reservations` |
| Reservation | Reference to show at the counter, next step, details, history, cancel | `GET /reservations/{ref}`, `POST /reservations/{ref}/cancel` |
| **Account** | Sign in, create an account, phone verification, language, sign out | `/auth/*`, `/auth/phone/*` |

Searching needs no account. Reserving needs a patient account. Pharmacy, supplier and admin accounts are refused at sign-in by the server, as on the website.

Languages: English, French and Kinyarwanda (`src/i18n/strings.ts`). The device language is used by default and can be changed in Account. As on the website, the Kinyarwanda text should be reviewed by a native speaker before release.

## Run it

```bash
npm install
npx expo start
```

Scan the QR code with **Expo Go** (Android) or the Camera app (iOS) on a phone on the same network. Press `a` to open an Android emulator.

By default the app uses the test backend, `https://apexrx-smart.onrender.com`. The free Render instance can take up to a minute to wake up. To use a local backend, copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL`. Native apps send no browser `Origin`, so the backend's CORS settings do not apply.

## Checks

```bash
npx tsc --noEmit      # types
npx expo lint         # lint (includes the React Compiler rules)
npx expo-doctor       # dependency and config checks
```

## Layout

```text
src/
├── app/                      # screens (Expo Router: every file is a route)
│   ├── _layout.tsx           # providers + root stack (modals: reserve, sign-in, register, verify-phone)
│   ├── (tabs)/               # Search, Reservations, Account (native tabs)
│   ├── medicine/[productId].tsx
│   ├── pharmacy/[locationId].tsx
│   ├── reservation/[reference].tsx
│   └── reserve.tsx, sign-in.tsx, register.tsx, verify-phone.tsx
├── auth/AuthProvider.tsx     # session: token in the secure store, activity renewals
├── components/               # UI building blocks (ui.tsx, screen.tsx)
├── constants/theme.ts        # ApexRX colours, light and dark
├── i18n/                     # strings (en, fr, rw) and formatting
└── lib/                      # API client, types, location, storage, helpers
```

## Sessions

The access token is kept in the phone's secure store (Keychain / Keystore). While the app is in use it calls `POST /auth/session/activity` at most once a minute, which renews the token. The server still ends a session after 30 minutes without activity and after 12 hours at most (backend `SESSION_*` settings). The app then shows the signed-out state with an explanation.

Staying signed in for weeks, as mobile apps usually do, would need a backend change (longer mobile sessions or refresh tokens). It has been left for later on purpose, so the website is not touched.

## Not done yet

- A map view of the pharmacies (the list and Google Maps directions work).
- Push notifications when a pharmacy confirms or declines a reservation.
- App icon and splash screen with the ApexRX logo (the Expo placeholders are still in `assets/`).
- Store builds (`eas build`) and the store listings.
- Password reset in the app. It depends on email, which is switched off on the server for now.
