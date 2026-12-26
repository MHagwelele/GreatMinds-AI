# Updated development roadmap · 26 December 2026

| Order | Owner | Deliverable | Evidence required to advance |
|---|---|---|---|
| 1. Recovery | Technical lead | Versioned development source and reproducible baseline | Branch and local bundle identify the same source checkpoint. Record later audit/test-only commits separately. |
| 2. SDK and dependency stabilization | Mobile and backend engineers | Align SDK 58 patch versions and review dependency advisories on the development branch | Expo Doctor clean or documented exceptions, audited transitive paths, both exports and quiz/browser regressions pass. |
| 3. Phase 3 environment | Project owner and DevOps | Working development Supabase project, matching public settings, server-only persistence key, correct schema and email templates | DNS and TLS succeed, setup and public Auth/catalogue checks pass, migration ledger matches all twelve files. |
| 4. Phase 2 live acceptance | QA and subject reviewer | One generation run and real semantic grading in a confirmed charge-free development quota | Record model, formats, scenario consistency, accepted answers, uncertain responses and educator review. Resolve any provisional or invalid grades before acceptance. |
| 5. Phase 3 service acceptance | Backend and QA | Disposable real Auth, PostgREST and API integration, followed by development-host acceptance | Two learners, signup/confirm, recovery, refresh, profile backfill, quiz issue/resume/finish, one XP award, history after restart and cross-account isolation. |
| 6. Android acceptance | Mobile and QA | USB development APK with reachability evidence | Install, cold start, background/restore, offline retry, deep link and Google cancellation/success, keyboard, hardware Back, camera permission and reinstall on at least one recorded device. |
| 7. Phase 4 planning | Product and technical lead | Select a bounded tutor milestone after prior gates | Define tutor data ownership, learner-appropriate responses, history, usage limits and evaluation. Prioritize later flashcards, plan editing and syllabus/content separately. |

The original roadmap assigned offline quiz practice to Phase 2, durable accounts to Phase 3 and AI generation to Phase 4. Existing code already joins the quiz engine and generated practice to learner progress. Treat the working generation and reward paths as regression coverage when planning the tutor. Agree on streak semantics, reviewed curriculum coverage and optional notes processing before promising them to learners. Phase 5 is outside this recovery.

The December stabilization verified the SDK alignment, hosted environment and two-learner service journey. Follow the [acceptance results](TEST-RESULTS.md) for the remaining minimatch, live-provider, inbox and device gates.
