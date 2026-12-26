# Phase 3 stabilization test results

## Hosted development project · 26 December 2026

| Command | Result |
|---|---|
| `npm run check:setup` | Passed app/server configuration validation without printing credentials. |
| `npm run check:setup -- --auth` | Passed over HTTPS. Five curriculum levels, email confirmation enabled, Google disabled. |
| `npm run test:phase3:hosted` | Passed in both runs (13.2 s and 13.5 s). Two randomly named disposable users signed up through generated signup codes. The test verified automatic profiles, saved onboarding, refresh, sign-out/sign-in, password recovery and isolation. Both accounts were cleaned up. |
| `npx --no-install expo install --check` | Passed online after aligning six packages in SDK 58. |

The hosted quiz travelled through the authenticated Node routes and real Supabase Auth, PostgREST and PostgreSQL. Five correct answers earned 35 XP, one completion, a one-day streak and First Steps. Repeated finish preserved the single reward. After backend restart, the original questions, learner answers, reference answers and explanations were readable only by the owner. The Gemini transport supplied deterministic content. Signup and recovery used real verification codes without sending mail. Inbox delivery, on-device session storage and a Google consent round trip need separate tests.

## Regression and dependency checks

| Command | Actual result |
|---|---|
| `supabase migration list --linked` | The read-only CLI returned JSON. Comparing its local and remote version arrays with the filenames confirmed all 12 versions match. |
| `bash scripts/test-database.sh` | Passed on an isolated PostgreSQL database. Curriculum, grants and RLS, history, profile creation/backfill, streaks, achievements and account deletion passed. Four concurrent finishes for two eligible attempts produced two ledger rows totalling 70 XP. |
| `npm run typecheck` and `npm run lint` | Passed both TypeScript projects and Expo ESLint. |
| `npm run test:quiz` | Passed 83 cases covering settings, notes, scenarios, timer, answers, provider validation, retry and evaluation. Local HTTP and fixture provider responses. |
| `GM_TEST_HTTP=memory node --experimental-strip-types server/foundation.test.mts` | Passed 4 foundation tests. |
| `GM_TEST_HTTP=memory npm run test:phase3` | Passed 20 tests covering accounts, Google PKCE, routes, history, rewards and recovery. Auth and network fixtures. |
| `npx --yes expo-doctor` | Passed 20/20 checks. |
| `npm audit --json` | Before compatible fixes, 11 entries including one critical and one high. After fixes, 3 moderate entries, zero high and zero critical. The remaining findings cause exit code 1. Details in the technical audit. |
| `NODE_PATH=/tmp/gm-phase2-browser/node_modules CHROMIUM_PATH=/tmp/chromium node scripts/test-quiz-browser.cjs` | Passed at 320×568 dark and 412×915 light with larger text. Covered fixture signup, OAuth and onboarding, scenarios, partial marks, unavailable evaluation, results, protected history routing and retry. |
| Android Metro on loopback | With synthetic app settings and `npx --no-install expo start --go --localhost --port 8094 --max-workers 2`, the Android manifest returned HTTP 200. Fetching its launchAsset URL returned HTTP 200 and streamed 9,064,436 bytes of JavaScript. |
| Gemini model metadata | A read-only SDK `models.get` request recognized the configured model and returned support for generation. No inference ran. |

### Android and web exports

`CI=1 EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 GREATMINDS_QUIZ_WEB=1 npx --no-install expo export --platform android --platform web --max-workers 2 --output-dir /tmp/gm-dec26-export` passed. The Android Hermes bundle was 4,094,439 bytes. A local byte comparison found neither configured privileged key in the 74 exported files or the 12 files selected for publication. Both private environment files are ignored. Exports and the temporary browser tooling used the separate /tmp filesystem. The workspace had 7.8 GiB available at preflight and 7.5 GiB after validation.

### Remaining acceptance

- **Live generation and grading.** Check the configured key’s project in Google AI Studio. Verify the free tier, billing disabled and a free allocation for the configured models. Then run the command below in the app directory. It issues one additional authenticated short-answer quiz using Gemini, submits an unrelated answer, requires a confirmed zero-mark semantic grade, and checks the stored answers, grade, history and summary. The backend’s bounded retries apply. [Gemini billing](https://ai.google.dev/gemini-api/docs/billing)
- **Email delivery and Google.** Use an authorized inbox to verify the hosted templates and delivery. Google was disabled during the hosted run. Follow the owner steps in the Android guide.
- **Physical device.** Collect the device and Expo Go versions, sanitized logcat error, and phone-to-Metro and phone-to-API results. Check the development APK over USB, sign-in, restore after force-close and reinstall, themes, keyboard and navigation. Browser viewports and local bundle downloads do not establish physical acceptance.

```sh
GM_TEST_LIVE_GEMINI=confirmed-free-tier npm run test:phase3:hosted
```
