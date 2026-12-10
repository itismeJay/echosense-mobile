# EchoSense Mobile

EchoSense Mobile is the React Native (Expo) app that teachers, guidance counselors and school administrators use to receive and review EchoSense alerts. EchoSense classroom boxes listen for possible verbal aggression. When a box flags something, the backend records an alert and the app sends a push notification to the right staff. Staff open the alert, read the evidence and mark it handled.

Alerts are automated indicators. A person must always review them.

## Hosted URLs

| What | URL |
| --- | --- |
| Landing page + web dashboard | https://echosense-frontend.vercel.app |
| Backend API (used by this app) | https://echosense-backend-75h3.onrender.com |

The backend runs on Render's free tier. It sleeps after 15 minutes without traffic, and the first request after that can take 30–60 s.

## Repositories

| Repo | Role |
| --- | --- |
| [`echosense-edge`](https://github.com/itismeJay/echosense-edge) | Classroom box (edge device): audio capture, on-device detection, sends alerts |
| [`echosense-backend`](https://github.com/itismeJay/echosense-backend) | FastAPI REST API: auth, schools, classrooms, devices, alerts, reports, push |
| [`echosense-frontend`](https://github.com/itismeJay/echosense-frontend) | Web landing page and dashboard (Vercel) |
| [`echosense-mobile`](https://github.com/itismeJay/echosense-mobile) | This repo: Expo app for staff on Android/iOS |

## Features

### Everyone (teachers, counselors, admins, super admins)
- **Sign in** with email and password. The session is stored in the device's secure storage and restored on launch.
- **Forgot password?** opens the web app's reset page.
- **Clear login messages** for wrong credentials, an unverified email, an expired temporary password, an inactive school and an unreachable server.
- **Forced password change:** an account flagged `must_change_password`, or a 403 `password_change_required` response at sign-in or later, opens the Change password screen. The app can't be used until the password is changed, and the password rules are checked on the device first.
- **Automatic sign-out** when the session expires or the school is set to inactive, with a message that says why.
- **Home:** teachers see their own classrooms. Counselors and admins see the whole school, with rooms ranked by risk and recent activity. Tap a room for its details.
- **Alerts:** a *Needs review* tab and an *All* tab (history), with filters for severity, date range and classroom (super admins can also filter by school).
- **Alert detail:**
  - *What was said*: the transcript.
  - *How it was said*: acoustic evidence.
  - *Why it was flagged*: the severity reasons.
  - *What to do*: guidance for the staff member.
  - A red **Take action** banner when the edge box flags an alert for prompt action, including threat and self-harm reasons in plain words.
  - Who acknowledged the alert, and when.
- **Review workflow:** *Mark handled* saves the alert as resolved, and *Move back to Needs review* reopens it. Both work the same way as on the web dashboard.
- **Push notifications** (Expo push / FCM):
  - High alerts play a sound and vibrate. Medium and low alerts arrive silently.
  - Android notification channels for each type.
  - Duplicate notifications are suppressed.
  - Tapping a notification opens that alert.
- **My notifications:** each user picks which severities (High / Medium / Low) notify their phone. The app asks for confirmation before High is turned off. Every alert still appears in the app.
- **Reports:** daily, weekly or monthly summaries for one room or all visible rooms, which you can download and share as a PDF.
- **Settings / Profile:**
  - Role and school.
  - Change password and sign out.
  - Server connection status and notification permission status.
  - Light, dark or system theme.
- Teachers see a note when they have no rooms assigned.

### Guidance counselors
- School-wide alerts, home overview and reports.
- Analytics charts (log statistics).

### School administrators
- Everything counselors have.
- **Classrooms tab:** list rooms, open a room, and **Add device** by scanning the box's QR sticker with the camera (or typing the code). The app claims the box and shows its live status (*waiting for box → Online*). The app asks for camera permission and offers *Open settings* if it was denied.
- System info and technical details.

### Super administrators
- Everything admins have, across all schools. Each alert shows its school, and reports can be filtered by school.

### Development / demo builds
- A server switch on the login screen (*Live (Render)* or a *Local address*) for LAN testing. Plain HTTP is allowed only to private LAN addresses.
- A test notification screen.

## Tech stack

- Expo SDK 54, React Native 0.81, React 19, TypeScript, New Architecture
- Expo Router 6 (file-based routing, bottom tabs)
- axios for API calls, expo-secure-store for the session
- expo-notifications (Expo push + FCM), expo-camera (QR scan), expo-sharing + expo-file-system (PDF reports)
- react-native-chart-kit + react-native-svg (charts), Reanimated, Gesture Handler
- NativeWind v4 / `StyleSheet`, IBM Plex Sans
- EAS Build for APKs; Node's built-in test runner for tests

## System requirements

| Item | Requirement |
| --- | --- |
| Android | **Android 7.0 (API 24) or newer** (Expo SDK 54 default `minSdkVersion` 24) |
| iOS | iOS 15.1 or newer (Expo SDK 54) |
| Node.js | 20.19.x or newer (LTS); tested with Node 24 |
| Expo | Expo SDK ~54 via `npx expo` (no global install needed) |
| EAS CLI | `eas-cli` >= 18.8.1 (`npm i -g eas-cli`) for cloud builds |
| Push notifications | A physical device. Push doesn't work in Expo Go, so use a development build or an APK. |

## Install and run

```bash
git clone https://github.com/itismeJay/echosense-mobile.git
cd echosense-mobile
npm install
cp .env.example .env.local   # then fill in values
npm start                    # Expo dev server (scan the QR with a dev build)
npm run android              # build & run the native dev client on Android
npm run ios                  # build & run on iOS (macOS + Xcode)
npm run web                  # web preview
```

The app uses native modules (expo-camera, expo-dev-client, notifications), so run it in a development build (`npm run android` / `npm run ios`), not Expo Go.

Other scripts: `npm run typecheck`, `npm run lint`.

### Environment variables

These are names only. Values go in `.env.local`, which git ignores, or in the `eas.json` build profiles. Never commit `.env` files.

| Name | Purpose |
| --- | --- |
| `EXPO_PUBLIC_APP_ENV` | Build environment: `development`, `preview`, `demo` or `production`. Controls LAN/HTTP access and the server switch. |
| `EXPO_PUBLIC_API_BASE_URL` | Backend API origin. Must be HTTPS outside development. |
| `EXPO_PUBLIC_LOCAL_SERVER_URL` | Optional LAN server that development/preview builds start on. |
| `EXPO_PUBLIC_WEB_URL` | Web app URL. *Forgot password* opens `<this>/forgot-password`. |

## Build the APK

Android APKs are built with EAS (profiles in `eas.json`):

```bash
npm i -g eas-cli
eas login
eas build --platform android --profile preview   # installable APK, Live backend
```

Other profiles: `demo` and `lan-preview` (both APKs), `development` (dev client), and `production` (store build, auto-incremented version).

**Download APK:** [TODO link]

## Testing

```bash
npm test
```

This runs **237 tests** (Node built-in test runner, `tests/*.test.mjs`), all passing.

## Team

- **RB Jay Salamanes**, System Developer
- **Khirt A. Abapo**, Project Manager
- **Dharel Khin C. Melegrito**, System Analyst

BSIT 4B, Institute of Computing, Davao del Norte State College (DNSC).

[TODO: group #, official title, adviser]

## Academic note

EchoSense is an academic capstone project of the Institute of Computing, Davao del Norte State College (DNSC), 2026. It is a prototype made for research and educational purposes.
