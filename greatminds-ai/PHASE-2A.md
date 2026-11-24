# Phase 2A — real AI quiz backend

> Current Part 2 behaviour and verification: [PART-2-UI-CORRECTIONS.md](./PART-2-UI-CORRECTIONS.md). The live check now requests five questions per subject with automatic CBC scenarios enabled. Historical mode-selection/forced-scenario descriptions below are superseded.

## Current verification status

The backend uses Google Gemini through the officially supported `@google/genai` JavaScript SDK (installed version 3.3.0). The default model is `gemini-3.5-flash-lite`, configurable with the server-only `GEMINI_MODEL` variable. Each Generate Quiz request calls `ai.models.generateContent` with `responseMimeType: "application/json"` and `responseJsonSchema`. The quiz schema and client API contract are unchanged; there is no production question bank or fallback to preview questions.

Quiz generation has a 45-second total provider budget. After HTTP 503, the backend waits 400–800 ms before retrying. A second overload triggers an 800–1,600 ms wait before trying `gemini-3.5-flash`. If the first overload leaves too little time for both attempts, the backend goes directly to Flash after backoff. A Lite retry can use up to five seconds and reserves at least half the original budget for Flash. This Codespace selects `gemini-3.5-flash` directly in the server environment. An explicitly selected Flash primary retries a 503 once when the overload arrives within the first six seconds. Each quiz can make up to three provider calls, with at most one Flash fallback and at most one correction for invalid quiz content. Answer evaluation uses its existing model and retry policy.

**Live verification on November 23, 2026.** The full `npm run test:ai:live` suite passed with Flash-Lite. A Mathematics request recovered from HTTP 503 on retry and produced five validated questions. A direct Flash request produced two rubric-bearing short answers and one CBC scenario. A separate failover check simulated two Lite overloads and sent the fallback request to the real Flash API, which returned three validated multiple-choice questions and one scenario.

**Live smoke test passed on November 13, 2026:** `npm run test:ai:live` made an actual Gemini API request with the configured server key and `gemini-3.5-flash-lite`, returned three Mathematics/Fractions multiple-choice questions, passed the existing quiz validation and exited 0 with `liveProviderVerified: true`. This verifies API acceptance of the current structured JSON schema for that request; other formats/counts and device rendering were not live-tested. Without a key the script still exits 2 with SKIPPED and makes no provider request. Mocked-provider tests alone do not establish live verification.

Official references used: [Gemini structured output](https://ai.google.dev/gemini-api/docs/structured-output), [JavaScript SDK generation configuration](https://googleapis.github.io/js-genai/release_docs/interfaces/types.GenerateContentConfig.html), [HTTP retry/timeout configuration](https://googleapis.github.io/js-genai/release_docs/interfaces/types.HttpOptions.html), [Gemini 3.5 Flash-Lite capabilities](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite), and [Gemini 2.5 Flash model status](https://ai.google.dev/gemini-api/docs/models/gemini-2.5-flash).

**Model compatibility review (November 13, 2026):** The default is now `gemini-3.5-flash-lite` because Gemini 2.5 Flash access is restricted for new projects. Google's model page explicitly lists structured outputs as supported. Its structured-output documentation covers every keyword used by `quizSchema`: `type` (object, array, string, integer and nullable string unions), `properties`, `required`, `additionalProperties`, `enum`, `items`, `minItems` and `maxItems`. The existing question schema therefore fits the documented supported subset; all five question types, metadata, answers, explanations and scenario/image references are preserved. Semantic rules such as correct answers, unique IDs and valid scenario references still require the existing backend/client validation. The compatibility review is documentation-based; the live smoke test above additionally confirms API acceptance for its three-question request. Google warns that complex schemas can be rejected, so this does not establish acceptance for every possible count or generation quality. `GEMINI_MODEL` overrides the default (blank values use the default), and a custom primary uses only the selected model.

## Existing structure preserved

The existing Node HTTP backend, request validation, quiz schema, client parser and quiz player are reused. The OpenAI adapter was replaced with the Google GenAI SDK; this migration adds only that backend dependency. All frontend source files remain unchanged, including Home, navigation, quiz creation, optional capture/upload, CBC overlays, timer, feedback and results.

The same player handles progress, timer, choices, answer feedback, educational explanations, Next, quit confirmation and results. The existing notes and CBC overlays are retained. Fill-in-the-blank is added as a distinct type using the existing text-answer control and case-insensitive accepted answers.

## Configuration in GitHub Codespaces

Requires Node 22.18+ (Codespace currently has Node 24).

1. In a terminal, enter `greatminds-ai`.
2. Set `GEMINI_API_KEY` as a Codespaces secret available to this repository, or copy `server/.env.example` to **server/.env.local** and fill in the key there. `server/.env.local` is ignored by git. Do not place provider keys in any `EXPO_PUBLIC_*` variable or client source.
3. Optionally set `GEMINI_MODEL` to a Gemini model supporting GenerateContent and JSON structured output. Default: `gemini-3.5-flash-lite`.
4. Run `npm run test:ai:live`. This now performs three sequential real provider requests, starting with ICT/Internet safety, then Mathematics/Fractions and English/Verbs (three easy multiple-choice questions each, without notes), and validates each response. Each request consumes API usage; the command stops on failure. Exit 0 and `liveProviderVerified: true` mean a real Gemini request succeeded and its quiz passed validation. Exit 2 with `SKIPPED` means the key is missing and no request was made. Exit 1 with `FAILED` means the real request or validation failed. Missing configuration, invalid credentials, unavailable models, insufficient quota/access, provider errors and invalid output never print success. The resolved model is reported on success, skip and failure. No question text, credentials or notes are printed by the live check. This real call consumes API usage. It does not verify device rendering or pedagogical accuracy.
5. Run `npm run server`. It listens on `127.0.0.1:3001` and exposes `GET /health` and `POST /quiz`. Health's `configured` flag only means a key is present, not that the key or provider has been verified.
6. Keep Codespaces port **3001** private. For phone testing, run `npm run build:quiz-web` from the app directory, then start (or restart) `npm run server`. Open the forwarded port’s **/quiz** URL in the phone’s browser and sign in to GitHub with the Codespace owner account. Generate Quiz now posts to the same private origin using that browser session. Expo Go offers **Open quiz in browser** when GitHub challenges its native request. Choose your settings in the browser. After UI changes, rebuild the browser export. The server still works in API-only mode when the export is absent.
7. Create/edit the app's `.env.local`:

   ```dotenv
   EXPO_PUBLIC_QUIZ_API_URL=https://YOUR-CODESPACE-3001.app.github.dev/quiz
   ```

   Keep any existing optional notes endpoint setting. The client uses only public endpoint URLs, never the Gemini key.
8. In a second terminal run `npx expo start` and open the project in SDK 58-compatible Expo Go. Use the project's device-accessible Expo connection (or a tunnel if your Codespace LAN is inaccessible). Restart Expo after changing public environment variables.
9. Tap any **Home → Study a subject** tile, or open **Study → Quizzes**. Home preselects the tapped subject. Choose a suggested topic or enter a custom topic, continue to quiz settings, then Generate Quiz. Use this button for live testing, rather than **Development preview (sample content)**.

The backend binds to localhost for forwarded development use, does not persist quiz/note data locally. It sends only the chosen quiz context to Gemini; no OpenAI-specific `store` flag is sent. Google data handling follows the configured Gemini API service/tier. It limits body size, two concurrent requests and ten requests/minute per socket IP; forwards no provider errors or credentials; aborts the SDK HTTP operation on disconnect; and times out provider requests after 45 seconds. These are development safeguards, **not user authentication**. Do not leave a publicly forwarded paid endpoint unattended. Keep the port private/stop the server after testing. A production deployment must sit behind authenticated user access and user-level quotas. For Expo web, set `QUIZ_WEB_ORIGIN` to the exact browser origin; unconfigured browser origins are rejected. Native Expo Go sends no Origin header. Authentication/OCR deployment is outside this phase. SDK cancellation stops this server from waiting on the request; Google documents that in-flight work may still run and be billed. The SDK uses one attempt per call and disables automatic continuation. The generation endpoint controls the retry budget.

## Request and response

Only subject and topic are required by the backend. Defaults: medium difficulty, mixed question types, ten questions, regular mode and no notes. The current form sends its explicitly selected values, including CBC mode:

```json
{
  "subject": "Mathematics",
  "topic": "Fractions",
  "difficulty": "easy",
  "questionType": "multiple-choice",
  "questionCount": 5,
  "grade": "Grade 7",
  "scenarioBased": false
}
```

Question counts 1–50 are accepted server-side; the existing UI offers 5, 10, 15 and 20. Types: `mixed`, `multiple-choice`, `multiple-select`, `true-false`, `short-answer`, `fill-in-the-blank`. Optional nonempty `notes` (up to 30,000 characters) are included as source material in the provider request, with instructions to ground questions in them and respect the selected topic. They are not required. OCR remains the separate optional processor from the earlier phase; this phase does not implement or replace it.

Response stays compatible with the player:

```json
{
  "id": "generated-quiz-id",
  "title": "Fractions",
  "durationSeconds": 300,
  "scenarios": [],
  "questions": [{
    "id": "q1",
    "subject": "Mathematics",
    "topic": "Fractions",
    "difficulty": "easy",
    "type": "multiple-choice",
    "prompt": "AI-generated question text",
    "choices": [{"id":"a","text":"First choice"},{"id":"b","text":"Second choice"}],
    "correctAnswers": ["a"],
    "explanation": "An educational explanation.",
    "scenarioId": null
  }]
}
```

This is a shape illustration, not sample content used for generation. Gemini receives the existing JSON Schema (including required fields, enums, array limits, additionalProperties and nullable references) through `responseJsonSchema`. Backend and client validation remain authoritative. The provider schema requires all fields and uses null for absent scenario/image references. Parsing normalizes null references to omitted optional fields for the existing player. Every newly generated question includes subject, topic and difficulty; older preview/quiz data can still omit that metadata. Fill-in-the-blank requires exactly one `____`, empty choices and accepted missing-word strings in `correctAnswers`. True/false uses exactly two choice IDs `true` and `false`.

Validation runs on both server and client before rendering: question count/type/metadata must match settings, IDs and prompts must be unique, choices/answers valid, explanations present, duration/content bounded, and scenario references valid. Duplicate choices and unused scenarios are rejected. Strict schema does not guarantee factual or pedagogical correctness; teacher review remains useful. The AI may still refuse or return unusable content, which produces a retryable error instead of partial questions. All generation attempts share the same three-call limit.

## Checks and device testing

Commands:

```sh
npm run typecheck
npm run lint
npm run test:quiz
npm run test:ai:live
```

Model-default update verification (November 13, 2026): `npm run typecheck`, `npm run lint` and all 29 automated tests in `npm run test:quiz` passed. The initial sandbox run could not bind localhost for two HTTP tests; rerunning with localhost access passed all tests. The live check initially failed on sandbox network connectivity, then passed with network access after an actual API request to `gemini-3.5-flash-lite` (three validated questions). No frontend source files were edited for this update. No new Android export or device test was performed.

`test:quiz` uses the actual Google GenAI SDK with a mocked HTTP transport and local backend HTTP sockets. It makes no real Gemini calls and uses no credentials. Additional Gemini tests cover blocked/truncated output, thinking-text exclusion, response size limits, model override, overload retries, fallback, disabled automatic continuation, and a short test deadline with transport cancellation. The production deadline remains 45 seconds. It covers subject/topic defaults; three subjects/topics; all three difficulties; counts 1, 5, 10 and 20; all formats; invalid request/output; refusal/incomplete output; missing keys; offline client/provider; service errors; cancellation; notes and CBC compatibility; HTTP routing, origin checks and rate limiting. In sandboxed agent environments, the HTTP tests require permission to bind a temporary localhost port. Node may emit a harmless MODULE_TYPELESS_PACKAGE_JSON warning when it loads the app's shared TypeScript model as ESM; the existing Expo package type is preserved.

On Expo Go, generate twice for different topics (e.g. Mathematics/Fractions and English/Verbs), then change difficulty and count. Verify the request reflects those selections and returned count/type match. Complete questions, check explanations, progress, timer, quit cancellation and results. Test fill-in-the-blank, regular mode and CBC scenario reopening. Test no notes first; then attached notes if your extraction service is configured. Turn off the phone's network and verify the clear connection error; retry after reconnecting. Compare light/dark appearance. Device rendering and subject-matter quality have not been validated here; real provider generation was verified only by the smoke test described above.

## Files changed for the Gemini migration

- `server/provider.mts`: official Gemini SDK, JSON output configuration, bounded raw response handling, safe blocked/incomplete/error handling, abort signal and 45-second deadline. Existing schema and educational instructions retained.
- `server/http.mts`: health check reports `provider: "gemini"`; routes, limits and authentication limitations preserved.
- `server/index.mts`: server-only `GEMINI_API_KEY` / `GEMINI_MODEL` and safe startup status.
- `server/live-check.mts`: real Gemini smoke test with unchanged skip/success/failure meanings and no sensitive output.
- `server/quiz.test.mts`: mocked Gemini wire responses through the real SDK, existing coverage plus Gemini-specific error/cancellation checks.
- `server/.env.example` and `.env.example`: Gemini configuration, with secrets strictly server-side.
- `package.json` and `package-lock.json`: `@google/genai` dependency only; existing npm scripts retain their commands and meaning. No deprecated Google SDK package is used.
- `PHASE-2A.md`, `CBC-QUIZ.md`, `HOME-QUIZ-NOTES.md`: current provider configuration and verification instructions.

No frontend files or shared quiz parser were changed. The separate optional OCR service remains unchanged.

## Multi-subject creation flow — November 14, 2026

Inspection confirmed that the existing Gemini request/parser, settings controls,
optional notes and quiz player were already subject independent. Home tiles were
still routing to `/feature`, the quiz route ignored subject parameters, and topic
suggestions were missing. The flow now reuses `/quiz` for subject/topic selection
followed by settings. Home lists all configured subjects plus learner preferences;
subject selection remains editable through **Change subject or topic**. Changing
subject clears the previous topic and notes to avoid carrying unrelated context.

`src/data/learning.ts` holds a small optional topic suggestion catalog. These are
starter suggestions, not a complete or grade-specific official syllabus. Every
subject also accepts custom topics, and additional preference subjects work even
without catalog entries. No generated questions are stored in this catalog.

The existing settings retain Easy/Medium/Hard, all six backend format choices,
5/10/15/20 questions (backend accepts 1–50), and regular/CBC modes. No notes are
required. The existing camera/upload path still requires the separately configured
`EXPO_PUBLIC_NOTES_API_URL` extraction service; this change adds no OCR backend.
The Gemini key remains server-only. Progress, sequential question navigation,
timer, answer checking, explanations, results and the blue-circle scenario
reopening control are preserved in the existing player.

Regression tests now cover all seven configured subjects at the provider boundary,
and all seven plus an additional subject/custom topic through the no-notes client
contract. Device rendering and camera/file-picker interactions still require Expo
Go testing; automated contract tests do not establish pedagogical accuracy.

Verification for this flow: `npm run test:quiz` passed all 30 tests (localhost
HTTP tests required execution outside the restricted sandbox). The updated
`npm run test:ai:live` passed real Gemini requests for ICT/Internet safety first,
then Mathematics/Fractions and English/Verbs, with three validated easy
multiple-choice questions per subject and no notes, using `gemini-3.5-flash-lite`.
This verifies real provider generation for those cases, not the device UI or every
format/count. No provider credentials were added to frontend source.

`npm run typecheck` (app and server) and `npm run lint` also passed. Android
production export passed with `npx expo export --platform android --output-dir
/tmp/greatminds-subject-quiz-export`. This confirms bundling, not hands-on Android
rendering. No new dependencies were needed for this flow.

### Android USB development with the native player

On the computer connected to the phone, forward the private Codespace port 3001 to local port 3001 using VS Code desktop. Confirm the computer can open http://127.0.0.1:3001/health. With USB debugging enabled and the phone authorised, run `adb reverse tcp:3001 tcp:3001` on that computer. In the app's ignored .env.local set `EXPO_PUBLIC_QUIZ_API_URL=http://127.0.0.1:3001/quiz` and reload the Expo development bundle. The development client accepts that exact loopback endpoint. The default forwarded HTTPS configuration still supports the private browser flow. [GitHub private port forwarding](https://docs.github.com/en/codespaces/developing-in-a-codespace/forwarding-ports-in-your-codespace) · [Android USB reverse forwarding](https://reactnative.dev/docs/running-on-device)
