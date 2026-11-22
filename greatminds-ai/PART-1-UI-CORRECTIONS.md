# Phase 2A Part 1 — November 14, 2026

Implemented only creation/settings corrections. Scenario reading and results were not redesigned.

## Changes

- `src/app/quiz.tsx`: Quiz header/back, subject and topic dropdowns, separate optional custom topic, notes below topic controls, GO opens a bounded scrollable bottom-sheet modal. Retains all six supported formats, three difficulties and 5/10/15/20 counts. Automatic scenario flag replaces competing mode choices. Home subject preselection remains editable. Actual API request includes settings and only nonempty optional notes. Explicit retry retains settings; preview remains development-only.
- `src/components/quiz-dropdown.tsx`: themed rounded fields, drawn downward chevrons, scrollable modal choices, accessibility labels/state and Android back dismissal.
- `src/components/quiz-notes.tsx`: compact optional notes section, upfront indication when extraction is unconfigured, avoids opening pickers without an extraction endpoint. Existing extraction/review path retained.
- `src/services/quiz.ts`: detects redirect/HTML login responses and explains access, routing and forwarded-server failures. No sample fallback.
- `server/provider.mts`: safe credential/model-access diagnostics, without exposing provider responses or keys.
- `scripts/test-quiz-creation.cjs`: regression coverage for login redirects/HTML, endpoint access errors, and newline/apostrophe preservation.
- `src/components/quiz-player.tsx`, `src/components/scenario-overlay.tsx`, `src/app/(tabs)/home.tsx`, `src/app/(tabs)/study.tsx`, `src/app/menu.tsx`: remove decorative trailing arrow glyphs from button labels throughout the app. The reported labels contained `→` in source, not literal `’n`; device font/encoding rendering is a likely cause, but requires Android confirmation. Existing display-text normalization already handles standalone apostrophe-n artifacts. Valid line breaks and legitimate apostrophes are preserved and tested.

The two specifically named references were absent. Inspected existing `03-planning-progress-account.png` (its image content shows the core learning controls) and `02-core-learning.png`; reused existing blue/charcoal theme, UI kit and modal patterns. No dependencies added.

## Generation investigation

The configured EXPO_PUBLIC_QUIZ_API_URL points to a Codespaces forwarded port. An unauthenticated GET to its /health returned HTTP 302 to GitHub's pf-signin page. A phone cannot use that endpoint without access. The request contract itself remains compatible: POST /quiz, curriculum and selected subject/topic/difficulty/type/count, server-only Gemini credentials, validated player-compatible JSON response.

Server GEMINI_API_KEY exists in the environment; no server/.env.local exists. No credentials were printed or added to client source. A minimal direct Gemini SDK call succeeded, as did one structured scenario request (finishReason STOP). Repeated actual backend multi-subject checks failed. A diagnostic using the actual backend transport confirmed provider HTTP 503: model experiencing high demand. This is separate from the forwarded-port authentication problem, and is not evidence of a schema mismatch. No fallback quizzes or alternate models were substituted.

The existing live check did not pass, so current live generation for more than one subject and end-to-end Android success cannot be claimed. The administrator must supply a device-accessible endpoint (authenticated deployment/proxy, or attended temporary public forwarding), ensure the server is running, and restart Expo after public URL changes. Port visibility was not changed automatically. Repeat `npm run test:ai:live` when provider capacity recovers.

## Verification

- App and server TypeScript: passed.
- Expo lint: passed.
- Existing quiz suite: all 30 passed with localhost permission (sandbox initially blocked two socket tests).
- Updated creation suite: all 10 passed, including three new regressions; total suite now 33 tests.
- Android production export: passed, `/tmp/greatminds-part1-android`.
- Live multi-subject Gemini check: failed, provider overload as above; not replaced by mocked results.

Physical Android still needs: Home preselection and subject changes; dropdown scrolling/back/accessibility; custom-topic precedence; small-screen settings sheet and loading/retry; both themes and button text; camera permission/file picking with configured extraction; no-notes generation for two or more subjects; each format/count; offline/reconnect retry. Export confirms bundling only. Part 2 remains pending approval.
