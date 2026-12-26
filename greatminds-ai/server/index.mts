import { createQuizServer } from './http.mts';
import { fileURLToPath } from 'node:url';
import { quizWeb } from './quiz-web.mts';

const port = Number(process.env.PORT || process.env.QUIZ_SERVER_PORT || 3001);
const host = process.env.HOST || '127.0.0.1';
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid QUIZ_SERVER_PORT.');
const web = quizWeb(fileURLToPath(new URL('../dist/quiz-web/', import.meta.url)));
const previewOrigin = web && process.env.CODESPACE_NAME && process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN
  ? `https://${process.env.CODESPACE_NAME}-${port}.${process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}`
  : undefined;
const server = createQuizServer({ foundation: { url: process.env.SUPABASE_URL, publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.SUPABASE_ANON_KEY?.trim(), serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY }, web, previewOrigin, apiKey: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL, fallbackModel: process.env.GEMINI_FALLBACK_MODEL, webOrigin: process.env.QUIZ_WEB_ORIGIN });
server.requestTimeout = 65000;
server.headersTimeout = 15000;
server.listen(port, host, () => {
  console.log(`GreatMinds quiz backend listening on http://127.0.0.1:${port}`);
  console.log(`Gemini provider ${process.env.GEMINI_API_KEY?.trim() ? 'configured (not yet verified)' : 'not configured: set GEMINI_API_KEY on the server'}`);
});
