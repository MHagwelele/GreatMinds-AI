import { createServer, type IncomingMessage, type RequestListener } from 'node:http';
import { parseGenerationInput } from '../src/types/quiz.ts';
import { evaluationSessions } from './evaluation.mts';
import { ApiError, DEFAULT_GEMINI_MODEL, generateFromAI, type ProviderConfig } from './provider.mts';

import { issueQuiz, attemptAction } from './learning-attempts.mts';
import { generationContext } from './curriculum-context.mts';
import { currentLevels, FoundationError, ownProfile, verifiedOwner, type FoundationConfig } from './foundation.mts';

type ServerConfig = ProviderConfig & { practiceOnly?: boolean; foundation?: FoundationConfig; webOrigin?: string; requestsPerMinute?: number; web?: RequestListener; previewOrigin?: string };
function readJSON(request: IncomingMessage, limit: number): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    const cleanup = () => { clearTimeout(timeout); request.off('data', onData); request.off('end', onEnd); request.off('error', onError); request.off('aborted', onAborted); };
    const fail = (error: Error) => { cleanup(); request.resume(); reject(error); };
    const onData = (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) { fail(new ApiError(413, 'The quiz request is too large.')); return; }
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
  // Per-process budgets bound simultaneous work and provider calls.
  const requests = new Map<string, { count: number; until: number }>();
  const sessions = evaluationSessions(config);
  const pendingAnswers = new Map<string, Promise<unknown>>();
  let active = 0;
  let reading = 0;
  let generating = 0;
  return createServer(async (request, response) => {
    const path = request.url?.split('?')[0];
    const foundationRoute = path === '/curriculum/levels' || path === '/learner/profile';
    if (!foundationRoute && config.web && (request.method === 'GET' || request.method === 'HEAD') && path !== '/health'
        && path !== '/quiz/evaluate' && (path !== '/quiz' || request.headers.accept?.includes('text/html'))) {
      config.web(request, response);
      return;
    }
    response.setHeader('Content-Type', 'application/json');
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    const send = (status: number, value: unknown) => { if (!response.destroyed) { response.statusCode = status; response.end(JSON.stringify(value)); } };
    const origin = request.headers.origin;
    if (origin) {
      if (origin !== config.webOrigin && origin !== config.previewOrigin) { send(403, { error: 'Origin is not allowed.' }); return; }
      response.setHeader('Access-Control-Allow-Origin', origin);
      response.setHeader('Vary', 'Origin');
      response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }
    if (request.method === 'OPTIONS') { response.writeHead(204); response.end(); return; }
    if (path === '/health' && request.method === 'GET') { send(200, { status: 'ok', provider: 'gemini', model: config.model?.trim() || DEFAULT_GEMINI_MODEL, configured: !!config.apiKey?.trim() }); return; }
    if (foundationRoute) {
      if (request.method !== 'GET') { response.setHeader('Allow', 'GET'); send(405, { error: 'Use GET.' }); return; }
      try {
        const foundation = config.foundation ?? {};
        send(200, path === '/curriculum/levels' ? await currentLevels(foundation) : await ownProfile(foundation, request.headers.authorization));
      } catch (error) {
        send(error instanceof FoundationError ? error.status : 503, { error: error instanceof FoundationError ? error.message : 'Learner data is unavailable.' });
      }
      return;
    }
    const action = /^\/quiz\/(open|answer|retry|finish)$/.exec(path || '')?.[1];
    const grading = path === '/quiz/evaluate' || !!action;
    if (path !== '/quiz' && !grading) { send(404, { error: 'Not found.' }); return; }
    if (request.method !== 'POST') { response.setHeader('Allow', 'POST'); send(405, { error: 'Use POST for this quiz request.' }); return; }
    if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] || '')) { send(415, { error: 'Use application/json.' }); return; }
    const now = Date.now();
    for (const [key, entry] of requests) if (entry.until <= now) requests.delete(key);
    let principal = request.socket.remoteAddress || 'unknown';
    const run = <T,>(work: () => Promise<T>) => {
      const key = (grading ? 'evaluation:' : 'generation:') + principal;
      const limit = requests.get(key) || { count: 0, until: now + 60000 };
      if (++limit.count > (config.requestsPerMinute ?? (grading ? 60 : 10)) || active >= 2 || requests.size > 1000) {
        response.setHeader('Retry-After', '60');
        throw new ApiError(429, 'The quiz service is busy. Try again later.');
      }
      requests.set(key, limit);
      active++;
      return work().finally(() => { active--; });
    };
    const controller = new AbortController();
    const abort = () => { if (!response.writableEnded) controller.abort(); };
    response.once('close', abort);
    let reserved = false;
    try {
      if (reading >= 16) throw new ApiError(429, 'The quiz service is busy.');
      reading++; reserved = true;
      const raw = await readJSON(request, grading ? 16000 : 200000);
      const foundation = config.foundation ?? {};
      if (action && !config.practiceOnly) {
        const owner = await verifiedOwner(foundation, request.headers.authorization);
        principal = owner;
        const submit = () => run(() => attemptAction(foundation, config, owner, action, raw));
        if (action === 'answer') {
          const key = JSON.stringify([owner,raw]);
          const result = pendingAnswers.get(key) || submit().finally(() => pendingAnswers.delete(key));
          pendingAnswers.set(key,result);
          send(200,await result);
        } else send(200, await submit());
        return;
      }
      const profile = config.practiceOnly ? null : await ownProfile(foundation, request.headers.authorization);
      if (!config.practiceOnly && !profile?.onboarding_complete) throw new FoundationError(409, 'Complete your learning profile first.');
      if (profile) principal = profile.learner_id;
      if (grading) {
        if (!config.practiceOnly || action) throw new ApiError(404, 'Unknown grading endpoint.');
        send(200, await sessions.submit(raw, run));
        return;
      }
      let input;
      try { input = parseGenerationInput(raw); } catch (error) { throw new ApiError(400, error instanceof Error ? error.message : 'Invalid quiz settings.'); }
      if (controller.signal.aborted) return;
      const issued = await run(async () => {
        if (profile) {
          if (!foundation.serviceKey) throw new FoundationError(503, 'Learning history is not configured.');
          const context = await generationContext(foundation, profile, input, (raw as Record<string, unknown>).offeringId);
          const quiz = await generateFromAI(context.settings, config, controller.signal);
          return issueQuiz(foundation, profile.learner_id, quiz, context.settings, context.academic);
        }
        sessions.checkCapacity(generating);
        generating++;
        try { return sessions.register(await generateFromAI(input, config, controller.signal), input); }
        finally { generating--; }
      });
      send(200, issued);
    } catch (error) {
      if (error instanceof FoundationError) send(error.status, { error: error.message });
      else if (error instanceof ApiError) send(error.status, { error: error.message, code: error.code });
      else send(500, { error: 'Could not complete the quiz request. Please try again.' });
    } finally { if (reserved) reading--; response.off('close', abort); }
  });
}
