# Backend hosting and local verification

The service runs Node 24 directly on the TypeScript entry point `server/index.mts`. The image includes the quiz server, the rollout JSON and shared types. Its separate manifest and lockfile in `server/runtime/` install the existing Gemini SDK and static-file middleware with their transitive dependencies. Maintain these two direct versions together with the app lockfile when updating the backend. The base image digest fixes the Node and OS image used for each commit. Refresh it deliberately when taking security patches. The image runs as the unprivileged Node user. Private dotenv files, Expo, native assets, tests and local web exports are excluded from the build context.

Railpack detects Node from a package manifest and supports selecting the Node version with `engines.node` or `RAILPACK_NODE_VERSION`. At the failed commit the root manifest had no Node engine declaration and described both Expo and the backend. A local dry run resolved 838 packages for the app lockfile, compared with 61 installed dependencies for the backend-only image. These observations motivated the Dockerfile. They do not establish which Railpack step failed. [Railpack Node configuration](https://railpack.com/languages/node)

## Start locally

From the application directory, use `npm run server` for ordinary local development. Its default is loopback on port 3001. To reproduce the container smoke test:

```sh
docker build -t greatminds-quiz:verify .
docker run --rm --name greatminds-quiz-verify --read-only --memory=256m --cpus=1 \
  --env-file server/.env.local -e PORT=4321 -p 127.0.0.1:4321:4321 greatminds-quiz:verify
```

In a second terminal run `curl -fsS http://127.0.0.1:4321/health` and `curl -fsS http://127.0.0.1:4321/curriculum/levels`. Stop the foreground container with Ctrl+C. The 256 MiB limit was used for a startup smoke test. Measure real traffic before choosing production capacity. Local container runtime settings are accessible to the administrator of that Docker daemon.

## Verification boundaries

The server verifies the caller with Supabase Auth and resolves their profile before issuing a quiz. Database functions scope private attempts to their owner and serialize completion/rewards. The request listener validates methods, content types and body sizes, and applies per-process request and concurrency limits. One replica bounds trial usage. Provider retries, validation and answer evaluation have fixture regressions. The test command below uses real hosted Supabase, a local HTTP quiz server and a deterministic provider. Run it only when linked to the intended development database. It creates and removes two disposable accounts.

```sh
GM_TEST_LIVE_GEMINI=off npm run test:phase3:hosted
```

The confirmed-free-tier option in [test results](TEST-RESULTS.md) exercises the real provider. It still targets a local instance of the HTTP server. Use the HTTPS checks in the [Railway deployment guide](RAILWAY-DEPLOYMENT-GUIDE.md) to validate the deployment itself.
