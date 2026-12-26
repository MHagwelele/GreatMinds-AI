# GreatMinds AI technical audit · 26 December 2026

**Decision:** preserve the recovered implementation and hold new feature work until authenticated practice works on a physical Android device. The highest-impact failures observed were development service configuration, private forwarding and dependency health. The original Expo Go exception still needs device evidence.

## Source and architecture

Reviewed both repository READMEs, design brief and phase records, Expo routes/components, state and service clients, quiz and assessment types, Node routes/provider, tests, twelve ordered SQL migrations, grants/RLS, email templates, lockfile and build configuration. Reviewed the modified/untracked inventory, starter archive and references before staging. Original Phase 2 branch and earlier nested checkpoints survive. The development branch now contains the integrated code. See [recovery details](RECOVERY-PLAN.md).

The client talks directly to Supabase Auth and learner-scoped PostgREST. The Node API verifies the bearer identity, resolves year/level/offering context, calls Gemini and writes snapshots and grades through privileged RPCs. The player receives redacted unanswered questions. PostgreSQL serializes completion and owns the XP ledger, progress summaries and learner isolation. SecureStore backs native refresh tokens, the browser stores refresh/OAuth state in sessionStorage, and web draft storage is in memory. On-device draft chunks and server-confirmed answers have separate lifetimes.

## Findings in order of recovery impact

| Priority | Evidence | Consequence and action |
|---|---|---|
| Resolved | Hosted Auth and curriculum responded over HTTPS, including five available levels. Email confirmation is enabled. | The disposable-learner test verified signup and recovery codes. Inbox delivery and optional Google consent remain open. |
| Resolved | The server-only persistence key is configured. Authenticated issue, grading, finish, restore, isolated history and one 35 XP award passed against hosted Supabase. | Gemini supplied fixture content in this test. Verify the live provider separately. |
| Blocking for native QA | Local API health returned 200. Configured forwarded HTTPS health returned 302 without a GitHub browser session. | A native fetch cannot depend on the tester's GitHub browser login. Use private USB/loopback forwarding. |
| Moderate | Compatible updates reduced npm findings from eleven to three moderate package entries on the Expo fingerprint toolchain. | Monitor the upstream minimatch dependency before distribution. |
| SDK aligned | Six SDK 58 packages were aligned. Expo Doctor passed 20/20. | Compare the repaired build and transport on the same phone. |
| Medium | `server/http.mts` limits provider concurrency in process. Foundation reads and upstream identity checks have different handling from provider requests. | Before shared deployment, define limits for upstream Auth/catalogue traffic and multi-instance quotas. Monitor 429/5xx rates without logging learner content. |
| Medium | `server/curriculum-context.mts` can select a reviewed topic, but does not pass source IDs into the history snapshot builder. Offerings alone carry no reviewed objectives. | Preserve source provenance end to end and test an educator-reviewed topic. Keep current general-practice labels for uncovered material. |
| Medium | `src/services/notes.ts` sends user-selected content to a separately configured endpoint; none is configured. | Treat extraction as optional until the endpoint, file validation, redirect policy, upload consent and retention are verified. |
| Medium | Generation is issued with fresh server IDs. Answer replay and completion are tested, while re-sending a generation request after a lost response has no client idempotency key. | Before shared rollout, verify duplicate-generation behavior and bound potential duplicate provider usage. |
| Maintenance | CLI/browser QA tools are external to project devDependencies; local Auth test requires its own disposable stack. No tracked CI workflow enforces the suite. | Document/pin the QA toolchain and run typecheck, lint, fixture suites, disposable SQL and exports in CI when ready. |

## Security and dependency evidence

A redacted scan checked 184 working files and 166 reachable historical Git blobs before checkpointing, including archive members. It compared known local keys and looked for common provider tokens, private keys, dotenv files and credential-bearing URLs. The URL hit was an intentional invalid-input fixture on an example domain. No matching live credential was found in the publication set. The two private dotenv files are ignored. The checked-in examples contain field names and placeholders. A separate scan of 23 emitted JS, Hermes, HTML and JSON files found neither privileged variable name nor the configured Gemini key. At the time of that historical scan the Supabase service key was absent. This is a targeted scan, not a guarantee against every form of disclosure.

The initial online npm report counted nine moderate, one high and one critical package entries, including indirect dependants. The alerts include Windows process spawning in cross-spawn, memory consumption in ws, glob handling in minimatch and source-map disclosure in terser. Distribution and platform affect exposure. The audit did not demonstrate a compromise of a phone or server. Review the installed paths with `npm explain cross-spawn`, `npm explain ws`, `npm explain minimatch` and `npm explain terser`. [cross-spawn advisory](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) · [ws advisory](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) · [minimatch advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249) · [terser advisory](https://github.com/advisories/GHSA-6jpm-p5cq-9q44)

Database tests exercise owner-only reads, role grants, profile backfill, immutable history and concurrent reward accounting. The service role is privileged. It belongs exclusively on the server, with the corresponding publishable key and per-user bearer on the client. Browser sessionStorage is accessible to same-origin JavaScript, making web dependency hygiene important. Logout clears the local session and attempts remote revocation on a best-effort basis. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)

## Documentation drift

- Historical November reports cover eleven migrations and older SDK patches. December source adds Google PKCE, the development preview and migration 012. The twelve-migration SQL run now verifies the profile backfill.
- Older docs say a web reload requires login. The current tab-scoped refresh token survives reload in the same tab. A device reinstall and a browser reload exercise different storage paths.
- Earlier summaries refer to the private checkpoint repository as the place holding Phase 3 and say hosted settings are absent. The development branch now contains the work. The hosted origin and server credential have since passed a two-learner acceptance test.
- The original brief calls for offline five-question ICT practice, education through tertiary level and an app-open streak. Today's main path is authenticated, server-generated secondary practice with eligible-completion streaks. The disconnected sample covers a narrower case.
- The root README describes unpacking a starter ZIP over a new checkout. Use the recovery instructions for this populated repository. Prior release reports are historical evidence and do not certify today's hosted services.

The [feature matrix](DEVELOPMENT-STATUS.md), [current test results](TEST-RESULTS.md), [Android procedure](ANDROID-TESTING-GUIDE.md) and [roadmap](UPDATED-DEVELOPMENT-ROADMAP.md) distinguish source implementation from acceptance.


Compatible updates installed cross-spawn 7.1.2, ws 7.5.16, terser 5.51.4 and updated TypeScript ESLint dependencies. The remaining three npm entries are `expo → @expo/fingerprint → minimatch@10.2.6`. The fingerprint tool accepts minimatch 10.x. Both advisory ranges include that version. npm proposes Expo 52.0.49 as a forced remediation. Keep SDK 58 and recheck when the upstream dependency range changes. See the [glob amplification advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249) and [escape handling advisory](https://github.com/advisories/GHSA-c859-jr93-m5j4).
