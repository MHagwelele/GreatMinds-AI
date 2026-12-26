# Phase 3 development tracker

**November 30 status.** Stabilization implementation checkpoint `d262b8a`. The configured physical Android learner journey is the open acceptance gate. Use the [setup guide](../PHASE-3-SETUP.md) and [stabilization report](PHASE-3-STABILIZATION.md). Historical results follow.

**November 28 final status.** Phase 3A–3F is implemented and locally verified. The complete report and Android launch commands are in [PHASE-3-COMPLETION.md](PHASE-3-COMPLETION.md). All eleven migrations passed on disposable PostgreSQL 17. The final history boundary fix is in checkpoint `972bdea`. App and server TypeScript checks, lint, the history regression and the combined Android/web export passed. The final local checkpoint is tagged `phase3-local-review` in `.phase3-checkpoints/`. The original branch reference remains at `ee512aa` because its Git index is read-only. Next action is the physical Android and live-provider acceptance checklist. The table and dated entries below preserve the development history.

Base branch `codex/phase3a-foundation` at `ee512aa`. The Expo application and these documents live in the greatminds-ai subdirectory of the repository. Founder archives, artwork and parent-level changes are outside the checkpoint scope.

| Phase | Recovered work | Continuation |
|---|---|---|
| 3A | Four migrations, catalogue projections, snapshots, RLS and fixture SQL | Restrict activation to approved years, add practice offerings and subtopics |
| 3B | In-memory onboarding and demo auth | Connect email auth, native session vault, profile and route guards |
| 3C | Real Gemini provider, bounded retries, semantic and deterministic assessment | Resolve learning context from the learner and catalogue on the server |
| 3D | Snapshot mapper and schema | Connect transactional creation, resumable answers, results and history |
| 3E | Ledger and first-completion constraints | Connect rewards, statistics, streaks and achievements |
| 3F | Existing approved UI and Phase 2 regression suite | Integrate dashboard, validate, document remaining gates |

Prior Phase 2 checks and older live-provider evidence are in PHASE2-FINAL-REPORT.md. Baseline foundation tests passed three direct checks. HTTP integration hit listen EPERM. Docker returned permission denied. Supabase connection variables are absent. Expo SDK 58 reference, Router and SecureStore documentation reviewed. npm registry DNS unavailable. The checkout Git index is read-only. Local checkpoints use a separate repository under .phase3-checkpoints. Next action is the 3A catalogue migration and tests.

3A catalogue migration 005 keeps future levels planned, supports nested topics and seeds explicitly general-practice subject offerings. Updated SQL and preview boundary fixtures. Targeted foundation tests passed. Docker SQL execution remains outstanding. Continuing with authentication and onboarding.

3B implemented password signup/login, recovery code flow, native SecureStore refresh-token rotation, protected routes, profile drafts and atomic authenticated subject selection. Browser preview uses memory-only sessions. Custom builds need expo-secure-store installed. PostgreSQL and live Auth tests pending. 3A checkpoint c5de935. Next is server-resolved generation context.

3C server resolves level, current academic year, subject edition and reviewed objectives from the database. Client curriculum claims cannot publish content. Configurable server fallback joins existing bounded retries. Targeted provider and semantic tests use mock transports. Authentication lifecycle mock passed. 3B checkpoint ab20b73. Next is authoritative attempts and review.

3D migration 007 and learning-attempts service persist issued questions/scenarios, individual locked assessments, result timestamps, elapsed time and repeat-safe retries. The player receives redacted questions before assessment. It checkpoints drafts in SecureStore and reopens in-progress/completed attempts from paged history. Typecheck, 14 reducer and 3 rendered player tests passed. 3C checkpoint 6c2804f. Next is the award transaction and dashboard projections.

3E migration 008 awards XP atomically from the first eligible result, serializes awards per learner, records Lusaka learning days, evaluates eight achievement definitions and exposes an owner-scoped summary. Provisional progression is 100 XP per level, configurable with the XP policy. History counts include retries; reward achievements count first eligible completions. 3D checkpoint 1c6eea6. Next is reward fixture validation and dashboard integration.

3F dashboard now reads authenticated recent activity, subject preferences, real progress, streak and achievements. Added result level-up feedback and a scoped single-question grading query. Android Hermes export passed. Original localhost checks hit EPERM; the same handlers now run using an explicit memory transport. Phase 2 tests pass in that mode. Live Gemini check stopped at EPERM before a provider call. SQL fixtures now include deduplication from four concurrent completion requests. 3E checkpoint 27b867a. Next is final integration, security and build validation.

## November 28 verification checkpoint

The active checkout has progressed through 3F. The original dated rollout directive includes 2028 and 2029. Migration 011 reinstates those future year-level pairs after migration 005. The current-year RPC applies them only from January 1 in Africa/Lusaka. It preserves historical profiles and continues to require reviewed content for a quiz-ready designation. In 2026 the menu offers Forms 1–2 and Grades 10–12. In 2027 it offers Forms 1–3 and Grades 11–12. In 2028 it offers Forms 1–4 and Grade 12. In 2029 it offers Forms 1–4. A-Level activation requires separate verification.

The fresh PostgreSQL 17 suite passes all eleven migrations, role/ownership cases, historical snapshot checks, calendar and reward fixtures. Four simultaneous completion requests across two quizzes produced two awards totaling 70 XP. The browser fixture passed at 320×568 dark and 412×915 light with enlarged text. This covers signup, onboarding and quiz navigation with intercepted service responses. Follow-up fixes align the quiz picker and backend with the selected pathway, pass the catalogue edition to generation, keep whitespace-only expired drafts synchronizable and show original choices on review. Final bundle and real local Supabase verification are in progress.

## Environment and Android acceptance

Run commands from `greatminds-ai/`. Use Node 24, the lockfile and Expo Go compatible with SDK 58. Install dependencies with `npm ci`. Put the public settings in the app's ignored `.env.local` and the backend settings in its ignored `server/.env.local`. The tracked examples contain the variable names.

| Location | Setting | Value or purpose |
|---|---|---|
| App | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Learner-accessible project URL and its publishable key. For the USB setup below, a local Supabase URL can use the forwarded loopback port. |
| App | `EXPO_PUBLIC_QUIZ_API_URL` | Use `http://127.0.0.1:3001/quiz` for the USB development route, or the HTTPS URL of your authorized backend ending in `/quiz`. |
| App, optional | `EXPO_PUBLIC_NOTES_API_URL` | HTTPS text-extraction endpoint for uploaded notes. Quizzes work without attachments. |
| Server | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | The same Supabase project as the app. |
| Server only | `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY` | Privileged Supabase key for trusted attempt transactions, and the Gemini generation/grading key. |
| Server, optional | `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, `QUIZ_SERVER_PORT`, `QUIZ_WEB_ORIGIN` | Override the model pair, loopback port (default 3001), or exact permitted web origin. |

1. For a fresh local development database, run `npx supabase start` from the app directory with Docker running. The CLI applies the timestamped migrations. For an existing **local development** stack with pending migrations, run `npx supabase migration up --local`. Use a development project with email/password enabled. Hosted testing also needs a configured confirmation redirect and email delivery. Set the recovery email template to the contents of `supabase/templates/recovery.html` so the app's code-entry flow receives the OTP.
2. Start the quiz backend in one terminal with `npm run server`. In a second terminal run `npx expo start --go --localhost --port 8081`. Keep both running. For a Codespace, use VS Code desktop's Ports panel to forward remote ports **3001** and **8081** to the same port numbers on the computer connected to the phone. Keep both forwards private. With local Supabase also forward its API port (normally **54321**). Hosted Supabase should use its HTTPS project URL.
3. On the computer attached by USB, enable Android USB debugging, accept the device prompt, and run the following. If using local Supabase, also run `adb reverse tcp:54321 tcp:54321` (substitute your actual API port at both ends).

```sh
adb devices
adb reverse tcp:3001 tcp:3001
adb reverse tcp:8081 tcp:8081
adb shell am start -a android.intent.action.VIEW -d exp://127.0.0.1:8081 -p host.exp.exponent
```

4. Register a test learner, verify the email if prompted, enter a nickname, select Form 2, a goal and a Mathematics offering, then finish onboarding. Confirm Home shows the learner and starts at zero XP. Also test password recovery using the emailed code in a development inbox.
5. Generate a five-question quiz. Check the scenario shortcut, keyboard, Back, timer, answer feedback and results. Leave after one checked answer and reopen it from **Quiz history → In progress**. Finish and review the original choices, responses, references and explanations. A 5/5 eligible first completion should earn 35 XP and First Steps. Repeat the quiz and confirm the award stays unchanged.
6. Background and reopen Expo Go, then sign out and sign back in. Check profile, theme, complete history, progress and XP. Sign in as a second test learner and confirm their history starts empty. Reinstall and sign back in with the first test account to check server restoration. A reinstall clears device-local draft text. Test large text, small screens, connectivity loss and retry on the device.

Supabase signup and data reads go to the project directly. Generation, marking and attempt changes go through the GreatMinds backend. The private Codespaces browser login and the learner's Supabase login are separate. The USB route above keeps the native quiz requests on the private forwarding path. [Expo SecureStore](https://docs.expo.dev/versions/v58.0.0/sdk/securestore/) · [Android USB reverse forwarding](https://reactnative.dev/docs/running-on-device) · [Supabase local CLI](https://supabase.com/docs/reference/cli/supabase-start)

## Current status

Implementation through 3F is ready for testing on a physical Android phone. Real GoTrue, PostgREST, the GreatMinds HTTP server and PostgreSQL ran together locally using disposable accounts. Registration, password login, refresh-token rotation, OTP verification/password change, sign-out, profile restoration, quiz snapshots, result restoration after a backend restart, XP idempotency, dashboard summary and a second learner's isolation passed. The provider supplied fixed questions in that test. Separate tests exercise the actual Gemini SDK with mock transports. The native Android Hermes export and Expo web export both passed. The Android bytecode is 4,029,763 bytes. A byte scan found neither privileged variable name nor the configured Gemini key in it.

**External checks still open.** The workspace has no hosted Supabase URL/keys. Hosted email delivery, device SecureStore, reinstall, Android keyboard, hardware back and permission prompts require the configured development project or phone. Browser sessions intentionally use memory and require a new sign-in after a full reload. Checked answers are retained by the server. Unchecked drafts are device-local. Text requiring uncertain AI marking stays provisional and earns no eligible-completion XP. The optional extraction service and educator-reviewed topic resources require their own configuration. General-practice offerings carry an explicit alignment label.

The previous live Gemini command exited 1 on November 24. The recovered tracker records a loopback permission failure before a provider call during that session. An earlier run's npm log gives only the exit status. Existing provider credentials do not establish a charge-free quota, so this recovery used no paid inference. Phase 2's prior live samples are historical evidence. A fresh live quiz and semantic grading check remains pending in the approved development quota.

The database and HTTP tests initially hit sandbox socket restrictions. The isolated reruns passed. The database runner now uses standard grep for its final concurrent-award assertion. Expo's offline/localhost CLI flags conflicted when supplied together. The loopback test used `EXPO_OFFLINE=1` with `--localhost`. Node emitted a nonfatal module-type warning for stripped TypeScript. No in-scope automated failure remains from those runs.

**Next checkpoint.** Use the Android guide above with two test accounts in the approved development environment. Record native restoration, email delivery, one real generated quiz and semantic grading. The hosted project, production data and GitHub remote have not been changed.

**3F checkpoint prepared.** Reconciled all eleven migration files and the real local Supabase test with the November 28 acceptance record. Verified the installed SecureStore package version against the cached npm tarball and pinned its SHA-512 integrity in the lockfile. TypeScript and lint passed in the final recovery checkout. The outstanding repository deliverable is the completion report and launch instructions.

**History boundary fixed after 3F checkpoint e5a6b2b.** The mobile history list now requests at most 26 rows, sorts by timestamp and UUID, and can page in both directions. It previously requested an ever-growing prefix, which could hide old attempts at the PostgREST row cap. A focused test traversed 1,031 attempts with identical timestamps exactly once, including the final partial page. Next action is final typecheck, lint and bundle verification for this mobile change.

**Founder documentation completed.** The app README now points to the current account-based experience. The completion report records all six phases, local versus mocked evidence, SQL and credential boundaries, configuration, Android USB commands and outstanding acceptance gates. Both TypeScript projects and lint passed after the history change. The combined Android/web export is the last compilation check.

**Final verification and handoff.** The combined export produced a 4,029,970-byte Android Hermes bundle. Scanning all 20 exported JavaScript and bytecode files found no configured privileged credential or privileged variable name. Checkpoints e5a6b2b and 972bdea preserve the integrated source and history correction. The report, README and this tracker accompany them at the final review tag. Pending acceptance covers hosted email, a charge-free live Gemini sample, optional OCR, physical-device storage, reinstall and interaction.

## Android authentication stabilization

Preflight on the existing Phase 3 branch traced the tester's message to the account client's pre-request guard. The app's private environment contains the quiz endpoint and optional notes field. Neither the project URL nor public Supabase key is supplied by file or process. The server has its Gemini configuration and lacks all three Supabase settings. Expo 58.0.23 and SecureStore 58.0.3 are installed. The project uses Auth and PostgREST over HTTPS directly. Its eleven migrations, guarded routes and secure refresh-token storage already exist. The 405×405 founder logo contains an opaque white exterior. No gear control is mounted by Welcome, Auth or the root navigator. Next milestone is validated, actionable configuration and the auth flow fixes.

Configuration and UI milestone. Expo config now checks the public settings and passes a validated project origin/key to Auth. A setup command identifies missing app and server fields without printing values. The app supports legacy anon keys, confirmation by code or an existing confirmation link, short-lived recovery retries and an inline password eye. Registration and reset validate email, password and code. The welcome logo now uses a smaller shared mark. The drawer, auth, splash and icons consume the same corrected PNG. An asset-level comparison passed for all 78,961 central pixels and every outer edge. Next action is auth, routing and regression verification.

Auth and regression milestone. The account service tests passed with mock Auth responses and a simulated vault, including confirmation, incorrect credentials, refresh recovery and password-policy retry. The rendered route tests passed for signed-out, incomplete and completed profiles, offline loading, resumed onboarding and editing. Phase 2 quiz and mocked provider tests passed (83). Light/dark composites of the corrected asset were inspected. The database rerun stopped at Docker socket permission, local Auth at missing Supabase CLI, and Chromium at a denied sandbox socket. Earlier successful real local integration remains separately dated. Next action is final export, setup guide and Android acceptance handoff.

**November 30 recovery.** The preceding session completed the setup guide, lint, both TypeScript projects, Android and web exports, and a scan of 22 emitted files. Android Hermes was 4,040,540 bytes. The setup check still reports the two missing public settings and three backend Supabase settings. The check now also rejects an anon or publishable key mistakenly entered for server-only reward operations. A new regression verifies immediate signup on an auto-confirm project, token storage and identity notification. All 12 Phase 3 tests passed using simulated Auth, storage or services as applicable. No schema change is needed. Next action is the local checkpoint and acceptance report.

**Stabilization closeout.** Checkpoint `d262b8a` preserves the reviewed code, templates, guide and tests. On November 30 all 99 distinct automated cases passed (83 quiz, 4 foundation, 12 Phase 3). Lint, both TypeScript projects and the combined Android/web export passed. The 4,040,581-byte Hermes bundle and 21 other JS, JSON and HTML outputs passed the privileged-setting scan. The web manifest contained the expected missing-settings message. The local review tag is `phase3-android-stabilization` in `.phase3-checkpoints/`. The next action requires the owner’s authorized development Supabase settings, email configuration and a physical-device run using the setup guide. Phase 3 acceptance is pending.

## December 12 recovery

The checkout includes a newer auth flow, a twelfth migration for automatic profiles, updated SDK 58 dependencies, an optional Google callback and an isolated development quiz preview. The app and server now have matching public Supabase settings. The server service key is absent. Public Auth settings and curriculum requests did not reach the project from this workspace. Email registration does not need that service key. The server needs it to persist graded attempts.

Restored compatibility with an authenticated learner whose profile row has not yet been created on an older schema. An empty owner-scoped read opens onboarding, which upserts the learner through the original RPC. A failed read still shows a retry. The setup check now validates the returned curriculum and treats Google availability as informational for email-based acceptance. Next action is targeted verification, migration review, Android/web bundling and documentation.

Validated the newer profile loader and read-only setup diagnostics with fixtures. Registration metadata now seeds only a bounded text nickname. The ordered migration backfills missing rows and preserves saved preferences. Added upgrade assertions for existing profiles, missing profiles, non-text metadata and long names to the disposable SQL suite. PostgreSQL execution of migration 012 is still pending because the local server binaries and Docker permission are unavailable here.

## December 26 hosted recovery

The linked development project passed the public Auth and five-level curriculum checks. Email confirmation is enabled. Two disposable learners passed hosted signup-code verification, session refresh, onboarding, password recovery and account isolation. An authenticated five-question quiz using fixture provider content persisted its answers, explanations, 35 XP and First Steps achievement across server restart and sign-in. Both test accounts were removed. All twelve migrations were already applied according to the owner's matched histories. Expo's online compatibility check passed after six SDK 58 package corrections. The remaining audit and Android acceptance evidence is tracked in [TEST-RESULTS.md](TEST-RESULTS.md).

Audit verification passed 107 local regression cases, two browser viewports, the isolated PostgreSQL suite, hosted integration and the matching 12-version ledger. Both TypeScript projects, lint, Expo Doctor (20/20), Android and web exports passed. Compatible security updates cleared all high and critical findings. Three moderate npm entries remain on the Expo fingerprint dependency path. The Android manifest and launch asset downloaded from Metro over loopback. Gemini model discovery passed. The exact next actions are the free-tier authenticated inference run, authorized inbox delivery, optional Google setup and the USB phone checklist in [TEST-RESULTS.md](TEST-RESULTS.md).
