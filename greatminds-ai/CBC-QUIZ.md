# CBC scenario quizzes

Current implementation and verification: [Part 2 report](./PART-2-UI-CORRECTIONS.md).
Backend setup: [PHASE-2A.md](./PHASE-2A.md). Part 1 selection/settings remain in place.

## Generation

Generate Quiz calls the existing server-only Gemini backend. The automatically enabled
CBC flag permits subject/topic/difficulty/grade-appropriate scenarios; it does not
require an irrelevant story for every question or quiz. Standalone questions have no
scenario ID. Scenarios can be shared by consecutive dependent questions, and a quiz
can contain several distinct scenarios. Runtime validation rejects broken references
and unused scenarios. Scenario wording is returned once and reused without regeneration.

The fixed Science development sample is explicitly labelled in development builds;
it is never a substitute for failed generation. It contains two scenarios and a
standalone question so device testing can cover transitions without a provider call.

## Player and reading

A scenario opens automatically at its question group's start. The blue circle with
white dot reopens the current scenario only. A returning scenario group reintroduces
the same original object. Reopening preserves the question, answers and checked state.

The reading sheet shows the full title/description and optional image in a scroll view.
A suggested reading period uses the existing 180-words/minute estimate (15 seconds to
10 minutes). This only changes a gentle hint. There is no automatic dismissal, locked
button or countdown. Begin answering and Android back return immediately. The timer
pauses throughout reading and quit confirmation, retaining fractional seconds. Otherwise
elapsed time includes time in the background. Reduced-motion preferences are preserved.

Question numbering, progress, timer, type-specific input, Check Answer, correct/incorrect
feedback, generated explanation, Next and quit confirmation remain in the player. Choice
feedback identifies correct options and incorrect selections by text/symbols as well as
colour. Footer actions wrap on narrow screens; long content scrolls.

## Results, review and retry

Results are a separate summary view with a circular percentage, completion message,
correct/total, correct/wrong counts and XP. Detailed answers and explanations appear
only after Review Answers. These are local screens inside the existing quiz route,
so generated content and answers never need to be placed in URL parameters.

Retry resets answers, checks, progress, clock, reading state and quit state for the
same generated quiz; it makes no new AI request. New Quiz returns to Part 1 selection.
Unanswered questions count as wrong. Existing case-insensitive exact matching for text
answers and scoring of selected answers at timeout are preserved.

No XP reward service, reward policy or persistent completion ledger exists in this
project. Results therefore show 0 XP with an explicit explanation; completion/review/
retry award none. A future authenticated completion service needs an idempotent reward
record per learner/quiz and the approved reward policy before nonzero XP can be shown.

## Physical Android checks

1. Open the labelled fixed Science development sample. Read longer than the suggested
   time: the sheet must stay open. Begin answering; select an answer and reopen with the
   blue circle. Confirm the same wording, selection, question and paused timer.
2. Check an answer and reopen again. Next must preserve the shared scenario without
   introducing it twice. The later garden scenario must open automatically. The standalone
   question must have no blue shortcut.
3. Test all supported formats, correct/incorrect feedback, explanations and quit cancel/
   confirm, including hardware back. Background the app outside a modal and check elapsed
   time on return; let the clock expire and inspect unanswered scoring.
4. Verify summary percentage/counts, separate Review Answers/back, Retry clearing state
   and restoring time/introductions, and New Quiz returning to subject/topic selection.
   All attempts/retries must show 0 XP while rewards are unconnected.
5. Repeat on a small screen, with larger system text and both themes. Ensure scrollable
   scenario content, keyboard input, footer controls and timer remain reachable.
6. Generate live quizzes for different subjects through the phone-accessible endpoint.
   Check scenario relevance and factual quality with learning materials. A CLI provider
   success does not establish forwarded-port accessibility or device rendering.
