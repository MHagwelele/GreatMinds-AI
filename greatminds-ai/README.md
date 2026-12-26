# GreatMinds AI

GreatMinds AI is an Android-first study app for learners following Zambia’s secondary school curricula. Learners can create an account, select subjects, generate a quiz, review original answers and explanations, and track progress across sessions.

The app uses Expo SDK 58, Expo Router and TypeScript. Supabase provides authentication and private learner records. The Node backend resolves curriculum context, calls Gemini and records graded attempts. PostgreSQL awards XP on eligible first completions.

## Run the app

Use Node 24. From the repository root, change to `greatminds-ai/` and run `npm ci`. Configure the app and backend using their respective `.env.example` files. Start the backend with `npm run server` and Expo with `npx expo start --go --localhost --port 8081`.

For Supabase activation, email templates, private port forwarding and Android USB testing, follow the [Phase 3 setup guide](PHASE-3-SETUP.md). Run `npm run check:setup` before opening Expo Go.

## Verification

```sh
npm run typecheck
npm run lint
npm run test:quiz
npm run test:foundation
npm run test:phase3
npm run test:db
```

The database suite creates a disposable PostgreSQL 17 cluster. With a disposable local Supabase stack running, `npm run test:phase3:local` exercises real Auth, PostgREST and quiz persistence using synthetic accounts and a fixed quiz provider.

The [completion report](docs/PHASE-3-COMPLETION.md) contains configuration, architecture, test evidence and outstanding device and live-service checks. The [development tracker](docs/PHASE-3-PROGRESS.md) records recovery checkpoints. Earlier quiz and design decisions remain in the [Phase 2 report](PHASE2-FINAL-REPORT.md).
