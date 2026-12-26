# Recovery plan · 26 December 2026

## Recovery points

| Reference | Contents |
|---|---|
| `9a65938` | Original main branch on GitHub |
| `ba13d2a` | Local Phase 2 completion branch |
| `ee512aa` | Development branch before this recovery |
| `1608413247bfbc688b3df505502624df597b44b3` | Reviewed Phase 3 sources, original work and recovery exclusions. Created in the main repository and pushed to origin. |
| `greatminds-ai/.phase3-checkpoints/recovery-20261226.bundle` | Verified full Git history through the source checkpoint. Earlier nested Git history and bundles remain available separately. |

The original inventory contained 43 tracked modifications and 69 individual untracked files. The source checkpoint contains 111 changed paths including updated root ignore rules. It covers the app, backend, scripts, lockfile, migrations, tests, email templates, EAS profile, public environment examples, design briefs and six image references. Its committed app changes were recovered from the working tree.

Private app and server dotenv files, generated Expo/Metro files, dependencies, native output, Supabase CLI state and nested checkpoints stay local. The starter ZIP largely duplicates the extracted sources. It also contains the original PowerPoint with author metadata. Both originals were retained locally. Keep an owner-controlled copy of these files and private configuration separately from Git. The Git bundle and remote branch recover source only.

## Restore without touching a working checkout

Use an unused destination on a machine with Git and repository access.

```sh
git clone --branch codex/phase3a-foundation --single-branch https://github.com/MHagwelele/GreatMinds-AI.git GreatMinds-recovered
git -C GreatMinds-recovered merge-base --is-ancestor 1608413247bfbc688b3df505502624df597b44b3 HEAD
git -C GreatMinds-recovered log -3 --oneline
```

For the independent source checkpoint, run from the original repository root.

```sh
git bundle verify greatminds-ai/.phase3-checkpoints/recovery-20261226.bundle
git clone -b codex/phase3a-foundation greatminds-ai/.phase3-checkpoints/recovery-20261226.bundle ../GreatMinds-source-checkpoint
git -C ../GreatMinds-source-checkpoint rev-parse HEAD
```

## Bring up the recovered project

1. Install Node 24.3+ within the 24.x line and run `npm ci` in the app directory. Record Node and npm versions.
2. Supply development-only settings from the owner's secret store. Use the two tracked examples as field lists. On a fresh checkout copy each example to its respective ignored `.env.local`. Run `npm run check:setup` and `npm run check:setup -- --auth`.
3. Run the local suites in [TEST-RESULTS.md](TEST-RESULTS.md). Verify twelve migrations on a disposable database. Compare any development project's migration history with the local filenames before applying missing migrations under that project's backup procedure.
4. Start the backend, verify its health locally, then use the [Android guide](ANDROID-TESTING-GUIDE.md) to test actual network paths. Record only redacted results.
5. If a regression appears, check out the specific commit in a fresh worktree and compare its tests. Keep changes on the development branch. The December checkpoint restores application source, not external database rows, email templates configured on a host, OAuth settings or signing credentials.


## Current recovery checkpoint

Commit `346982e` contains the earlier recovery documentation. On 26 December the linked development database passed a two-account Auth, onboarding, recovery, isolated history and reward check. Its twelve migrations already match the owner's remote ledger. To reproduce this milestone from the updated branch, restore the ignored development settings, confirm the CLI points to the intended development project, run `npm ci`, `npm run check:setup -- --auth` and `npm run test:phase3:hosted`. The test uses the server key only for the disposable identities and normal backend database operations. Use the Android guide for the remaining device checks and the test report for the live Gemini gate.
