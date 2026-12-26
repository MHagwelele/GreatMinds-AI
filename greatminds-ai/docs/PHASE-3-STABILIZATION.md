# Phase 3 Android stabilization report

**Decision on November 30, 2026. Phase 3 acceptance remains open.** The Android tester encountered a real configuration blocker before registration. The app and backend are ready to connect to an authorized development project. The current workspace still lacks that project's settings. A successful configured Android registration, session restore and durable quiz review are required for sign-off.

## Root causes and corrections

| Finding | Correction and evidence |
|---|---|
| Create Account stopped before contacting Auth. The app's private file supplied a quiz URL but neither Supabase setting. The backend retained its Gemini settings but had none of its three Supabase settings. | Expo validates the project origin and public key before passing them to the account client. The form identifies missing settings and disables submission. The setup command reports malformed keys, missing values, inconsistent project origins and an incorrect server key type without displaying values. |
| Email confirmation and recovery needed clearer paths on a phone. A rejected password update could consume the only recovery code. | Signup handles immediate sessions or emailed confirmation. Learners can enter or resend a signup code after reopening the app. Recovery keeps the verified session in memory while retrying a rejected password. The form validates input, prevents duplicate submissions and maps Auth errors to readable messages. |
| The 405×405 founder PNG had an opaque white border outside its dark rounded tile. Both affected screens rendered that asset. | A transparent, antialiased perimeter replaced the opaque border. A built-in image edit supplied an edge mask. The final asset retains the founder's original center. All 78,961 pixels in the central 281×281 matched the source, including the brain, book and blue accent. Every outer canvas pixel is transparent. Light and dark composites were visually inspected. The splash, icons, welcome, auth modes and drawer use the same asset. In-app marks use a shared component with square dimensions and contain scaling. |
| The standalone password action took a full row. The large logo and card titles reduced visible welcome content. | The eye/eye-off control is inside the field with a 48-point touch target and a changing accessibility label. Passwords start hidden. Auth can scroll and Android uses keyboard resize. The welcome hero is smaller, headings are more compact and the safe-area footer keeps the account action outside the scrolling cards. |
| A floating gear was reported on the phone. | Source inspection found no gear rendered by Welcome, Auth or the root layout. The dashboard drawer has a settings icon on its own route. Android or Expo overlay attribution still needs observation on the affected phone. |

## Authentication and database integration

The app uses the Supabase Auth and PostgREST HTTP APIs through its existing account service. Expo 58.0.23 and SecureStore 58.0.3 are installed. The implementation has no dependency on `@supabase/supabase-js`. Expo bundles the public project settings. Privileged Supabase and Gemini settings belong to Node. Mobile session restoration uses a rotating project-scoped refresh token in SecureStore. The app holds access tokens in memory. Sign-out clears device storage and requests revocation. Protected routes require an authenticated identity and completed onboarding for dashboard and history. Account restoration loads the learner's persisted profile and selected subjects.

**Migrations prepared or applied during stabilization: zero.** All eleven existing migrations were reviewed against these changes. The single learner ID primary key, transactional profile upsert, owner-scoped RLS and restricted database functions already support the required account flow. Question, scenario, options, learner answer, correct answer, grading and explanation snapshots support history. The backend verifies the caller and uses trusted grading results. Database completion and ledger constraints enforce a single eligible award. The signup email template was added to local Supabase configuration. The recovery template already exists. The hosted project needs dashboard configuration for both.

The 2026 selector still offers Forms 1–2 and Grades 10–12. The 2027 selector offers Forms 1–3 and Grades 11–12. The catalogue maintains separate subject and content verification. Stabilization did not alter curriculum data or progression policy.

## Test evidence

| Scope and command | Actual result |
|---|---|
| `npm run typecheck` and `npm run lint` | Passed on November 30, including the app and server TypeScript projects. |
| `GM_TEST_HTTP=memory npm run test:quiz` | 83 passed on November 30. Includes settings, optional notes validation, CBC scenarios, timer, grading, explanations, result/review/retry logic and provider failure handling. Provider responses and HTTP transport were controlled. |
| `GM_TEST_HTTP=memory node --experimental-strip-types server/foundation.test.mts` | 4 passed on November 30. Covers Lusaka year boundaries, incomplete configuration, authenticated owner-scoped reads and history snapshot construction. |
| `GM_TEST_HTTP=memory npm run test:phase3` | 12 passed on November 30. Covers missing/invalid config, both signup modes, invalid credentials, confirmation/resend, recovery retries, session restoration and logout, rendered route guards, saved onboarding step, draft recovery, history pagination, reward formula and a two-account mocked persistence journey. |
| `npm run check:setup` | Exited 1 in the real workspace and identified the absent app and server Supabase settings. Isolated CLI checks with test-only settings exited 0 for a well-formed pair, 1 for the wrong server key type, and 1 for different project origins. No network call is made by this check. |
| Logo comparison | Both native-size PNGs were decoded. All central pixels matched. Perimeter colour and alpha passed. Native physical rendering still needs a retest. |
| Expo exports | The November 28 configured-fixture Android/web export passed. Android Hermes was 4,040,540 bytes. A scan of 22 emitted JS, bytecode, manifest and HTML files found zero occurrences of the checked privileged names and configured secret literals. |
| `GREATMINDS_QUIZ_WEB=1 EXPO_OFFLINE=1 CI=1 npx expo export --platform android --platform web --max-workers 2 --output-dir /tmp/gm-stabilization-1130` | Passed on November 30 with the actual unconfigured workspace. Android Hermes was 4,040,581 bytes. The web export contained the missing-settings diagnostic. All 22 JS, Hermes, JSON and HTML outputs passed the same privileged-setting scan. |
| `npm run test:db` | Earlier disposable PostgreSQL 17 run passed all eleven migrations, RLS/ownership, history and reward assertions. Four concurrent finishes produced two eligible awards totaling 70 XP. The stabilization rerun stopped before executing SQL because Docker access was denied and local server binaries were unavailable. |
| `npm run test:phase3:local` | Earlier real local GoTrue/PostgREST run passed signup, password change, profile persistence, history after backend restart, 35 XP once and second-account isolation, with a fixed question provider. The stabilization rerun stopped before reaching Auth because the Supabase CLI was unavailable. |
| `node scripts/test-quiz-browser.cjs` with Chromium and Playwright | The earlier two-viewport run passed at 320×568 dark and 412×915 light. The extended welcome and password-toggle assertions have not run in a browser. Chromium startup was blocked by the sandbox socket restriction. |
| Hosted Auth, live Gemini, optional OCR and Android | Hosted credentials and physical Android are unavailable here. A charge-free live Gemini call was not established. No fresh provider, inbox, extraction or device result is claimed. The tester's original Android run established the signup blocker and visual defects. |

The 99 passing tests above are distinct cases. Mock storage, rendered route components and memory HTTP transport do not exercise Android's actual keyboard, SecureStore, email delivery or network.

## Changed files

Paths are relative to the Expo app directory. The original Git workspace has additional earlier Phase 3 work and founder files.

| Area | Files |
|---|---|
| Config and dependencies | `.env.example`, `.gitignore`, `app.config.js`, `app.json`, `package.json`, `server/.env.example`, `server/index.mts`, new `scripts/check-setup.cjs` and `scripts/supabase-config.cjs` |
| Authentication and templates | `src/services/account.ts`, `src/app/auth.tsx`, `supabase/config.toml`, new `supabase/templates/confirmation.html` |
| Logo and UI | `assets/images/greatminds-logo.png`, `src/components/ui-kit.tsx`, `src/components/dashboard-icon.tsx`, `src/components/dashboard-overlays.tsx`, `src/app/welcome.tsx` |
| QA | `scripts/test-account.cjs`, new `scripts/test-account-ui.cjs`, `scripts/test-quiz-browser.cjs` |
| Owner documentation | `README.md`, new `PHASE-3-SETUP.md`, `docs/PHASE-3-PROGRESS.md`, `docs/PHASE-3-COMPLETION.md`, this report |

## Owner activation and Android verification

1. Select the authorized development project in Supabase. Copy its project URL and publishable key into the app's ignored `.env.local`. Add the corresponding URL, public key and server-only secret to the ignored `server/.env.local`. Preserve the Gemini settings. The setup guide lists every name and the accepted legacy alternatives.
2. Enable the Email provider and signups. Configure the confirmation and recovery templates, a working test inbox and any approved confirmation landing URL. Link the CLI only to the development project, inspect `npx supabase migration list` and `npx supabase db push --dry-run`, then apply reviewed pending migrations there with `npx supabase db push`.
3. Stop the old backend and Metro. From the app directory, run `npm run check:setup` then `npm run server` in terminal one. Run `npx expo start --go --clear --localhost --port 8081` in terminal two. Use `EXPO_PUBLIC_QUIZ_API_URL=http://127.0.0.1:3001/quiz` for USB development. Forward ports 8081 and 3001 privately to the USB-connected computer. Include 54321 when using local Supabase.
4. On that computer run the following with SDK 58-compatible Expo Go installed.

```sh
adb devices
adb reverse tcp:8081 tcp:8081
adb reverse tcp:3001 tcp:3001
# For local Supabase only
# adb reverse tcp:54321 tcp:54321
adb shell am start -a android.intent.action.VIEW -d exp://127.0.0.1:8081 -p host.exp.exponent
```

5. Follow the physical checklist with two development accounts. Verify light/dark branding, keyboard and accessible controls. Register, confirm, recover, interrupt and resume onboarding, restart and restore the session. Complete an eligible quiz, review its answers and explanations, retry and check XP. Reinstall on a test device and sign in again. Verify the second learner sees only their own records. Record the device, app version and observed results. [Step-by-step setup and Android checklist](../PHASE-3-SETUP.md)

## Readiness and version control

| Status | Assessment |
|---|---|
| **COMPLETED AND VERIFIED** | Configuration diagnosis, setup diagnostics, logo pixel correction, local automated checks and bundling. Existing schema and data isolation have earlier disposable-database evidence. |
| **IMPLEMENTED BUT NOT LIVE-VERIFIED** | Revised confirmation and recovery experience, inline eye, protected onboarding and welcome layout on the affected phone. Live Gemini generation and optional extraction remain open. |
| **PENDING EXTERNAL CONFIGURATION** | Development project credentials, hosted mail delivery and migration confirmation. Configured Android registration, SecureStore restoration, cross-account isolation, persistent review and exactly-once XP are the acceptance gates. |
| **FAILED — REQUIRES CORRECTION** | The original physical signup test failed. Its environment still needs the project settings. No software assertion remains failing in the completed automated suites. |

The local stabilization implementation checkpoint is `d262b8a` on `codex/phase3a-foundation` in the writable checkpoint repository under `.phase3-checkpoints/`. The working files are in the shared checkout. Its original Git index is read-only and its branch pointer remains at `ee512aa`. No push, public deployment, paid provider call or production migration was made. Phase 4 remains on hold.
