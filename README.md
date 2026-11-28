# ApexRX mobile (patients)

The ApexRX patient app for Android and iOS, built with Expo (SDK 58), Expo Router and TypeScript.

This project is separate from the website (`apexrx-smart`). It only calls the existing ApexRX API and never changes it.

## What it does

| Tab / screen | What the patient can do | API |
|---|---|---|
| **Home / Search** | The website's homepage: Kigali hero with the medicine search card (matches as you type, "Try" chips), "Own a pharmacy in Kigali?", the "Healthy Communities" band, and the footer with partners (AIMS Rwanda, Mastercard Foundation), social links and quick links to the website | `GET /search/medicines` |
| Pharmacies for a medicine | Sort by nearest (phone location) or lowest price, see availability, price and how fresh the information is. Exact quantities are never shown. **List or map**: on the map each pharmacy is a price tag coloured by availability; tapping one shows its card with directions | `GET /search/pharmacies` |
| Pharmacy | Map preview (tap for directions), address, distance, call, directions (Google Maps), the medicines it lists, with Reserve | `GET /search/pharmacies/{location_id}` |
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

## Website links

Links to the website (join as a pharmacy, how it works, about, legal) open in an in-app browser at `SITE_URL` (`src/lib/config.ts`, default `https://apexrx-smart.netlify.app`, override with `EXPO_PUBLIC_SITE_URL`). Images and texts of the home page come from the website (`assets/site/`, `src/i18n/strings.ts`); the fonts are the website's, Syne and Poppins.

## Maps

Maps use `react-native-maps`: Apple Maps on iOS, Google Maps on Android. Both work in Expo Go with no setup. Pharmacies without coordinates are not on the map; the map says how many and they stay in the list.

An Android store build needs a Google Maps API key ("Maps SDK for Android" in Google Cloud, restricted to the package `rw.apexrx.patient` and the app's signing certificate). `app.config.js` adds it from the `GOOGLE_MAPS_API_KEY` environment variable at build time, so it is never in the repository. Without it, the Android build shows an empty map. iOS needs no key.

## Brand: icon, splash screen, logo

Every image comes from the ApexRX mark, `assets/brand/logo-mark.svg` (the same file as the website's `frontend/assets/logos/logo-mark.svg`). To change the logo, replace that file and run:

```bash
npm run brand      # node scripts/generate-brand-assets.mjs
```

| File | Used for |
|---|---|
| `assets/images/icon.png` | App icon (Android legacy, web, store listing): the knot on a soft white gradient |
| `assets/apexrx.icon/` | iOS 26 "Liquid Glass" icon (Icon Composer format, `ios.icon`) |
| `assets/images/android-icon-*.png` | Android adaptive icon: foreground, background, and a monochrome layer for themed icons (Android 13+), where the ribbons keep their crossings |
| `assets/images/splash-icon.png`, `splash-icon-dark.png` | Splash screen on white, and on the app's dark background (`#0b1424`) with the navy edges removed so they don't disappear |
| `assets/images/logo-mark*.png` | The mark inside the app (Search and Account headers), light and dark, @1x/@2x/@3x |

In Expo Go, the home-screen icon and the splash screen are Expo Go's own. They appear in a development or store build (`eas build`).

## Sessions

The access token is kept in the phone's secure store (Keychain / Keystore). While the app is in use it calls `POST /auth/session/activity` at most once a minute, which renews the token. The server still ends a session after 30 minutes without activity and after 12 hours at most (backend `SESSION_*` settings). The app then shows the signed-out state with an explanation.

Staying signed in for weeks, as mobile apps usually do, would need a backend change (longer mobile sessions or refresh tokens). It has been left for later on purpose, so the website is not touched.

## Not done yet

- Push notifications when a pharmacy confirms or declines a reservation.
- Store builds (`eas build`) and the store listings.
- Password reset in the app. It depends on email, which is switched off on the server for now.
