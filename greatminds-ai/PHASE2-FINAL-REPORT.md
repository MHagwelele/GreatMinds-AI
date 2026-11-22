# GreatMinds AI v1.0 · Phase 2 development report

22 November 2026 · **PARTIALLY COMPLETE**

The app generated real quizzes, validated them at the API boundary and handled the tested quiz lifecycle. The release blocker is device access to the configured API. Local port 3001 was healthy. An unauthenticated request to the corresponding forwarded health URL returned HTTP 302. No physical Android device was available. Optional OCR also lacks a configured service.

## Initial condition and scope

The repository started on main at 9a65938 with a modified root README, untracked design references, documentation, starter archive and the entire Expo app. The local branch codex/phase2-completion captured the app baseline in 9035dc7 before application edits. Root-level owner changes remain outside the Phase 2 commits. No push or deployment took place.

The audit covered SDK 58 Router screens, onboarding and learning preferences, Home, theme and safe areas, optional notes and file pickers, the quiz creation sheet, network adapters, HTTP server, Gemini SDK, shared runtime schema, attempt reducer, player, results, review and prior tests. The existing UI and scenario design reference guided the changes. Accounts, music, premium previews and persistent rewards remain outside quiz scope.

## Changes and verification

| Area | Result | Evidence |
| --- | --- | --- |
| Generation | PASS | Server-only Gemini, validated question count, settings, IDs, explanations and scenario references. One regeneration for an invalid completed candidate shares the original deadline. Safety blocks, upstream rate limits and transport failures terminate the operation. The mobile request lock prevents overlapping generation. |
| MCQ and True/False | PASS | Single-answer marking uses option IDs. One wrong selection shows one incorrect option and one correct option. Runtime checks reject duplicate labels after normalization, swapped Boolean labels and equivalent numeric distractors in applicable Mathematics questions. Multiple-select retains its separate marking rules. |
| Text and mathematics | PASS | Text accepts normalized whitespace, case, typographic apostrophes and explicit aliases. Numeric questions compare fractions, decimals, scientific notation and percentages using bounded integer arithmetic. Absolute tolerance applies when stated in the supported prompt format. Required forms and units retain controlled answers. Unsupported numeric expressions can enter review. |
| Scenarios and timer | PASS | Auto-introduction, shared and distinct contexts, blue-dot reopening, draft/grade retention, previous/next, reading pauses, quit cancellation, elapsed background time and timeout covered by reducer and interface tests. Previous uses the upper-left back control after the first question. Quit remains in the footer. |
| Results | PASS | A five-question browser attempt produced 4/5 after one wrong answer. Review showed the submitted response. Retry restored the introduction, reset state and made no second generation request. New Quiz returned to creation. Existing score ring and zero XP retained. |
| Layout and design | PASS on Expo Web | The shared progress indicator can expand vertically in a flex container. The audited player already enclosed it in a six-point frame. Rendered tests measured the progress-to-question gap and checked horizontal overflow on two phone-sized viewports. The UI retains the blue scenario control, theme-aware surfaces and symbol-plus-colour feedback. No new colour palette. |
| Optional notes | PASS with fixtures; live extraction BLOCKED | MIME/type, fallback extensions, available byte counts, empty or missing files, missing endpoint, empty/oversize extracted text and normal generation without notes are handled. Changing subject discards a pending attachment. The mobile adapter retains reviewed text in memory. The processor must validate the actual uploaded bytes. |

## Zambia curriculum coverage

Onboarding distinguishes Grades 1–6, Ordinary Secondary Forms 1–4 and Advanced Secondary Forms 5–6. The ordinary-level practice catalog includes Natural Sciences and Agricultural Science pathways. Lower-primary integrated learning areas and upper-primary subjects have separate lists. Home, onboarding and quiz creation use the same profile filter. English Language and Information and Communication Technology use their full names. Computer Science remains a separate subject outside the supported catalog. The catalog is a practice subset. [2023 Zambia Education Curriculum Framework, sections 4.2 and 4.3](https://library.cdcrepository.info/general-resource.php?id=1) · [Ministry secondary structure update](https://www.edu.gov.zm/?p=10772)

Fourteen starter targets have an explicit form, subject, topic and paraphrased competency. The quiz request carries the selected level, form, pathway, curriculum and target to the provider. Custom topics and unmapped years are labelled general practice. Forms 3–6 have no verified targets in this release. Learners can continue with general practice. [Form 1 materials](https://library.cdcrepository.info/browse.php?grade=f1&level=secondary) · [Form 2 materials](https://library.cdcrepository.info/browse.php?grade=f2&level=secondary)

| Subject | Form 1 target | Form 2 target | Source |
| --- | --- | --- | --- |
| Mathematics | Algebraic expressions | Simultaneous equations | [Form 1 Mathematics I](https://library.cdcrepository.info/resource.php?id=575), [Form 2 Mathematics I](https://library.cdcrepository.info/resource.php?id=543) |
| English Language | Reading for supporting details | Reading for main ideas | [English Language syllabus](https://www.edu.gov.zm/wp-content/uploads/2025/04/ENGLISH-SYLABUS-FORM-1-4-O-LEVELCAMERA-READY.pdf) |
| Biology | Biological organisation | Experimental design | [Biology syllabus](https://www.edu.gov.zm/wp-content/uploads/2025/02/CAMERA-READY-O-LEVEL-BIOLOGY-SYLABUS-5-02-2024-FINAL-CORRECTED-FOR-PRINTING.pdf) |
| Chemistry | Laboratory safety | Chemical bonding | [Chemistry syllabus](https://www.edu.gov.zm/wp-content/uploads/2025/04/CHEMISTRY-SYLLABUS.pdf) |
| Physics | Physical quantities | Wave motion | [Form 1 module](https://www.edu.gov.zm/wp-content/uploads/2025/02/Physics-Teaching-Module-Form-1Highridge-Feb-2025-1.pdf), [Form 2 module](https://library.cdcrepository.info/resource.php?id=528) |
| Civic Education | Civic duties and participation | Credible elections | [Civic Education syllabus](https://www.edu.gov.zm/wp-content/uploads/2025/04/CIVIC-EDUCATION-SYLLABUS-SCIENCE-O-LEVEL-SYLLABUS-FORM-1-4.pdf) |
| Information and Communication Technology | Choosing ICT tools | File compression | [ICT syllabus](https://www.edu.gov.zm/wp-content/uploads/2025/04/ICT_ORDINARY-LEVEL-SYLLABUS-FORMS-1-4.pdf) |

## Test record

| Check | Status | Result |
| --- | --- | --- |
| Baseline npm run test:quiz | PASS | 54 passed, 0 failed after granting local socket access. Two initial sandbox failures were listen EPERM. |
| Final npm run test:quiz | PASS | 64 passed, 0 failed. Model/client 20, creation and notes 12, attempt lifecycle 13, component tree 3, HTTP/provider 16. Synthetic provider data, real SDK serialization and loopback HTTP. |
| Rendered browser checks | PASS | 2 passed, 0 failed. 320×568 dark and 412×915 light with larger text. Mock generation transport. |
| npm run typecheck and npm run lint | PASS | App and server TypeScript projects, Expo ESLint. |
| npm run test:ai:live | PASS | Three real Form 2 HTTP quizzes on an isolated loopback server using the configured gemini-3.5-flash-lite model. Five MCQs each for ICT, Mathematics and English Language with 1, 1 and 2 scenarios respectively. No notes or provider output logged. |
| Local browser to real Gemini to results | PASS | A separate five-question Mathematics run exercised the Expo Web creation screen, real POST /quiz, Gemini validation, question UI and 5/5 results. The browser harness routed its request to the isolated local server for this check. |
| Android and iOS production export | PASS | Expo produced Hermes bundles for Android (3,958,792 bytes) and iOS (3,730,542 bytes). The configured provider key literal was absent from both bundles. |
| Signed native binaries | NOT TESTED | Verification covered production bundling. No APK, AAB or IPA was built or installed. |
| Configured Codespaces forwarding | BLOCKED | Unauthenticated forwarded health returned 302. Local health returned 200, provider Gemini, configured true. |
| Physical Android; native iOS interaction | NOT TESTED | **NOT VERIFIED — PHYSICAL DEVICE REQUIRED**. |
| Live OCR | BLOCKED | EXPO_PUBLIC_NOTES_API_URL is empty. No extraction claim or fallback. |

Earlier live runs encountered sandbox network restrictions, an upstream failure and two invalid Mathematics candidates. After tightening the single-format schema and passing a validation hint on regeneration, the three-subject HTTP run passed. A live sample establishes connectivity and contract compliance for those requests. Factual correctness and semantic uniqueness of arbitrary model-generated content require ongoing educator review.

To reproduce the browser check, run Expo Web locally (port 8094 by default), configure a quiz URL, make playwright-core available to Node and set CHROMIUM_PATH to a Chromium executable. Run node scripts/test-quiz-browser.cjs. EXPO_TEST_ORIGIN selects a different local Expo origin. QA tooling was installed under /tmp with no mobile dependency changes.

The native export ran with npx expo export --platform android --platform ios --max-workers 2 --output-dir /tmp/greatminds-phase2-final-native. Only .env.example templates are tracked.

## Security and operational limits

The server binds to loopback, validates input before provider work, limits HTTP body size, bounds concurrency and request frequency, restricts browser origins and uses no-store responses. The Gemini key stays in the server process. Upload text, generated questions and credentials are excluded from normal logs. The mobile app only receives public endpoint URLs. Authentication of remote learners and per-account quotas are prerequisites for a shared deployment. Client-declared file sizes are advisory, and the notes service must enforce its own size, content and retention limits.

The scoring model can identify structural duplicates and supported numeric equivalence. Semantic ambiguity in arbitrary prose distractors, unrestricted symbolic maths and essays require further assessment. This release supports multiple choice, multiple select, True/False, short answer and fill-in-the-blank, plus mixed generation. Long-form marking and practical assessments belong to a future phase.

## Release and Phase 3 prerequisites

1. Verify an owner-approved authenticated mobile route to the backend, from a physical phone outside Codespaces. Exercise one generated quiz through that route and confirm network failure and retry.
2. On Android, test hardware back, IME and large system fonts, safe areas, background/resume, timeout, scenario scrolling, picker cancellation and permission denial. Repeat the core flow on iOS.
3. Enable the optional extraction service only after verifying accepted file types, server-side byte limits and data retention. Quiz creation without notes already works.
4. Obtain educator review of representative generated questions and extend the source-backed target catalog before claiming broader syllabus coverage.

Local checkpoints: 9035dc7 baseline, 6c698c7 backend validation, 40ede78 numeric grading, e568872 scenario navigation, dd0ddd4 curriculum/UI integration and c0c6aba repeatable browser QA. The execution log records final build evidence and checkpoint status.
