# Phase 3 setup and Android acceptance

The Create Account message in the Android test came from the app before it contacted Supabase. The Codespace's app environment had the quiz endpoint but lacked the Supabase project URL and public key. The backend also lacked its Supabase settings. Use the existing authorized **development** project for this setup. Keep the working Gemini settings in place.

## 1. Connect the development project

1. Open the Supabase dashboard and select the development project. Confirm its name and project reference with the owner. The **Connect** dialog shows its **Project URL**. Copy the HTTPS origin. A dashboard URL, database connection string and REST URL ending in `/rest/v1` serve different purposes.
2. In **Settings → API Keys**, copy the **publishable** key. A project using legacy keys can use its **anon** JWT. The same public key can be used in both app and server settings. In the same project, obtain its **secret** key or legacy **service_role** key for the backend only. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)
3. In Codespaces, open the **greatminds-ai** application directory. Edit the existing private files in the editor. Add missing lines individually so the existing Gemini and quiz settings are preserved. The tracked examples show the names. Enter the actual values privately. The database password, Gemini key and privileged Supabase key belong outside Expo public variables. Private dotenv files are Git-ignored.
4. Alternatively, configure the same names as repository-scoped **Codespaces secrets**, grant the Codespace access, and restart the Codespace to receive them. Environment values already present in a process take precedence over its file. Restart both development processes after editing settings. Expo reads its validated public account configuration when it starts. [Expo environment variables](https://docs.expo.dev/guides/environment-variables/)

| File | Setting | What to enter |
|---|---|---|
| `.env.local` | `EXPO_PUBLIC_SUPABASE_URL` | Project URL from Connect |
| `.env.local` | `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key. Legacy alternative name is `EXPO_PUBLIC_SUPABASE_ANON_KEY`. |
| `.env.local` | `EXPO_PUBLIC_QUIZ_API_URL` | For the USB procedure below use `http://127.0.0.1:3001/quiz`. An authorized HTTPS backend ending in `/quiz` also works. |
| `.env.local` | `EXPO_PUBLIC_NOTES_API_URL` | Optional, the authorized HTTPS notes extraction service. Leave blank for quizzes without extracted attachments. |
| `server/.env.local` | `SUPABASE_URL` | Same project origin |
| `server/.env.local` | `SUPABASE_PUBLISHABLE_KEY` | Same public key. Legacy alternative name is `SUPABASE_ANON_KEY`. |
| `server/.env.local` | `SUPABASE_SERVICE_ROLE_KEY` | Secret or legacy service_role key, used for trusted grading and persistence operations |
| `server/.env.local` | `GEMINI_API_KEY` | Existing server-side Gemini key. Preserve existing model settings. |
| `server/.env.local` | `QUIZ_SERVER_PORT`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, `QUIZ_WEB_ORIGIN` | Optional overrides. The USB instructions use port 3001. An exact web origin is only needed for a separate browser client. |

## 2. Apply the existing schema

There are twelve ordered SQL files in `supabase/migrations/`. They create the curriculum, learner profiles, subject selections, quiz snapshots, graded answers, results, rewards and private history. The Android correction adds email template configuration and reuses these migrations. Use the Supabase **Data API** with the `public` schema exposed. Keep `gm_private` outside the exposed schemas.

Run these commands in the app directory with Node 24. Install dependencies using `npm ci` on a fresh checkout. For a hosted development project, get the project reference from its dashboard and enter it at the prompt below. If the CLI requests a database password, use its private prompt.

```bash
cd /workspaces/GreatMinds-AI/greatminds-ai
npx supabase login
read -r -p "Development project reference: " gm_project_ref
npx supabase link --project-ref "$gm_project_ref"
npx supabase migration list
npx supabase db push --dry-run
```

Verify the linked reference and compare the migration list with the development database. If the preview lists the expected pending migrations, apply them and check the list again. If tables already exist with a different migration history, reconcile that history with the database owner before applying changes. An up-to-date project needs no schema changes. [Supabase environment and migration guide](https://supabase.com/docs/guides/deployment/managing-environments)

```bash
npx supabase db push
npx supabase migration list
```

**Local alternative.** With Docker available, run `npx supabase start` from the app directory. For a previously started local stack, apply pending migrations with `npx supabase migration up --local`. Use the local stack's API URL and matching keys in the private files. Keep CLI credentials and status output private. For the USB procedure, the local API is normally `http://127.0.0.1:54321`. This setup can exercise registration and persistence without a hosted project. Local mail is available in the stack's development inbox. [Supabase CLI](https://supabase.com/docs/reference/cli/supabase-start)

## 3. Configure email and recovery

1. Under **Authentication**, enable the **Email** provider, password sign-in and new user signups. Enable **Confirm email** to test verified signups. Use a minimum password length of at least eight characters. The app also respects stronger requirements configured by the project.
2. In **Email Templates**, open **Confirm signup** and copy the contents of `supabase/templates/confirmation.html`. Open **Reset password** and copy `supabase/templates/recovery.html`. Save both. The `{{ .Token }}` placeholder sends a numeric code that the learner enters in the app. The local CLI reads these files through `supabase/config.toml`. Hosted templates are set separately in the dashboard. [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates)
3. With an existing **link-based** signup template, set **Authentication → URL Configuration → Site URL** to the development confirmation landing page you control. Allow only the exact additional redirect URLs your project uses. The learner can follow the confirmation link and return to **Sign in**. The code templates work in Expo Go without a custom deep-link redirect. The password recovery screen expects the emailed code.
4. Use an authorized development inbox. Supabase's default mail service restricts recipients and rate. For other approved testers use the project's configured SMTP sender. Check Auth logs and junk mail if delivery fails. [Supabase email delivery](https://supabase.com/docs/guides/auth/auth-smtp)

## 4. Start the backend and Expo Go

Use SDK 58-compatible Expo Go on the phone. In VS Code **desktop**, connect to the Codespace. Stop an older Metro or quiz server with Ctrl+C in its own terminal. In terminal one run:

```bash
cd /workspaces/GreatMinds-AI/greatminds-ai
npm run check:setup
npm run server
```

The setup check prints setting names and corrective actions only. A successful check tests the shape of the configuration. The first successful sign-in and authenticated profile read verify connectivity and credentials. In terminal two run:

```bash
cd /workspaces/GreatMinds-AI/greatminds-ai
EXPO_PUBLIC_QUIZ_API_URL=http://127.0.0.1:3001/quiz npx expo start --go --clear --localhost --port 8081
```

In the Codespace **Ports** panel, privately forward **8081** and **3001** to the same port numbers on the computer connected to the phone. For local Supabase also forward **54321**. Check the displayed local port in case VS Code assigned another number. Enable USB debugging on the Android phone and authorize the connected computer. Run these commands on **that computer**, with Android platform tools installed:

```bash
adb devices
adb reverse tcp:8081 tcp:8081
adb reverse tcp:3001 tcp:3001
# Only for local Supabase
# adb reverse tcp:54321 tcp:54321
adb shell am start -a android.intent.action.VIEW -d exp://127.0.0.1:8081 -p host.exp.exponent
```

A device marked `unauthorized` needs the phone's USB authorization prompt. Using the private USB forwards keeps native requests to the Node backend out of the GitHub browser login flow. The hosted Supabase HTTPS URL is contacted directly from the phone. [Expo CLI](https://docs.expo.dev/more/expo-cli/) · [Android device connection](https://reactnative.dev/docs/running-on-device)

## Architecture and data ownership

Expo Router separates signed-out screens, authenticated onboarding and completed learner screens. The account service talks to Supabase Auth over HTTPS. It keeps the access token in memory and the rotating refresh token in native SecureStore, scoped to the project. On web, the refresh token is scoped to the browser tab in sessionStorage and survives a reload. The app retrieves the profile after authentication and resumes the saved onboarding step. Migration 012 creates the initial profile on signup. Saving onboarding updates the unique learner profile through its authenticated RPC.

PostgREST serves learner-scoped reads under Row Level Security. The backend verifies the bearer token with project Auth, resolves the curriculum context and calls Gemini with its server credential. Trusted transactions store the original quiz, scenarios, answers, evaluations, explanations and marks. Completion and reward constraints protect against duplicate XP. The same private records restore across sign-ins. The current Zambian academic year selects available levels. In 2026 these are Forms 1–2 and Grades 10–12. In 2027 they are Forms 1–3 and Grades 11–12. Subjects and learning materials retain their own verification status.

## Troubleshooting

| Symptom | Action |
|---|---|
| Missing account settings or unavailable Create Account button | Run `npm run check:setup` in the app directory. Check the two public variables, restart Metro with `--clear`, and reopen the project in Expo Go. |
| Expo stops for an unsafe key | Correct or clear the named public variable in the file and Codespaces settings. A service/secret key belongs only on the server. If a private key was previously distributed in a client bundle, have the project owner rotate it. |
| Invalid URL or rejected public key | Copy the project origin and its matching publishable or anon key again. Remove paths, URL credentials and query strings. |
| Email not confirmed or code expired | Use the latest email. From Sign in choose **Enter confirmation code** to enter or resend a signup code. For recovery choose **Forgot password?**, or **Request another code** on the reset screen. |
| Sign-in works but profile or curriculum fails to load | Check Data API access, migration history and the app's project URL. Retry the connection. Keep RLS enabled. |
| Quiz service returns HTML, requests fail, or backend is unavailable | Verify the port forwards and exact USB quiz URL, then check the server's three Supabase settings and Gemini configuration. Sign out and sign back in if the test project changed. |
| Gear appears on top of welcome text | Welcome, Auth and the root layout have no floating settings control. Capture a screenshot with the Android version and Expo Go version, and compare with the same overlay on another screen. The source of the reported overlay remains unconfirmed. |
| Launch splash differs in Expo Go | Expo Go supplies its own launch experience. Check the native splash in an installed development or release build when available. |

## Physical Android checklist

Use two disposable development accounts and a nickname. Record the build/checkpoint, device, Android and Expo Go versions, screen size, theme, observed result and any failed step. Keep passwords, codes and learner email addresses out of screenshots.

- [ ] Open Welcome and Create Account in light and dark modes, including with larger text. Check the logo edge and blue center, scroll to the final card, and reach **Create my account**.
- [ ] Open the keyboard on the smallest available device. Toggle the inline eye with TalkBack, submit an invalid email and a short new password, then tap signup twice with valid details. One request should be made.
- [ ] Complete confirmation by emailed code. Close the app before entering the code once and return through **Sign in → Enter confirmation code**. Check a wrong password and a correct one.
- [ ] Enter a nickname, leave onboarding partway, restart and resume the saved stage. Choose an available year, goals and subjects. Complete onboarding and verify a new account starts with zero XP.
- [ ] Background the app, then force-close and reopen it. Check that the session, profile and chosen subjects restore. Sign out, attempt a protected screen and sign back in. A returning learner should open the dashboard.
- [ ] Use **Forgot password?**, the emailed recovery code and a new password. Sign out and verify the new password works.
- [ ] Using an approved Gemini quota, generate a subject/topic quiz without notes. Check configuration, scenarios, reopening, timer, answers, evaluation, explanations and results. Test capture/upload separately when the optional extraction endpoint is configured.
- [ ] Complete an eligible five-question quiz. Five correct answers should give 35 XP under the default policy. Review the original answers, correct answers and explanations in history. Retry and verify XP stays unchanged. Test **New Quiz**.
- [ ] Disable connectivity during submission, restore it and retry. Review the result and XP again after restarting. Sign in with account two and verify it has its own history and progress.
- [ ] On a disposable device or test install, reinstall and sign back in as account one. Confirm the completed profile, history, XP and achievements restore. Reinstalling Expo Go may remove other projects' device-local data.

See the [stabilization report](docs/PHASE-3-STABILIZATION.md) for the test results and acceptance status, and the [progress tracker](docs/PHASE-3-PROGRESS.md) for the local checkpoint history.


## Hosted acceptance and Google sign-in

On the linked development project the owner confirmed that all twelve migration versions match. Use `npm run check:setup -- --auth` for read-only diagnostics. Use `npm run test:phase3:hosted` to verify isolated profiles, authenticated quiz persistence and rewards with two disposable accounts. The test checks the linked project reference before creating its own users and cleans them up afterward. It uses a generated verification code and fixture questions. For Google dashboard settings and Android callbacks, follow the [Android guide](docs/ANDROID-TESTING-GUIDE.md). Current test evidence is in the [stabilization results](docs/TEST-RESULTS.md).
