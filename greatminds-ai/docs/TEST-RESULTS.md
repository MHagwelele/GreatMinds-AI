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

- **Live generation and grading.** Check the configured key’s project in Google AI Studio. Verify the free tier, billing disabled and a free allocation for the configured models. Then run the command below in the app directory. It issues one additional authenticated short-answer quiz using Gemini, submits an unrelated answer to each of five distinct questions, requires five confirmed zero-mark semantic grades, finishes the attempt, and checks all five stored answers and grades, the restored quiz and learning summary. The backend’s bounded retries apply. [Gemini billing](https://ai.google.dev/gemini-api/docs/billing)
- **Email delivery and Google.** Use an authorized inbox to verify the hosted templates and delivery. Google was disabled during the hosted run. Follow the owner steps in the Android guide.
- **Physical device.** Collect the device and Expo Go versions, sanitized logcat error, and phone-to-Metro and phone-to-API results. Check the development APK over USB, sign-in, restore after force-close and reinstall, themes, keyboard and navigation. Browser viewports and local bundle downloads do not establish physical acceptance.

```sh
GM_TEST_LIVE_GEMINI=confirmed-free-tier npm run test:phase3:hosted
```

## Railway and EAS readiness follow-up

| Check | Actual result |
|---|---|
| GitHub commit status and deployment record for `5492e3e` | Railway reported failure for the intended service. GitHub exposed the dashboard link and generic failure status. The first failing Railpack command is unknown. |
| Root lockfile install plan | `npm ci --ignore-scripts --dry-run --offline --no-audit --no-fund` accepted the manifests in an isolated directory and planned 838 packages. This is a local resolution check. |
| `docker build -t greatminds-quiz:phase3-verify .` | Built successfully. Node 24.24.0, UID 1000, backend-only `npm ci` installed 61 packages. Image inspection confirmed the two private dotenv paths, Expo, app assets, integration test and dist directory were absent. |
| Local Docker smoke with runtime variables, a read-only filesystem, 1 CPU and 256 MiB | A published port reached `/health` (200), returned five curriculum levels, denied an unsigned quiz (401), and rejected a text/plain quiz request (415). Docker reported 107.3 MiB at one sample. |
| `npm audit --prefix server/runtime --omit=dev --json` | Zero reported runtime vulnerabilities for the isolated backend lockfile at the time of the check. |
| `GM_TEST_LIVE_GEMINI=off npm run test:phase3:hosted` | Passed in 21.5 seconds. The shared fixture/live workflow successfully issued five short-answer questions, submitted five nonempty unrelated answers, checked each confirmed zero score, completed the attempt and verified every answer and grade after reopening. The unsupported size separately returned HTTP 400 with the safe quiz-length message. Supabase was live. Gemini was simulated. |
| `GM_TEST_HTTP=memory npm run test:quiz` and `GM_TEST_HTTP=memory npm run test:phase3` | 83 quiz cases and 21 Phase 3 cases passed, including request validation, rate limits, semantic grading and the preview configuration regression. |
| `npm run typecheck` and `npm run lint` | Application and server TypeScript checks passed. Expo lint passed. |
| EAS project and preview inventory | Remote UUID matched the checked-in UUID. Preview lists the public Supabase URL and publishable key. The quiz API URL is missing. |
| Mobile packaging | Both Android and iOS exports passed locally. Cloud compilation, signing and physical installation remain open. |

Only the five-question fixture route has been run in this follow-up. The confirmed-free-tier command above uses the same assertions with real Gemini. The deployed HTTPS service needs separate external verification. See the [Railway guide](RAILWAY-DEPLOYMENT-GUIDE.md) and [EAS preview guide](EAS-PREVIEW-BUILD-GUIDE.md).
