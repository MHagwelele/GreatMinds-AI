import { createQuizServer } from './http.mts';
const port = Number(process.env.QUIZ_SERVER_PORT || 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid QUIZ_SERVER_PORT.');
const server = createQuizServer({ apiKey: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL, webOrigin: process.env.QUIZ_WEB_ORIGIN });
server.requestTimeout = 65000;
server.headersTimeout = 15000;
server.listen(port, '127.0.0.1', () => {
  console.log(`GreatMinds quiz backend listening on http://127.0.0.1:${port}`);
  console.log(`Gemini provider ${process.env.GEMINI_API_KEY?.trim() ? 'configured (not yet verified)' : 'not configured: set GEMINI_API_KEY on the server'}`);
});
