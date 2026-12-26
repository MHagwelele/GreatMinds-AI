# Deploy the GreatMinds quiz API to Railway

Use the existing project **greatminds-ai**, service **amused-prosperity** and its existing GitHub deployment environment. GitHub recorded a failed Railway deployment at `5492e3e`. Its status said “Deployment failed” and linked to the Railway dashboard. The build logs are needed to establish the original Railpack cause. To recover the evidence, open that failed deployment, select **Build Logs**, and copy the first failing command, the preceding output, Node/npm versions and exit code. Remove secret values before sharing.

## Configure the existing service

| Dashboard setting | Value |
|---|---|
| Source repository and branch | `MHagwelele/GreatMinds-AI`, `codex/phase3a-foundation` |
| Root directory | `/greatminds-ai` |
| Builder | Dockerfile in the root of that source directory, named `Dockerfile` |
| Custom build command | Clear the old `npm ci` override. The Dockerfile installs the backend lockfile. |
| Custom start command | Clear the override to use the image CMD. The image also supports the existing `npm run server` override. |
| Healthcheck | HTTP `/health`, timeout 60 seconds |
| Network | Generate a public Railway HTTPS domain on this service. Route it to the process listening on Railway’s assigned `PORT`. |
| Replicas | One during trial verification. Check remaining trial balance in Usage before another build. |

1. In **Variables**, supply `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (or existing `SUPABASE_ANON_KEY`), `SUPABASE_SERVICE_ROLE_KEY`, and `GEMINI_API_KEY` from the approved backend configuration. Use the existing `GEMINI_MODEL` and `GEMINI_FALLBACK_MODEL` settings where configured. For a separate browser client set `QUIZ_WEB_ORIGIN` to its exact origin. Native apps do not require a browser origin. The image supplies `HOST=0.0.0.0`. Leave `PORT` to Railway. Keep these settings out of Git and container build arguments.
2. Check the latest automatic GitHub deployment before starting a manual deployment. Apply any staged settings once. Verify the commit, Dockerfile detection, successful image build and passing healthcheck. If it fails, inspect build logs for image/install errors and deployment logs for startup or port errors. A passing build alone establishes only that an image was created. [Railway Dockerfiles](https://docs.railway.com/builds/dockerfiles) · [Railway healthchecks](https://docs.railway.com/deployments/healthchecks)
3. In **Settings → Networking → Public Networking**, copy the generated domain. Run these commands from a machine with internet access. Enter the HTTPS origin without a trailing slash. [Railway public networking](https://docs.railway.com/networking/public-networking)

   ```sh
   read -r -p 'Deployed Railway HTTPS origin: ' API_ORIGIN
   curl -fsS --max-time 15 "$API_ORIGIN/health"
   curl -fsS --max-time 15 "$API_ORIGIN/curriculum/levels"
   curl -sS --max-time 15 -o /dev/null -w '%{http_code}\n' \
     -H 'Content-Type: application/json' -d '{}' "$API_ORIGIN/quiz"
   ```

   Expect JSON health with `status=ok`, `provider=gemini` and `configured=true`, five levels for 2026, and HTTP 401 for the unsigned POST. A health response confirms that a Gemini key is present. Live grading requires a separate authenticated test. Check that Railway has the intended Supabase settings because the catalogue has a disconnected preview.
4. Use the verified origin plus `/quiz` in EAS preview. Verify a disposable learner’s login, saved profile and history on the published host before sharing a preview build. Keep live inference within the confirmed free allocation. [EAS preview guide](EAS-PREVIEW-BUILD-GUIDE.md)
