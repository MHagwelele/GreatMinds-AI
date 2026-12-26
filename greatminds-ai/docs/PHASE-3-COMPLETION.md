# GreatMinds AI V1.0 · Phase 3 completion report

**December 26 follow-up.** Hosted Auth, password recovery, isolated profile and quiz persistence, XP and achievements now pass against the linked development database. Its 12 migration versions match the repository. The November report below is historical. See the [current acceptance results](TEST-RESULTS.md) for SDK updates, live-provider status and the remaining Android checks.


**November 30 Android acceptance update.** The physical signup test stopped at missing Supabase settings. The revised auth flow and UI have passed local regression checks. Hosted and device acceptance are pending. The [stabilization report](PHASE-3-STABILIZATION.md) supersedes the readiness assessment below for the current checkout.

## Executive summary

Phase 3A–3F is implemented for founder testing. A disposable local Supabase stack verified that a learner can create an account, complete onboarding, finish a quiz, receive 35 XP once, sign out, and restore the original result after signing in again and restarting the backend. A second learner could not read the first learner’s profile or history. That integration test supplied fixed questions. Live Gemini quality, hosted email delivery and physical Android behavior remain acceptance gates.

## Subphase and feature inventory

| Phase | Delivered | Evidence and remaining acceptance |
|---|---|---|
| 3A · Curriculum | Year-specific levels in Africa/Lusaka, curriculum editions, pathways, subject offerings, topics, subtopics, reviewed sources and objectives. Historical snapshots retain their original context. | Eleven migrations applied to disposable PostgreSQL 17. Year-boundary, ownership, source withdrawal and history fixtures passed. |
| 3B · Accounts | Email/password signup and sign-in, confirmation when enabled, code-based recovery, sign-out, native session restoration, protected routes, resumable onboarding, profile and appearance edits. | Real local Auth and PostgREST passed, including refresh and password change. Device storage and delivery to a hosted inbox remain open. |
| 3C · AI quizzes | Server-selected academic year, curriculum, edition, pathway and objectives. Multiple formats, CBC scenario groups, optional reviewed notes, deterministic and semantic grading, provisional marks, bounded retries and fallback. | Provider and assessment tests passed with mocked Gemini transport. A fresh live generation and semantic-marking sample remains open. |
| 3D · History | Durable issued quizzes and attempts, locked answers, original scenarios, choices, marks, explanations and elapsed time. Learners can resume, review, retry, filter or start a new quiz. | Local service restored the original quiz after restart. Lost-acknowledgement and draft-recovery tests passed. Fixed-size history pages were tested across 1,031 equal-timestamp attempts. |
| 3E · Progress | Transactional XP, levels, Lusaka learning days, current and longest streaks, eight achievements, subject accuracy and recent activity. | Database fixtures covered boundaries and achievements. Four concurrent completion requests across two eligible quizzes produced two ledger entries totaling 70 XP. |
| 3F · Dashboard | Authenticated learner name, level, subjects, XP, progress, streak, achievements and recent quizzes. Existing menu, XP position, tip, bottom tabs, music preview and Get Pro entry are preserved. | Browser fixture passed at 320×568 in dark mode and 412×915 in light mode with enlarged text. Native interaction remains a device check. |

## Architecture and data ownership

The Expo Router layout restores the session and learner profile before admitting the learner to protected routes. The app calls Supabase Auth and owner-scoped PostgREST reads directly. Profile and subject changes use one database transaction. Native refresh tokens and unfinished drafts use Expo SecureStore. Browser sessions stay in memory. Durable checked answers and quiz history live in PostgreSQL.

The app sends the learner bearer token to the GreatMinds HTTP server for quiz actions. The server verifies it against project Auth, looks up the current offering and approved topic, and validates the Gemini output before issuing an attempt. Unreviewed topics remain available as general practice. Raw uploaded notes stay out of quiz history. One generation has a shared deadline and a maximum of three provider calls, including retries and fallback.

The server withholds marking keys when issuing a quiz and reads the stored question when grading. The accepted answer and feedback are returned after the submission is recorded. Lost responses can be replayed. Uncertain semantic evaluations carry pending marks and a provisional score. Learners see synchronization failures and can reopen checked work from history.

## Database and rewards

Apply the files in `supabase/migrations/` in filename order. The test bootstrap under `supabase/tests/` is only for the disposable database fixture.

| Migration suffix | Data or operation |
|---|---|
| 00100_curriculum, 00200_rollout | Curriculum systems and editions, academic years, levels and availability, pathways, subjects, topics, outcomes, reviewed sources and catalogue projections. |
| 00300_learning, 00400_rewards | Profiles and subject links, generated quizzes, scenario and question snapshots, attempts, answers, results, progress, first completions, XP ledger, learning days and achievement tables. |
| 00500_catalogue, 00600_profile | General-practice offerings, subtopic relationships, profile timestamps and owner-derived atomic onboarding writes. |
| 00700_attempts, 00800_progress | Issue, open, submit, finish and retry transactions, history view, configurable reward policy, achievement criteria and owner-scoped summary. |
| 00900_grading, 01000_pathways | Single-question marking projection, independent provider and local quiz identifiers, Form 1–2 practice pathways and appearance updates. |
| 20261128000100_scheduled_levels | Restores the repository’s dated 2028 and 2029 availability entries. The active-year query controls when each becomes selectable. |

In **2026**, available levels are Forms 1–2 under CBC and Grades 10–12 under the previous curriculum. In **2027**, they are Forms 1–3 and Grades 11–12 respectively. Form 4 is unavailable in both years. The academic year changes at January 1 in Zambia. Availability and content verification are separate. Catalogue updates do not promote an existing learner or rewrite a completed quiz.

Composite foreign keys tie each learner’s attempts, answers and results to the issued quiz. RLS restricts private reads to the authenticated owner. Mobile roles cannot write grading snapshots or award XP. Privileged RPCs use owner IDs verified by the backend. The ledger’s unique learner/quiz key and serialized transaction protect duplicate and concurrent completions.

Eligible first completions earn **10 + 3 × correct answers + 10 when accuracy is at least 80%**. One retry adds a new attempt without repeating the first-completion award. The provisional level policy uses 100 XP per level. Each qualifying Zambia calendar day counts once. The initial achievements are First Steps, Getting Started, Subject Explorer, Consistent Learner, Dedicated Learner, High Achiever, Knowledge Builder and Century Club.

## Test evidence

The November 28 recovery record contains the service, database, browser and export results. The closeout run added a long-history regression and repeated the mobile compilation checks. Commands below run from the app directory.

| Command or check | Actual result |
|---|---|
| `npm run typecheck` and `npm run lint` | App/server TypeScript and Expo lint passed again after the final history change. |
| `npm run test:quiz` | Passed. Checks include generation validation, mixed formats, notes, scenario transitions, paused timers, back navigation, expiry, numeric equivalence, partial credit, review, retry, provider timeouts and overload. |
| `npm run test:foundation` and `npm run test:phase3` | Passed in recovery. Tests cover academic-year boundaries, identity scoping, snapshots, account lifecycle, draft interruption, reward arithmetic, duplicate submissions and lost responses. |
| `node scripts/test-history-page.cjs` | Passed in closeout. Traversed 1,031 attempts in order, without duplicates, using at most 26 rows per request. It also checked the in-progress and completed filters. This test is included in `test:phase3`. |
| `bash scripts/test-database.sh` | Passed on disposable PostgreSQL 17. All eleven migrations, RLS role switches, historical records, XP examples, streaks, achievements and concurrent awards passed. |
| `npm run test:phase3:local` | Passed against real local GoTrue, PostgREST, PostgreSQL and the Node server. Two synthetic accounts exercised registration, login, refresh, local recovery OTP, password change, profile restoration, answer locking, completion replay, history restoration, dashboard progress and isolation. Gemini responses were fixtures. |
| `node scripts/test-quiz-browser.cjs` | Passed with intercepted account and quiz responses on two phone-sized browser viewports. Exercised onboarding, settings, scenario dismissal/reopening, answer state, provisional results, review and retry. |
| `GREATMINDS_QUIZ_WEB=1 EXPO_OFFLINE=1 CI=1 npx expo export --platform android --platform web --max-workers 2 --output-dir /tmp/gm-phase3-closeout` | Both final exports passed. The Android Hermes bundle was 4,029,970 bytes. All 20 exported JavaScript and bytecode files passed a scan for privileged variable names and configured secret values. |
| `npm run test:ai:live` | Earlier attempt exited before reaching Gemini because the environment denied a loopback listener. Phase 2’s historical live samples remain separate. A charge-free quota for a new Phase 3 request has not been established. |
| Physical Android, hosted Auth/email, live OCR | Pending. The local OTP test exercised verification and password change. Email delivery, Android SecureStore and reinstall require the respective service or device. |

Earlier permission failures affected Docker and loopback HTTP. The subsequent disposable-database and real local Supabase runs passed. The database runner’s final assertion now uses standard grep. The older failure and the passing reruns are recorded in the tracker.

To reproduce browser QA, serve Expo Web on loopback using fixture configuration. Use a Chromium executable and `playwright-core` available to the test process. The browser harness intercepts the synthetic service requests.

```sh
EXPO_PUBLIC_SUPABASE_URL=https://accounts.example.test \
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_browser_fixture \
EXPO_PUBLIC_QUIZ_API_URL=https://quiz.example.test/quiz \
npx expo start --web --localhost --port 8094
# Separate terminal
EXPO_TEST_ORIGIN=http://127.0.0.1:8094 node scripts/test-quiz-browser.cjs
```

## Security and limitations

The server uses the Gemini key and privileged Supabase key. The mobile bundle uses public project settings and a learner-specific session. Catalogue reads, private history and privileged marking each have separate access controls. Server-side validation covers request sizes, question structure, scenario references, response formats and answer choices. The optional notes flow checks file type and size, uses a generic upload name, and lets the learner review extracted text. The configured extraction service must also validate uploaded bytes.

Device-local drafts restore unfinished responses on the same installation. Server-confirmed answers survive sign-out and account restoration. A browser reload requires sign-in. Provisional semantic results remain available for review and do not qualify for first-completion XP. Educator-reviewed coverage and an optional extraction service must be supplied separately. Music, billing and future study tools keep their existing preview status.

## Environment configuration

Use Node 24 and Expo Go compatible with SDK 58. In the Codespace, create missing local configuration files from the templates. Supply values in the ignored files using the editor.

```sh
cd /workspaces/GreatMinds-AI/greatminds-ai
npm ci
test -f .env.local || cp .env.example .env.local
test -f server/.env.local || cp server/.env.example server/.env.local
```

| Location | Variables | Configuration |
|---|---|---|
| App | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Development project URL and publishable key. USB testing can use local Supabase at `http://127.0.0.1:54321`. |
| App | `EXPO_PUBLIC_QUIZ_API_URL` | For the USB instructions below, use `http://127.0.0.1:3001/quiz`. |
| App, optional | `EXPO_PUBLIC_NOTES_API_URL` | HTTPS processor accepting a multipart file and returning JSON with a text field. Leave empty for topic-only quizzes. |
| Server | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Matching development project and its server-only privileged credential. |
| Server | `GEMINI_API_KEY` | Server-side provider key for the approved development quota. |
| Server, optional | `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, `QUIZ_SERVER_PORT`, `QUIZ_WEB_ORIGIN` | Configure provider models, backend port or an exact browser origin. Default port is 3001. |

For **local Supabase**, start Docker and run `npx supabase start` from the app directory. A fresh stack applies the timestamped migrations. To apply pending migrations to an existing local development stack, run `npx supabase migration up --local`. The database suite runs independently with `npm run test:db`. To reproduce the local Auth integration, make the Supabase CLI available as `supabase` or point `SUPABASE_TEST_CLI` to its executable, use a disposable stack with local email auto-confirm enabled, then run `npm run test:phase3:local`.

For a **hosted development project**, apply the same migrations in order, enable email/password Auth, configure the confirmation redirect and email delivery, and install the recovery template from `supabase/templates/recovery.html`. The app accepts the recovery code from that template. [Supabase local development](https://supabase.com/docs/reference/cli/supabase-start) · [Auth email templates](https://supabase.com/docs/guides/auth/auth-email-templates)

## Android through Expo Go

1. In two Codespace terminals opened in the app directory, run the backend and Metro.

   ```sh
   # Terminal 1
   npm run server
   ```

   ```sh
   # Terminal 2
   npx expo start --go --localhost --port 8081
   ```

2. In the **VS Code desktop** Ports panel, forward Codespace ports **3001** and **8081** to the same local port numbers on the computer attached to the phone. Keep the forwards private. For local Supabase, also forward **54321** to the same local port. Hosted Supabase uses its HTTPS project URL.

3. Enable USB debugging on the Android phone, connect it to the computer, open the compatible Expo Go app and accept the device authorization prompt. Run these commands **on the USB-connected computer** with Android platform tools installed.

   ```sh
   adb devices
   adb reverse tcp:3001 tcp:3001
   adb reverse tcp:8081 tcp:8081
   # Only when using local Supabase on port 54321
   adb reverse tcp:54321 tcp:54321
   adb shell am start -a android.intent.action.VIEW -d exp://127.0.0.1:8081 -p host.exp.exponent
   ```

   The device should appear as `device` in the first command. The reverse ports connect Expo Go to Metro, the quiz backend and, when used, local Auth. [Expo CLI](https://docs.expo.dev/more/expo-cli/) · [Running on an Android device](https://reactnative.dev/docs/running-on-device)

### Founder acceptance checklist

- Register test learner A, confirm email when enabled, choose a nickname, Form 2, a goal and Mathematics. Check that Home shows A’s selections and zero initial XP.
- Generate five questions without notes using an approved provider quota. Check the topic-alignment label, settings, automatic scenario opening when relevant, blue shortcut, timer, previous question and answer preservation.
- Leave after a checked answer. Reopen the attempt from history. Interrupt connectivity during a submission and retry. Confirm one result, the original explanations, marks and saved status. A fully correct eligible five-question quiz earns 35 XP and First Steps.
- Retry the quiz and check that lifetime XP stays unchanged. Check Home, Progress, recent activity, streak and achievements. Open a completed result from history.
- Force-close and reopen Expo Go, then sign out and back in. Check theme, profile, history and XP. Reinstall and sign in again to verify server-backed restoration. Check learner B sees only B’s own account data.
- Exercise recovery using a delivered email, large text, the keyboard, the hardware Back button, light/dark mode, small and larger screens, and camera/file permissions. With a configured extraction endpoint, review attached text before generation.

## Version control and readiness

Development branch is `codex/phase3a-foundation`. Local commits include `c5de935` (3A), `ab20b73` (3B), `6c2804f` (3C), `1c6eea6` (3D), `27b867a` (3E) `e5a6b2b` (integrated 3F and its acceptance fixtures) and `972bdea` (bounded history pagination). The final local review tag is `phase3-local-review`. The main checkout’s Git index is read-only and its branch reference still points to `ee512aa`. The source files are present in the shared workspace. The separate local repository under `.phase3-checkpoints/` preserves the commit chain. Its `phase3-local-review.bundle` is a portable incremental copy requiring the existing base commit `ee512aa`. Founder assets and parent-directory edits are outside those commits.

From this app directory, inspect the final checkpoint with `git -C .phase3-checkpoints show --stat phase3-local-review`. In a writable checkout, the following local fetch imports it as a separate review branch.

```sh
git fetch ./.phase3-checkpoints refs/tags/phase3-local-review:refs/heads/phase3-recovered-review
```

| Decision | Assessment |
|---|---|
| Implementation-complete | Yes, for the agreed Phase 3 scope. |
| Automated-test verified | Yes, for the recorded local service, database, mocked-provider and browser coverage. |
| Live-integration verified | Partial. Real local Supabase passed. Fresh live Gemini, hosted Auth/email and optional extraction remain open. |
| Ready for founder testing | Yes, with the development settings and device setup above. |
| Ready for Phase 4 or production | Hold pending live-provider and physical-device acceptance. Development stopped at Phase 3. |
