# GreatMinds AI — Visual Design and Product Brief

## Source priority
1. The user's original PowerPoint explanations and product requirements determine behavior and feature intent.
2. The original user-supplied logo is the brand reference; `design-references/greatminds-logo-crop.png` is a convenient crop of the same source.
3. The three visual design boards show a proposed visual direction only. They are NOT pixel-perfect specifications. Some text, grades, dates, amounts, and state examples in them are illustrative and may conflict with the original description. Implement consistent logical behavior instead of copying mistakes.

## Product
GreatMinds AI is a mobile learning environment for learners in primary school, secondary school, and tertiary education. It helps learners understand concepts, practice, review answers, prepare for exams, plan studying, and track progress. It must feel supportive and focused, not like a toy or an advertisement. Android first; preserve a route to iOS with Expo React Native.

## Brand and visual system — non-negotiable
- NEVER use purple/violet/lavender/indigo backgrounds, accents, borders, gradients, icons or illustrations. No purple gradients.
- Palette: charcoal #101210; royal blue #1958D8; white #FFFFFF; off-white #F7F8FA; sage #DDECE3; warm amber #F4B65B; sky blue #B9D8FB; neutral grays.
- Blue may be used for primary buttons, focus, links, selected tabs, and progress. Green for success, orange for tips, red for error/destructive states. Avoid gratuitous gradients.
- Responsive mobile-first, premium legible sans-serif typography, clear hierarchy, 8px spacing rhythm, roughly 44–48pt touch targets, safe area, keyboard handling, contrast, reduced motion settings.
- Support both LIGHT and DARK themes, respect device preference, allow manual preference later.
- Reuse consistent buttons, subject tiles, selection cards, chips, inputs, nav bar, and header throughout.
- Adapt the supplied book/brain logo rather than substituting a generic brain icon. Crop is a raster reference and may require cleanup before final app release.

## Reference images
- `design-references/01-onboarding-auth.png`: splash, welcome, education level, grade, goals, subject selection, tools/preferences, completion, signup/login.
- `design-references/02-core-learning.png`: home, side menu, quiz creation, quiz session, confirmation, results, review, AI tutor, flashcards, notes capture, syllabus.
- `design-references/03-planning-progress-account.png`: study plan, today goals, progress, notifications, profile, settings, subject management, Pro/paywall, support, learning insight.

## Intended interaction details from the original user explanations
- Splash shows the GreatMinds AI logo.
- Three initial onboarding/introduction screens precede sign-up/login in the original deck; adapt to the longer personalized flow approved in discussion: welcome -> level -> grade/year -> goals -> subjects -> learning tools (optional) -> completion -> registration/login. Make step counting consistent, and allow revisiting optional choices.
- Home: subjects with related icons/emoji; dynamically current weekday; XP animated when awarded; streak intended to reflect consecutive days the app is opened; daily tips can be saved and shared; music controls (planned): tap to mute/unmute; song title briefly scrolls in and out, with Pro teaser in same region (avoid clashes). Music is optional and defer actual playback to later.
- Side menu: notifications, syllabus, progress, study plan, upgrade.
- Quiz: first select subject/topic (or custom topic), then choose difficulty, types, and number of questions; original deck requests a settings pop-up/sheet after GO. Show progress, elapsed timer, answer submission, feedback with explanations, next, exit confirmation. Results: score, XP earned, retry, answer review, return home. Avoid XP farming on retries by choosing a transparent scoring policy when backend is built.
- AI tutor: conversational interface with persistent history when backend is connected; do not claim history persists before it does.
- Flashcards: subject/topic/count selection, tap-to-flip, shuffle, next/previous, quit confirmation.
- Syllabus: browse by school level, grade/form, term, subject. PDF downloading is a future capability only when real licensed or authorized documents are supplied. Do not fabricate official materials.
- Study plan: add, view, edit scheduled study sessions.
- Progress: time spent, XP history, subject insights and recommendations. Do not fabricate real analytics.
- Capture: camera scan/upload notes and create custom quizzes from them. Phase later.
- Profile: settings, help, manage subjects, logout, delete account; theme/music/sound options in settings.
- Paywall: planned as a later phase; no actual charging, prices, unlimited access or false promises without confirmed business plan.

## Navigation
Recommend stable five-tab shell: Home, Study, AI Tutor, Progress, Profile. Home can open a side menu for utilities such as Notifications, Syllabus, Study Plan, Capture Notes, Settings, Help, and Pro. Deep flows (quiz, flashcards, onboarding) use proper stack navigation and back behavior. Do not copy contradictory navigation states from the image boards.

## Work stages
**Phase 1:** inspect repository; initialize Expo + TypeScript + Expo Router only if missing; design tokens; reusable component library; navigation; full working onboarding flow using local preferences; sign-in and sign-up UI as VISUAL ONLY until Supabase is added; demo/preview mode; polished Home screen with local placeholder information; previews and basic checks.
**Phase 2:** end-to-end 5-question ICT quiz offline/local seed questions with explanation, results, review, retry; state management and tests.
**Phase 3:** Supabase auth, profiles, quiz history, row-level security and persistence. Do not expose secrets in app files.
**Phase 4:** AI tutor and generated quizzes safely via backend server endpoint, then flashcards, plans, progress, content, capture and Pro incrementally.

## Acceptance criteria for Phase 1
- Runs in the GitHub Codespaces environment and can be previewed via Expo web and/or Expo Go.
- First-run welcome and onboarding can be navigated forward/back, selections remain while app stays open, and the Home layout renders.
- User can switch light/dark theme (or follow device settings), and all screens stay readable on narrow Android devices.
- UI visually reflects the attached reference boards, but all purple is excluded.
- No dead primary buttons: either function properly or are visibly labeled 'Coming soon' and disabled.
- No fake login, fake billing, or invented user data persistence. Add a demo route without implying account authentication.
- TypeScript check and any existing tests succeed; report what was actually verified.
- Save a sensible README with steps to run and see the work; report limitations.
