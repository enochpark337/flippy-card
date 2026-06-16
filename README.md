<div align="center">

# 🃏 Flippy Card

**A flashcard app that uses your own Google Sheet as the backend — no server, no database, your data stays yours.**

[![React Native](https://img.shields.io/badge/React%20Native-0.81-61DAFB?logo=react&logoColor=white)](https://reactnative.dev/)
[![Expo](https://img.shields.io/badge/Expo-SDK%2054-000020?logo=expo&logoColor=white)](https://expo.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Google Sheets API](https://img.shields.io/badge/Google%20Sheets-API-34A853?logo=googlesheets&logoColor=white)](https://developers.google.com/sheets/api)

</div>

---

## Overview

Flippy Card is a mobile flashcard app built with React Native + Expo. Instead of running its own server and database, it stores every deck and card in a Google Sheet inside the **user's own Google Drive**. Users can study on their phone *or* edit their cards directly in the spreadsheet on the web — the app reads from that same source either way.

The result is a fully functional study app with **zero backend infrastructure** to run or pay for, and a data model that users completely own and can inspect, export, or edit at any time.

## Screenshots

> _Add your screenshots here — e.g. login, deck list, card editor, Flip Mode._

| Decks | Flip Mode | Manual |
|:---:|:---:|:---:|
| _screenshot_ | _screenshot_ | _screenshot_ |

## Features

- 🔐 **Google Sign-In** — one-tap login with the native Google account picker
- 📑 **Decks & cards** — create, edit, and delete decks (sheet tabs) and cards (rows)
- 🃏 **Flip Mode** — tap to flip a card in 3D, swipe left/right to move between cards, with scroll arrows for long text
- ↕️ **Sorting** — by date added, most recent, A→Z, Z→A, or shuffle
- ✅ **Multi-select delete** — long-press to enter selection mode, batch-delete from a bottom bar
- 🌍 **Localization** — automatic Korean / English based on device language
- 📖 **In-app manual & feedback** — built-in usage guide and a feedback form that opens the user's mail app
- ☁️ **Edit anywhere** — change cards in Google Sheets on the web and they sync to the app

## Architecture

The defining design decision: **the user's Google Sheet *is* the database.**

```mermaid
flowchart LR
    A[React Native App] -->|Google Sign-In<br/>drive.file scope| B[Google OAuth]
    A -->|REST: read / write| C[(FlippyCard Stack<br/>Google Sheet)]
    D[User edits in<br/>Google Drive web] --> C
    C --> A
```

- **No backend, no database.** All data lives in a spreadsheet called `FlippyCard Stack` in the user's Drive. Nothing to host, maintain, or pay for.
- **Privacy-respecting scope.** The app requests only the `drive.file` scope — it can access *only* the files it creates, never the user's other Drive content.
- **Swappable data layer.** The UI talks to a small async adapter interface (`createDeck`, `addCard`, `listDecks`, `listCards`, `updateCard`, `deleteCard`). A mock in-memory adapter was used to build and validate the entire UI first; switching to the real Google Sheets adapter was a one-line import change.

**Data mapping**

| App concept | Google Sheets |
|---|---|
| Deck | a sheet tab |
| Card | a row |
| Front / Back | columns A / B |

## Tech Stack

- **React Native + Expo** (SDK 54), **TypeScript**, **Expo Router** (file-based navigation)
- **react-native-reanimated** + **react-native-gesture-handler** — the tap-to-flip and swipe gestures in Flip Mode
- **@react-native-google-signin/google-signin** — native Google authentication
- **Google Drive API + Google Sheets API** — find/create the spreadsheet and read/write data
- **expo-localization** — device-language detection for i18n
- **expo-mail-composer** — feedback via the device mail app
- **EAS Build** — cloud builds and development clients

## Getting Started

> Requires a [development build](https://docs.expo.dev/develop/development-builds/introduction/) — the native Google Sign-In module does not run in Expo Go.

```bash
# 1. Install dependencies
npm install

# 2. Add your Google OAuth Web Client ID
echo "EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=your-web-client-id.apps.googleusercontent.com" > .env

# 3. Build a development client (Android)
eas build --profile development --platform android

# 4. Install the build on your device, then start the dev server
npx expo start --dev-client
```

You'll also need a Google Cloud project with the **Drive API** and **Sheets API** enabled, an OAuth consent screen (scope: `drive.file`), and two OAuth clients (Android + Web). See the [Google Sign-In setup docs](https://react-native-google-signin.github.io/docs/setup) for details.

## Roadmap

- [x] Google login + Sheets-backed CRUD
- [x] Flip Mode (tap to flip, swipe to navigate)
- [x] Sorting, multi-select delete, Korean/English localization
- [x] In-app manual & feedback
- [ ] Rich text (bold / highlight) on card faces
- [ ] Play Store release

## Author

**Emmanuel** — [@enochpark337](https://github.com/enochpark337)

Built as a learning-focused project exploring user-owned data architectures on mobile.
