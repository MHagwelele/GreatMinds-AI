import { createServer, type IncomingMessage } from 'node:http';
import { parseGenerationInput } from '../src/types/quiz.ts';
import { ApiError, generateFromAI, type ProviderConfig } from './provider.mts';

type ServerConfig = ProviderConfig & { webOrigin?: string; requestsPerMinute?: number };
function readJSON(request: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    const cleanup = () => { clearTimeout(timeout); request.off('data', onData); request.off('end', onEnd); request.off('error', onError); request.off('aborted', onAborted); };
    const fail = (error: Error) => { cleanup(); request.resume(); reject(error); };
    const onData = (chunk: Buffer) => {
      size += chunk.length;
      if (size > 200000) { fail(new ApiError(413, 'The quiz request is too large. Use shorter notes.')); return; }
      chunks.push(chunk);
    };
    const onEnd = () => { cleanup(); try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new ApiError(400, 'Send a valid JSON quiz request.')); } };
    const onError = () => fail(new ApiError(400, 'Could not read the quiz request.'));
    const onAborted = () => fail(new ApiError(400, 'Quiz request cancelled.'));
    const timeout = setTimeout(() => fail(new ApiError(408, 'Quiz request timed out.')), 10000);
    request.on('data', onData); request.once('end', onEnd); request.once('error', onError); request.once('aborted', onAborted);
  });
}

export function createQuizServer(config: ServerConfig) {
  // Development safeguards bound paid-provider calls; production needs user authentication at the gateway.
  const requests = new Map<string, { count: number; until: number }>();
  let active = 0;
  return createServer(async (request, response) => {
    response.setHeader('Content-Type', 'application/json');
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    const send = (status: number, value: unknown) => { if (!response.destroyed) { response.statusCode = status; response.end(JSON.stringify(value)); } };
    const origin = request.headers.origin;
    if (origin) {
      if (origin !== config.webOrigin) { send(403, { error: 'Origin is not allowed.' }); return; }
      response.setHeader('Access-Control-Allow-Origin', origin);
      response.setHeader('Vary', 'Origin');
      response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      response.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (request.method === 'OPTIONS') { response.writeHead(204); response.end(); return; }
    const path = request.url?.split('?')[0];
    if (path === '/health' && request.method === 'GET') { send(200, { status: 'ok', provider: 'gemini', configured: !!config.apiKey?.trim() }); return; }
    if (path !== '/quiz') { send(404, { error: 'Not found.' }); return; }
    if (request.method !== 'POST') { response.setHeader('Allow', 'POST'); send(405, { error: 'Use POST for quiz generation.' }); return; }
    if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] || '')) { send(415, { error: 'Use application/json.' }); return; }
    const now = Date.now();
    for (const [key, entry] of requests) if (entry.until <= now) requests.delete(key);
    const ip = request.socket.remoteAddress || 'unknown';
    const limit = requests.get(ip) || { count: 0, until: now + 60000 };
    if (++limit.count > (config.requestsPerMinute ?? 10) || active >= 2 || requests.size > 1000) { response.setHeader('Retry-After', '60'); send(429, { error: 'Quiz generation is busy. Wait a minute.' }); return; }
    requests.set(ip, limit);
    const controller = new AbortController();
    const abort = () => { if (!response.writableEnded) controller.abort(); };
    response.once('close', abort);
    active++;
    try {
      const raw = await readJSON(request);
      let input;
      try { input = parseGenerationInput(raw); } catch (error) { throw new ApiError(400, error instanceof Error ? error.message : 'Invalid quiz settings.'); }
      if (controller.signal.aborted) return;
      const quiz = await generateFromAI(input, config, controller.signal);
      send(200, quiz);
    } catch (error) {
      if (error instanceof ApiError) send(error.status, { error: error.message });
      else send(500, { error: 'Could not generate a quiz. Please try again.' });
    } finally { active--; response.off('close', abort); }
  });
}
