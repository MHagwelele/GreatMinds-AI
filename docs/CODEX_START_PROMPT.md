You are the senior React Native engineer and product-focused UI developer for GreatMinds AI. I am building an Android-first, later iOS, AI-powered learning environment. I am a beginner developer working in GitHub Codespaces (browser-based VS Code), using the Codex CLI. Your task is to IMPLEMENT the first visible, testable milestone—not just provide a plan.

FIRST, examine the current repository, list what exists, and preserve existing work. Do not create a nested Expo project if the repository is already the project root. If there is no working app, initialize Expo with TypeScript and Expo Router in this repository safely. Use only versions compatible with the installed Node version; tell me if the Codespace needs a newer Node runtime. Avoid needless dependencies and avoid switching environments.

READ BEFORE CODING:
- docs/DESIGN_BRIEF.md (requirements and original designer's intentions)
- design-references/01-onboarding-auth.png
- design-references/02-core-learning.png
- design-references/03-planning-progress-account.png
- design-references/greatminds-logo-crop.png
- docs/original-explained-ui.pptx (optional; the readable brief summarizes it)

VISUAL DIRECTIVES — STRICT:
1. The UI must match the premium visual direction in the uploaded images: clean spacing, big readable headings, rounded option cards, refined icons, consistent bottom navigation, polished states, responsive layout.
2. ABSOLUTELY NO PURPLE, violet, lavender, or purple gradients anywhere, including hidden theme tokens and default palettes.
3. Use charcoal #101210, royal blue #1958D8, white #FFFFFF, off-white #F7F8FA and restrained sage/orange/sky-blue accents. Support BOTH light and dark themes. Do not apply random shadows, gradients or decorative clutter.
4. Use the user's GreatMinds AI book/brain logo reference; do not invent a replacement brand or change the name.
5. Screens in design boards contain illustrative data and may have design/text inconsistencies; prioritize docs/DESIGN_BRIEF.md, then refine the images for consistent UI. Do not copy fake dates, false marketing claims, inconsistent progress steps or incorrect grade mapping as facts.

BUILD ONLY PHASE 1 IN THIS RUN:
A. Establish app foundations: Expo + TypeScript + Expo Router, theme tokens, reusable Button, Card, ChoiceCard, TextField, ProgressIndicator, SubjectTile, ScreenContainer, Header and TabBar components. Proper safe-area handling and Android back navigation.
B. Implement an attractive splash/start screen, welcome/introduction, a working onboarding selection journey (education level, grade/year relevant to level, learning goals, favorite subjects, optional preferred tools, completion), sign-up and login FORM UI. For authentication, do not pretend the app has an account system yet: mark forms as not connected and allow an explicit 'Explore demo' action to Home. Do NOT store or transmit password fields.
C. Implement a polished Home screen based on the Home reference: greeting using demo-safe placeholder, XP/streak placeholders clearly marked demo, current-day strip, daily learning tip card, subjects, continue-learning preview, access to Study/AI Tutor/Progress/Profile via navigation. For not-yet-built screens use clearly labeled and navigable placeholder screens—not broken buttons.
D. Keep the architecture easy to expand to Supabase auth, five-question ICT quiz, AI tutor, flashcards, syllabus, study plans, progress, capture notes, and subscriptions later. Do not implement real payment or API keys in this milestone.
E. Make screen copy clear and student-friendly. Add simple loading, empty, error and selection states as appropriate. Avoid unnecessary animations, and respect reduced-motion preferences.

WORKFLOW:
1. Briefly report what you found in the repo and the short implementation steps you will take.
2. Make actual code changes and install only required dependencies. Do not stop after proposing a plan.
3. Run available checks (TypeScript, lint/tests if configured) and fix errors.
4. Explain exactly how I can preview the app from GitHub Codespaces, including `npx expo start --web` and `npx expo start --tunnel` (for Expo Go if installed and compatible), and mention any tunnel prerequisites. Do not claim the preview worked if you have not tested it.
5. End with changed file summary, working screens, known limitations, and the next small task (five-question ICT quiz).

Success means I can actually navigate through a visually consistent, professional GreatMinds AI onboarding experience and view the Home screen—not just read descriptions. Maintain existing files and ask me a question only if an essential piece blocks implementation.
