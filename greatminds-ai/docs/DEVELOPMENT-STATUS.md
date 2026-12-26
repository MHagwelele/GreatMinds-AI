# Development status · 26 December 2026

The source baseline is `1608413` on `codex/phase3a-foundation`. Phase 1 has delivered the mobile shell. Phase 2 has a working, locally tested quiz engine. Phase 3A–3F have substantial implementations and passing database checks. Hosted Auth and PostgreSQL passed the disposable-learner journey. Live Gemini and physical Android acceptance remain open. The original Phase 4 brief included quiz generation and progress, both implemented early. The tutor and wider study tools remain planned.

| Feature | Implementation | Verification and outstanding work |
|---|---|---|
| Splash, Welcome, theme, five tabs, menu | Implemented | Expo Router, shared UI kit and founder logo. Validate hardware Back, large text and TalkBack on Android. |
| Disconnected preview | Implemented, limited | Synthetic sample question reachable while signed out. Original five-question offline ICT milestone has evolved into authenticated online practice. Full offline quiz creation is unavailable. |
| Onboarding and preferences | Implemented | Route and component tests cover saved steps and profile editing. Hosted onboarding saved a Form 2 Mathematics preference and restored it after sign-in. |
| Email accounts | Implemented, hosted Auth verified | Signup, confirmation/resend, password login, recovery code, reset, session refresh and sign-out have fixture tests. Inbox delivery and phone restoration are open. |
| Google accounts | Implemented for web and development client | PKCE callback exchange, duplicate callbacks, expiration and cancellation tested with fixtures. Provider enablement, consent and native callback require live acceptance. Native Expo Go explicitly guards this path. |
| Profile and account management | Partial | Name, subjects, goals and appearance can be edited. SQL tests check cascades when an account is deleted. Profile screen offers no self-service deletion action. |
| Zambia curriculum | Implemented schema and scheduled practice | Twelve migrations cover levels, editions, subject offerings, pathways, sources, reviewed topic lookup and profile initialization. SQL and RPC fixtures pass. Secondary rollout is finite and year-dependent. Primary/tertiary scope and broad educator-approved coverage remain open. |
| Quiz setup and generation | Implemented, hosted persistence verified | Subject, topic, difficulty, question count/types, optional CBC scenarios and AI generation via server. Tests validate shape and retries. Server credentials passed a real hosted issue/answer/finish cycle with deterministic questions. Live model quality requires a charge-free provider sample. |
| Answer evaluation | Implemented | Numeric equivalence, tolerances, polynomial forms, choice sets, text aliases, rubric marks and provisional feedback tested. Semantic provider responses simulated. |
| Player, timer and review | Implemented | State tests cover scenario transitions, locking answers, expiry, back, resume, results and retry. Physical keyboard, interruption and restart remain open. |
| Quiz history | Implemented | Ordered, bounded pagination, persisted snapshots and review. Page traversal covers 1,031 tied timestamps. Service tests cover lost acknowledgements. Hosted restoration passed after a backend restart, sign-in and password change. |
| XP and achievements | Implemented | Policy, SQL ledger, retry and concurrent finish checks pass. Default eligible 5/5 gives 35 XP. Eight achievement definitions. |
| Learning progress | Implemented | Subject accuracy, XP levels, streaks and recent attempts come from the learning summary. Streaks use qualifying learning days in Africa/Lusaka. Original brief describes app-open days. Product decision required. |
| Home tip, date and dashboard | Partial | Home reads learner profile and summary, displays current weekday and supports sharing. Tip text is static and the save toggle lives in component state. |
| Notes for quiz | Partial | Picker/camera, file checks, upload client and text review exist. No extraction backend in this repository or configured endpoint here. Native permissions unverified. |
| AI tutor and conversation history | Planned | Tutor tab displays a preview. No conversation model, persistence or tutor backend route. |
| Flashcards, syllabus reader, study plans and daily goals | Planned | Navigation and design references exist. Content, scheduling and CRUD workflows remain future work. Curriculum tables support quizzes today. |
| Notifications, help, Pro and music | Planned or preview | Generic feature routes or dashboard overlays. No notification delivery, support workflow, billing or playback acceptance. |
| Android delivery | Partial | Development-client dependency, scheme and internal APK profile exist. Physical installation, private Metro transport and Google sign-in still need acceptance. |

See [test results](TEST-RESULTS.md) for exact evidence and [the updated roadmap](UPDATED-DEVELOPMENT-ROADMAP.md) for exit criteria.

## Backend deployment and first preview

The backend-only Node 24 Docker image builds and serves health, hosted curriculum and protected routes locally. Hosted Supabase passed the corrected five-question semantic grading and persistence workflow with a fixture provider. The project owner’s previous Railway build failed. Live HTTPS, a charge-free Gemini generation/grading run, and the physical preview journey have separate acceptance gates. Android and iOS share the linked EAS project and application identifier. The preview environment needs the verified Railway quiz URL. See [backend hosting](BACKEND-HOSTING.md), [Railway settings](RAILWAY-DEPLOYMENT-GUIDE.md), [EAS preview steps](EAS-PREVIEW-BUILD-GUIDE.md) and [test evidence](TEST-RESULTS.md).
