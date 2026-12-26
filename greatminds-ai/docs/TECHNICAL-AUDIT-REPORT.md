# GreatMinds AI technical audit · 26 December 2026

**Decision:** preserve the recovered implementation and hold new feature work until authenticated practice works on a physical Android device. The highest-impact failures observed were development service configuration, private forwarding and dependency health. The original Expo Go exception still needs device evidence.

## Source and architecture

Reviewed both repository READMEs, design brief and phase records, Expo routes/components, state and service clients, quiz and assessment types, Node routes/provider, tests, twelve ordered SQL migrations, grants/RLS, email templates, lockfile and build configuration. Reviewed the modified/untracked inventory, starter archive and references before staging. Original Phase 2 branch and earlier nested checkpoints survive. The development branch now contains the integrated code. See [recovery details](RECOVERY-PLAN.md).

The client talks directly to Supabase Auth and learner-scoped PostgREST. The Node API verifies the bearer identity, resolves year/level/offering context, calls Gemini and writes snapshots and grades through privileged RPCs. The player receives redacted unanswered questions. PostgreSQL serializes completion and owns the XP ledger, progress summaries and learner isolation. SecureStore backs native refresh tokens, the browser stores refresh/OAuth state in sessionStorage, and web draft storage is in memory. On-device draft chunks and server-confirmed answers have separate lifetimes.

## Findings in order of recovery impact

| Priority | Evidence | Consequence and action |
|---|---|---|
| Blocking | Public Supabase settings exist on both sides. The configured project hostname returned ENOTFOUND. Read-only Auth and catalogue checks could not connect. | Verify the development project's active origin, DNS and network from the testing hosts. Confirm email and Google settings independently. |
| Blocking | `check:setup` found the server persistence key absent. Authenticated generation checks the key before AI generation. | Set the approved development secret in the backend only. Signup does not require this key. Verify generation/answer/finish after correcting connectivity. |
| Blocking for native QA | Local API health returned 200. Configured forwarded HTTPS health returned 302 without a GitHub browser session. | A native fetch cannot depend on the tester's GitHub browser login. Use private USB/loopback forwarding. |
| High | Online npm audit reported 11 affected package entries including 1 critical and 1 high. | Review transitive reachability and compatible patched versions before distributing builds. Re-run npm audit and all checks on a separate dependency patch. |
| High | Expo Doctor passed 19/20 checks. Six installed packages lag its SDK 58 recommendations. SDK 58 manifest and Hermes export succeeded. | Align versions with Expo's resolver, then rebuild and compare on the same phone. Device error causation remains unproven. |
| Medium | `server/http.mts` limits provider concurrency in process. Foundation reads and upstream identity checks have different handling from provider requests. | Before shared deployment, define limits for upstream Auth/catalogue traffic and multi-instance quotas. Monitor 429/5xx rates without logging learner content. |
| Medium | `server/curriculum-context.mts` can select a reviewed topic, but does not pass source IDs into the history snapshot builder. Offerings alone carry no reviewed objectives. | Preserve source provenance end to end and test an educator-reviewed topic. Keep current general-practice labels for uncovered material. |
| Medium | `src/services/notes.ts` sends user-selected content to a separately configured endpoint; none is configured. | Treat extraction as optional until the endpoint, file validation, redirect policy, upload consent and retention are verified. |
| Medium | Generation is issued with fresh server IDs. Answer replay and completion are tested, while re-sending a generation request after a lost response has no client idempotency key. | Before shared rollout, verify duplicate-generation behavior and bound potential duplicate provider usage. |
| Maintenance | CLI/browser QA tools are external to project devDependencies; local Auth test requires its own disposable stack. No tracked CI workflow enforces the suite. | Document/pin the QA toolchain and run typecheck, lint, fixture suites, disposable SQL and exports in CI when ready. |

## Security and dependency evidence

A redacted scan checked 184 working files and 166 reachable historical Git blobs before checkpointing, including archive members. It compared known local keys and looked for common provider tokens, private keys, dotenv files and credential-bearing URLs. The URL hit was an intentional invalid-input fixture on an example domain. No matching live credential was found in the publication set. The two private dotenv files are ignored. The checked-in examples contain field names and placeholders. A separate scan of 23 emitted JS, Hermes, HTML and JSON files found neither privileged variable name nor the configured Gemini key. The Supabase service key was absent. This is a targeted scan, not a guarantee against every form of disclosure.

The online npm report counted nine moderate, one high and one critical package entries, including indirect dependants. The alerts include Windows process spawning in cross-spawn, memory consumption in ws, glob handling in minimatch and source-map disclosure in terser. Distribution and platform affect exposure. The audit did not demonstrate a compromise of a phone or server. Review the installed paths with `npm explain cross-spawn`, `npm explain ws`, `npm explain minimatch` and `npm explain terser`. [cross-spawn advisory](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) · [ws advisory](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) · [minimatch advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249) · [terser advisory](https://github.com/advisories/GHSA-6jpm-p5cq-9q44)

Database tests exercise owner-only reads, role grants, profile backfill, immutable history and concurrent reward accounting. The service role is privileged. It belongs exclusively on the server, with the corresponding publishable key and per-user bearer on the client. Browser sessionStorage is accessible to same-origin JavaScript, making web dependency hygiene important. Logout clears the local session and attempts remote revocation on a best-effort basis. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)

## Documentation drift

- Historical November reports cover eleven migrations and older SDK patches. December source adds Google PKCE, the development preview and migration 012. The twelve-migration SQL run now verifies the profile backfill.
- Older docs say a web reload requires login. The current tab-scoped refresh token survives reload in the same tab. A device reinstall and a browser reload exercise different storage paths.
- Earlier summaries refer to the private checkpoint repository as the place holding Phase 3 and say hosted settings are absent. The development branch now contains the work. The public settings exist, the configured host failed DNS here, and the server secret is missing.
- The original brief calls for offline five-question ICT practice, education through tertiary level and an app-open streak. Today's main path is authenticated, server-generated secondary practice with eligible-completion streaks. The disconnected sample covers a narrower case.
- The root README describes unpacking a starter ZIP over a new checkout. Use the recovery instructions for this populated repository. Prior release reports are historical evidence and do not certify today's hosted services.

The [feature matrix](DEVELOPMENT-STATUS.md), [current test results](TEST-RESULTS.md), [Android procedure](ANDROID-TESTING-GUIDE.md) and [roadmap](UPDATED-DEVELOPMENT-ROADMAP.md) distinguish source implementation from acceptance.
