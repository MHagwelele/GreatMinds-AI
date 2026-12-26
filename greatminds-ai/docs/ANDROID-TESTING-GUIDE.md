# Android testing guide · SDK 58

**Use a USB-connected development APK for acceptance.** It includes the project's native dependencies and registers `greatmindsai` for Google sign-in. A debug APK still loads JavaScript from Metro. USB forwarding removes the Expo tunnel from that path. The app separately contacts the quiz API and Supabase.

## What the investigation established

After SDK alignment, Metro on loopback served the Android manifest and its complete 9,064,436-byte JavaScript launch asset with HTTP 200. Android Hermes and web export succeeded. The project uses Expo's default Metro configuration. It has a development APK profile in `eas.json`, dynamic Android package configuration and no configured EAS Update URL/runtime channel. A Java “Failed to download remote update” message alone cannot identify the failing host. A device log and the actual manifest/bundle request are still needed.

The backend returned JSON health on loopback. The configured Codespaces HTTPS health URL returned HTTP 302 to an unauthenticated request. The subsequent hosted check reached Supabase over HTTPS and passed the two-learner integration test. These affect different stages. A working Welcome screen establishes JavaScript loaded. An account or quiz error after Welcome calls for service diagnostics.

## Local APK and USB workflow

Use a computer physically connected to the phone with a data cable, USB debugging enabled and the computer authorized. Install Git, Node 24.3+ on the 24.x line, npm, JDK 17, Android Studio, Android SDK Platform 37, the corresponding build tools and platform-tools. Configure `JAVA_HOME`, the Android SDK path and `adb` on PATH. Use Android 7+ for SDK 58. Building locally requires space for Gradle and the Android SDK. [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/) · [Android environment setup](https://docs.expo.dev/get-started/set-up-your-environment/)

1. Clone the development branch on the USB host. In the app directory run the following on a fresh checkout. Set the owner-assigned reverse-domain application ID via the prompt. Use the same ID for later rebuilds.

   ```sh
   npm ci
   java -version
   adb devices -l
   read -r -p 'Approved Android application ID: ' ANDROID_APPLICATION_ID
   export ANDROID_APPLICATION_ID
   export EXPO_PUBLIC_QUIZ_API_URL=http://127.0.0.1:3001/quiz
   npm run check:setup
   npm run check:setup -- --auth
   ```

   Supply the app's public Supabase URL and publishable key and the server's matching URL, publishable key, service key and Gemini settings in their respective ignored local files. Use the exact loopback quiz URL above for a development build. The app restricts insecure quiz URLs to this development exception. A project ID is used for a linked EAS project, and is unnecessary for the local Gradle workflow.

2. In one terminal on the USB host run `npm run server`. Check that `curl -fsS http://127.0.0.1:3001/health` returns JSON. In the terminal with the exported application ID and quiz URL, run:

   ```sh
   adb reverse tcp:8081 tcp:8081
   adb reverse tcp:3001 tcp:3001
   npx expo run:android --device --no-bundler
   npx expo start --dev-client --localhost --port 8081 --clear
   ```

   Open GreatMinds AI. If the launcher needs a URL, enter `http://127.0.0.1:8081` or open the device from the Metro terminal. If using local Supabase, also reverse port 54321 and use the corresponding public loopback project settings. The debug APK is normally under `android/app/build/outputs/apk/debug/`. For a second device, use `adb -s DEVICE_SERIAL install -r android/app/build/outputs/apk/debug/app-debug.apk` and configure its reverses. [Expo local app development](https://docs.expo.dev/guides/local-app-development/)

3. For Codespaces-hosted Metro or API, forward the appropriate ports privately to the USB computer first. Example for two terminals on that computer:

   ```sh
   gh codespace ports forward 8081:8081 -c "$CODESPACE_NAME"
   gh codespace ports forward 3001:3001 -c "$CODESPACE_NAME"
   ```

   Set `CODESPACE_NAME` there to the selected Codespace and authenticate GitHub CLI. Run each service in only one place. Run `adb reverse` on the physical USB computer. A remote Codespace terminal cannot see a locally attached phone by default. Check the forwarded health response locally before launching the app.

## Diagnose Expo Go or a tunnel

- Use an SDK 58-compatible Android Expo Go build. With the dev-client package installed, explicitly select Expo Go with `EXPO_PUBLIC_QUIZ_API_URL=http://127.0.0.1:3001/quiz npx expo start --go --localhost --port 8081 --clear` for USB. For USB, reverse 8081, then run `adb shell am start -a android.intent.action.VIEW -d exp://127.0.0.1:8081 -p host.exp.exponent`. [Expo Go versions](https://expo.dev/go)
- On a shared LAN use `npx expo start --go --lan --port 8081` with a reachable host and a firewall rule for Metro. For a temporary tunnel use `npx expo start --go --tunnel --clear`. The installed CLI's ngrok resolver requests `@expo/ngrok@^4.1.0` when using that provider. Follow the CLI prompt for the selected tunnel provider. Both ends need internet access. Scan the newly printed QR. A Metro tunnel forwards the bundle service only. No public tunnel was opened during this audit. [Expo CLI](https://docs.expo.dev/more/expo-cli/)
- On the Metro host, `curl -fsS http://127.0.0.1:8081/status` should return `packager-status:running`. Request the manifest with `curl -fsS -H 'expo-platform: android' -H 'Accept: application/expo+json' http://127.0.0.1:8081/`. Inspect the launch-asset host locally. On the phone, check the same route and backend health in the intended network configuration. An HTML login page or redirect at the API is evidence to use private forwarding.
- During reproduction, use `adb logcat -v time -s ExpoUpdates ReactNativeJS AndroidRuntime` and record the exception cause, HTTP status, DNS/TLS error, SDK/app version, Metro request timestamp and network type. Redact query strings, tokens, email addresses and private hostnames. Compare USB with tunnel on the same commit. Record whether the request reached Metro and whether the manifest and bundle both returned 200.

## OAuth and acceptance

The hosted Auth settings check reports Google disabled. The project owner can enable it using the following steps.

1. In the intended development Supabase project, open **Authentication → Sign In / Providers → Google**. Copy the displayed callback URL. For the standard project domain it is `https://<project-ref>.supabase.co/auth/v1/callback`.
2. In the matching Google Cloud project, open **Google Auth Platform**. Set up Branding and Audience for the intended testers. For an external app in Testing, add the authorized Google test accounts under Audience. Configure the basic email and profile scopes.
3. Under **Clients**, create or select a **Web application** OAuth client. Under **Authorized redirect URIs**, paste the exact HTTPS callback from step 1. Save. The callback Google delivers is to Supabase.
4. In Supabase’s Google provider panel, enter that web client ID and secret, enable Google and save. Keep the secret in the dashboard. Under **Authentication → URL Configuration**, add the exact mobile redirect `greatmindsai:///auth-callback` and, if testing web, the exact web origin followed by `/auth-callback`. Use a controlled web origin for the Site URL.
5. Run `npm run check:setup -- --auth` and verify Google is enabled. Use the USB development client for native Google sign-in. Check cancellation, successful consent, app return after cold start, session restoration and account switching. Check that each account opens its own profile. The test suite separately exercises PKCE using fixtures. [Supabase Google setup](https://supabase.com/docs/guides/auth/social-login/auth-google)

On a phone, verify email confirmation/recovery, paused onboarding, dark/light mode, keyboard and Back, five-question completion, history after restart, exactly one 35 XP award for an eligible 5/5, a second isolated account, network loss and reinstall. Use disposable learners. Do not capture secrets in screenshots.

The existing EAS `development` profile selects internal distribution, a development client and APK output. If the owner later chooses EAS, first configure the approved Android ID, linked project UUID, development public environment and signing credentials. The corresponding command is `npx eas-cli@latest build --platform android --profile development`. This is a cloud build and is outside the local, charge-free test procedure. [Expo APK builds](https://docs.expo.dev/build-reference/apk/)
