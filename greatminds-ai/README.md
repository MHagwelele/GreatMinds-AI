# GreatMinds AI — Phase 1

Android-first Expo SDK 58 / React Native / TypeScript / Expo Router app. The existing project was retained; run commands from this directory (`cd greatminds-ai` from the repository root).

## Preview in GitHub Codespaces

Node 24 is available in the implementation environment. Install locked dependencies with `npm ci` if needed.

```sh
npx expo start --web
```

Open the URL for port 8081 in Codespaces' **Ports** panel (forward port 8081 if it is not listed). Metro prints the actual port if 8081 is occupied. Use a narrow browser viewport to see the mobile layout. Keep the terminal running; edit files for live reload.

For a physical phone:

```sh
npx expo start --tunnel
```

Tunneling needs internet access and Expo's ngrok integration (`@expo/ngrok`, which the CLI may offer to install). Scan the QR code with a compatible Expo Go version. This project uses SDK 58: check your installed Expo Go supports SDK 58; otherwise use an SDK 58 development build. The phone cannot reach a Codespace through the CLI's localhost/LAN URL. A tunnel can fail on restricted networks; web preview does not require it. Android/iOS device behavior has not been tested here.

## Try the milestone

1. Start → welcome → six consistent onboarding steps: level, relevant grade/year, goals, subjects, optional tools, summary.
2. Use back to revise choices. Continue to sign-up; switch to login if desired.
3. Authentication is visual only. Use sample values only. Buttons are disabled; **Explore demo** opens Home. No password is submitted or saved by the app.
4. Home shows the current week, a tip with session-only save and native sharing, selected subjects, and a clearly labeled demo balance/streak.
5. Five tabs open Home, Study, AI Tutor, Progress, Profile. Home's menu opens planned utilities. Future features have explicit placeholders.
6. In Profile, choose light, dark, or device appearance; edit preferences or leave demo.

## Architecture

- `src/app`: Expo Router stack routes and five-tab shell; native stack handles Android back.
- `src/data/learning.ts`: local subject options, grade/year choices, and daily tip.
- `src/state/app-state.tsx`: in-memory learning preferences and theme preference; no backend or persistent storage.
- `src/components/ui-kit.tsx`: shared screen, text, buttons, cards, choice cards, fields, progress, subject tile, header and logo.
- `src/components/tab-bar.tsx`: stable five-tab navigation.
- `assets/images/greatminds-logo.png`: supplied book/brain crop, also used by native splash and app configuration.

No animation is required for the milestone; stack transitions are disabled to respect reduced-motion use. Forms use keyboard-aware scrolling; screens use safe areas and constrained responsive content widths. Grade labels use the brief's Grades 1–6 / 7–12 mapping, without the boards' contradictory SS labels.

## Checks

```sh
npx tsc --noEmit
npx expo lint
```

Verified during implementation: TypeScript passed; Expo lint and direct ESLint passed; Metro compiled the web bundle; 17 screen URLs returned HTTP 200 with server-rendered HTML; Android JavaScript/Hermes bundle export succeeded (`npx expo export --platform android --output-dir /tmp/greatminds-android-build`). This export is a compilation check, not an installable APK. No test suite existed. Browser interaction/screenshot and physical-device QA remain outstanding.

## Scope and next task

No account system, analytics, AI calls, payments, music, camera, PDFs, or invented lessons are connected. All preferences and saved tips reset on reload. The source logo is a raster reference and should be refined before store release. Form fields are ephemeral and never submitted. The next small task is an offline five-question ICT quiz with explanations, results, review, retry, and meaningful state/scoring tests.
