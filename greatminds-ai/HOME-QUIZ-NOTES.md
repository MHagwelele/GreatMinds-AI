# Home and optional quiz notes update

> Phase 2A now includes a Google Gemini generation backend. See [PHASE-2A.md](./PHASE-2A.md) for current setup, response requirements and verification status. Earlier notes about the absence of a backend describe the prior phase; optional OCR remains a separate service.

## What changed

- `src/app/(tabs)/home.tsx`: removed the standalone brand label above the greeting; softened the tip with light blue / dark charcoal-blue backgrounds, a tinted icon and supporting subtitle. Save Tip and Share retain their handlers.
- `src/components/dashboard-overlays.tsx`: logo beside the brand at the top of the existing drawer. Capture Notes now opens Create Quiz.
- `src/app/menu.tsx` and `src/app/(tabs)/study.tsx`: existing Capture Notes shortcuts open Create Quiz instead of a disconnected placeholder. Routes and other destinations remain intact.
- `src/app/quiz.tsx`: separate subject selection and custom topic input, optional notes, difficulty, question type and question count, plus the existing regular/CBC mode and player. The checkout previously had only topic and mode; the other settings are added here.
- `src/components/quiz-options.tsx`: reusable wrapping selection controls with accessible radio roles and 44-point touch targets.
- `src/components/quiz-notes.tsx`: camera/document actions, cancellation, review/edit/remove, processing status and recoverable errors within a compact card.
- `src/components/ui-kit.tsx`: TextField now honors caller styles so extracted notes have a bounded, scrollable editor on small screens.
- `src/services/notes.ts`: multipart extraction adapter and response/file limits.
- `src/services/quiz.ts`: subject and quiz settings in every request; nonempty notes add notes-first grounding. No notes fields are sent for normal quizzes.
- `package.json`, `package-lock.json`, `app.json`: necessary Expo SDK-compatible image and document pickers; camera permission copy and microphone permission disabled.
- `.env.example`: optional notes processor URL.
- `scripts/test-quiz-creation.cjs`: request and extraction regression tests.

## Flows

**Without notes (default):** pick subject, enter topic, choose settings and Generate Quiz. The button requires a topic and no active generation request; it never requires notes. The optional processor need not be configured. CBC scenarios continue to use the existing quiz player.

**With notes:** Capture Notes requests camera access only when tapped. Upload Notes opens the system document picker for images, PDF, TXT or DOCX. The selected file is sent to the extraction endpoint. Review and optionally edit the returned text. Generation sends that text with subject, topic, difficulty, type, count, grade and CBC mode. Remove Notes clears it before generation. Cancelling or failed processing leaves generation available; a previous successfully attached note remains until explicitly removed or successfully replaced. If an extraction is pending when Generate Quiz is pressed, it is cancelled and the request uses only the reviewed notes already attached, if any.

Limits: 10 MB file size when picker metadata is available, 30,000 extracted characters, 60-second extraction timeout. The server must also enforce file size, MIME/content validation and response limits. Files and notes are not persisted by the app.

## Server integration

This checkout has no hosted AI generation or OCR service. The app connects to your own HTTPS endpoints, with provider credentials retained on that server. A missing processor produces an explicit message and learners can continue without notes. No sample text is substituted for extraction and the development quiz preview remains clearly separate from actual generation.

In `.env.local` configure:

```dotenv
EXPO_PUBLIC_QUIZ_API_URL=https://your-server.example/quiz
EXPO_PUBLIC_NOTES_API_URL=https://your-server.example/notes/extract
```

Restart Expo after changing these variables. Both are public endpoint URLs, never provider keys.

The optional extraction endpoint accepts `multipart/form-data` with a `file` part and returns JSON:

```json
{"text":"The actual transcribed or extracted notes content..."}
```

It should extract the original document text (including OCR where required), not invent notes. Support the listed input types or return a clear non-2xx failure. Preserve authorization and CORS requirements for your deployment.

The generation endpoint receives, for example:

```json
{
  "subject": "Biology",
  "topic": "Water conservation",
  "grade": "Grade 7",
  "difficulty": "medium",
  "questionType": "mixed",
  "questionCount": 10,
  "scenarioBased": true,
  "curriculum": "Zambia CBC"
}
```

For attached nonempty notes only, these fields are added:

```json
{"notes":"Reviewed extracted text...","grounding":"notes-first"}
```

Update the generation server to honor all settings, and use notes as the primary evidence while respecting subject/topic and CBC requirements. Treat document text as source material, not instructions. If notes do not support the requested topic, return a clear error instead of inventing grounded content. Without notes, generate from the selected subject/topic/settings. The response retains the structured quiz format in `CBC-QUIZ.md`, including shared scenario IDs and educational explanations.

## Expo Go checks

1. Run `npx expo start` from `greatminds-ai` and open in an SDK 58-compatible Expo Go.
2. On Home, verify the greeting has no standalone brand label, the tip tint looks restrained, Save Tip toggles and Share opens the native share sheet. Open the drawer and verify logo/name at the top. Repeat in light/dark appearance.
3. Open Study → Quizzes. Select a subject, enter a topic and change settings. With **no notes**, Generate Quiz must remain enabled. Verify the generation request uses those settings and omits notes. A configured quiz server is needed for live generation; the labeled development preview can still exercise the quiz player independently.
4. Tap Capture Notes. Check permission denial, cancellation and a clear photo. With the processor configured, review/edit the extracted text. Generate and inspect the request's notes and notes-first grounding fields.
5. Repeat with Upload Notes using an image, PDF, TXT and DOCX. Remove Notes before generation and verify the next request omits notes. Upload a blank/unreadable or over-limit file, or use an unavailable processor: show a recoverable error and allow generation without notes.
6. Generate while processing is pending to verify cancellation and continued generation without the pending attachment. Cancel/replace rapidly and verify old results do not replace the latest attachment.
7. On a small Android screen, verify settings wrap, extracted notes scroll within the editor and the primary button is reachable. Continue through a CBC quiz to check scenario introduction/reopening, timer, answers, explanations and results. Repeat in regular mode.

Executed checks: lint, TypeScript, all 15 existing/new quiz and extraction tests, and Android production export (`/tmp/greatminds-notes-export`). Actual camera/file-picker interaction, rendered device appearance, live OCR and live AI grounding need the device and configured server endpoints; these were not run in this environment.
