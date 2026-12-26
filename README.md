# GreatMinds AI — Starter References for Codex

This folder is designed to be extracted into the root of your GitHub Codespaces repository.

## Files
- `design-references/01-onboarding-auth.png` — onboarding and login visual board.
- `design-references/02-core-learning.png` — home, quiz, tutoring, flashcards and content board.
- `design-references/03-planning-progress-account.png` — planning, progress, account and paywall board.
- `design-references/greatminds-logo-crop.png` — crop of user-supplied logo screenshot (raster draft; cleanup may be needed for production).
- `design-references/original-logo-reference.jpg` — user's original screenshot.
- `docs/original-explained-ui.pptx` — user's original detailed PowerPoint explanations.
- `docs/DESIGN_BRIEF.md` — human-readable specification created from user's design explanations and decisions.
- `docs/CODEX_START_PROMPT.md` — prompt to paste into Codex.

## After uploading this ZIP into Codespaces repository root
Unpack it in the Codespaces terminal:

```bash
unzip -o GreatMinds_Codex_Starter_Pack.zip
```

Then confirm:
```bash
ls design-references
ls docs
```

Start a Codex session with the 3 boards attached as visual input:

```bash
codex -i design-references/01-onboarding-auth.png,design-references/02-core-learning.png,design-references/03-planning-progress-account.png "Read docs/CODEX_START_PROMPT.md and docs/DESIGN_BRIEF.md, inspect the attached images and implement Phase 1 exactly as specified."
```

Alternative: run `codex` then paste the complete text from `docs/CODEX_START_PROMPT.md` into its chat. The `-i` command is more reliable for visual attachment in remote Codespaces than trying to paste clipboard images directly.

## Important
- Do NOT treat visuals as editable UI components: implement using React Native components.
- Dark and light mode supported; no purple anywhere.
- These reference boards are concept images and may contain illustrative values. Always use DESIGN_BRIEF for behavior.

## Phase 1 app

The implemented Expo application is in [`greatminds-ai/`](greatminds-ai/). See [the app README](greatminds-ai/README.md) for Codespaces web and Android preview instructions, working screens, architecture, and limitations.
