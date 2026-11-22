import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { parseGenerationInput, validateGeneratedQuiz, isCorrect, type QuizGenerationInput, type Question } from '../src/types/quiz.ts';
import { ApiError, generateFromAI, providerRequest, DEFAULT_GEMINI_MODEL } from './provider.mts';
import { createQuizServer } from './http.mts';

// Synthetic responses for offline integration tests only. Production never imports this file.
function fixture(input: QuizGenerationInput) {
  return {
    id: 'test-quiz', title: `${input.subject}: ${input.topic}`, durationSeconds: 300,
    scenarios: input.scenarioBased ? [{ id: 's1', title: 'A local project', description: 'Learners solve a problem at school.', imageReference: null }] : [],
    questions: Array.from({ length: input.questionCount }, (_, i) => {
      const types: Question['type'][] = ['multiple-choice', 'true-false', 'fill-in-the-blank', 'multiple-select', 'short-answer'];
      const type = input.questionType === 'mixed' ? types[i % types.length] : input.questionType;
      return {
        id: `q${i}`, subject: input.subject, topic: input.topic, difficulty: input.difficulty,
        prompt: type === 'fill-in-the-blank' ? `Complete fact ${i}: ____.` : `Question about ${input.topic}, number ${i}?`, type,
        choices: type === 'short-answer' || type === 'fill-in-the-blank' ? [] : type === 'true-false' ? [{ id: 'true', text: 'True' }, { id: 'false', text: 'False' }] : [{ id: 'a', text: 'Option A' }, { id: 'b', text: 'Option B' }],
        correctAnswers: type === 'short-answer' || type === 'fill-in-the-blank' ? ['water'] : type === 'true-false' ? ['true'] : ['a'],
        explanation: 'An educational explanation supporting the answer.', scenarioId: input.scenarioBased ? 's1' : null,
      };
    }),
  };
}
function envelope(value: unknown) { return { candidates: [{ finishReason: 'STOP', content: { role: 'model', parts: [{ text: JSON.stringify(value) }] } }] }; }
function provider(value: unknown, status = 200): typeof fetch { return async () => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } }); }
const defaultInput = () => parseGenerationInput({ subject: 'Biology', topic: 'Water' });

test('subject and topic only get usable defaults', async () => {
  const input = defaultInput();
  assert.equal(input.difficulty, 'medium'); assert.equal(input.questionCount, 10); assert.equal(input.scenarioBased, false);
  const quiz = await generateFromAI(input, { apiKey: 'test-only', fetchImpl: provider(envelope(fixture(input))) });
  assert.equal(quiz.questions.length, 10); assert.equal(quiz.scenarios.length, 0);
});

test('different subjects/topics, all difficulties, counts and supported formats', async () => {
  for (const [subject, topic] of [['ICT', 'Internet safety'], ['Mathematics', 'Fractions'], ['English', 'Verbs'], ['Physics', 'Forces'], ['Chemistry', 'Atoms'], ['Biology', 'Water'], ['Civic Education', 'Citizenship']]) {
    for (const difficulty of ['easy', 'medium', 'hard']) {
      for (const questionCount of [1, 5, 10, 20]) {
        const input = parseGenerationInput({ subject, topic, difficulty, questionCount });
        const quiz = await generateFromAI(input, { apiKey: 'test-only', fetchImpl: provider(envelope(fixture(input))) });
        assert.equal(quiz.questions.length, questionCount);
        assert.ok(quiz.questions.every(q => q.subject === subject && q.topic === topic && q.difficulty === difficulty));
      }
    }
  }
  for (const questionType of ['multiple-choice', 'true-false', 'fill-in-the-blank', 'multiple-select', 'short-answer']) {
    const input = parseGenerationInput({ subject: 'Science', topic: 'Water', questionType, questionCount: 3 });
    const quiz = await generateFromAI(input, { apiKey: 'test-only', fetchImpl: provider(envelope(fixture(input))) });
    assert.ok(quiz.questions.every(q => q.type === questionType));
    assert.ok(isCorrect(quiz.questions[0], quiz.questions[0].correctAnswers));
  }
});

test('Gemini JSON schema, notes grounding and shared CBC scenario survive the provider boundary', async () => {
  const input = parseGenerationInput({ subject: 'Science', topic: 'Water', notes: 'Use covered storage tanks.', scenarioBased: true, questionCount: 5 });
  const fetchImpl: typeof fetch = async (url, options) => {
    assert.match(String(url), /^https:\/\/generativelanguage\.googleapis\.com\/v1.*\/models\/gemini-3\.5-flash-lite:generateContent$/);
    const body = JSON.parse(String(options?.body));
    assert.equal(body.generationConfig.responseMimeType, 'application/json');
    assert.equal(body.generationConfig.responseJsonSchema.properties.questions.minItems, 5);
    assert.equal(JSON.parse(body.contents[0].parts[0].text).notes, input.notes);
    assert.ok(body.systemInstruction.parts[0].text.includes('ground questions primarily'));
    return new Response(JSON.stringify(envelope(fixture(input))));
  };
  const quiz = await generateFromAI(input, { apiKey: 'test-only', fetchImpl });
  assert.equal(quiz.scenarios.length, 1); assert.ok(quiz.questions.every(q => q.scenarioId === 's1'));
  assert.ok(!JSON.stringify(providerRequest(defaultInput(), 'test-model')).includes('Use covered storage tanks.'));
});

test('invalid AI counts, metadata, answers, references, duplicates and blanks are rejected', async () => {
  const input = parseGenerationInput({ subject: 'Science', topic: 'Water', questionCount: 5 });
  const corruptions = [
    (q: ReturnType<typeof fixture>) => q.questions.pop(),
    (q: ReturnType<typeof fixture>) => { q.questions[0].subject = 'Other'; },
    (q: ReturnType<typeof fixture>) => { q.questions[0].difficulty = 'hard'; },
    (q: ReturnType<typeof fixture>) => { q.questions[0].correctAnswers = ['missing']; },
    (q: ReturnType<typeof fixture>) => { q.questions[0].scenarioId = 'missing'; },
    (q: ReturnType<typeof fixture>) => { q.questions[1].prompt = q.questions[0].prompt; },
    (q: ReturnType<typeof fixture>) => { q.questions[2].prompt = 'No blank here'; },
    (q: ReturnType<typeof fixture>) => { q.questions[0].explanation = ''; },
  ];
  for (const corrupt of corruptions) {
    const data = fixture(input); corrupt(data);
    await assert.rejects(() => generateFromAI(input, { apiKey: 'test-only', fetchImpl: provider(envelope(data)) }), (error: unknown) => error instanceof ApiError && error.status === 422);
  }
  const wrongType = parseGenerationInput({ subject: 'Science', topic: 'Water', questionType: 'true-false', questionCount: 5 });
  assert.throws(() => validateGeneratedQuiz(fixture(input), wrongType), /question type/);
});

test('blocked, incomplete, non-text and malformed Gemini output fail safely', async () => {
  for (const value of [null, {}, { candidates: [] }, { promptFeedback: { blockReason: 'SAFETY' } }, { candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: '{}' }] } }] }, { candidates: [{ finishReason: 'SAFETY' }] }, { candidates: [{ finishReason: 'STOP', content: { parts: [{ functionCall: { name: 'unexpected' } }] } }] }, { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{bad json' }] } }] }]) {
    await assert.rejects(() => generateFromAI(defaultInput(), { apiKey: 'test-only', fetchImpl: provider(value) }), (e: unknown) => e instanceof ApiError && e.status === 422);
  }
});

test('missing key makes no provider call; offline and rate-limit errors do not leak secrets', async () => {
  await assert.rejects(() => generateFromAI(defaultInput(), { fetchImpl: async () => { assert.fail('Must not call provider'); } }), (e: unknown) => e instanceof ApiError && e.status === 503);
  const offline: typeof fetch = async () => { throw new TypeError('offline internal details'); };
  await assert.rejects(() => generateFromAI(defaultInput(), { apiKey: 'test-only', fetchImpl: offline }), /server internet/);
  await assert.rejects(() => generateFromAI(defaultInput(), { apiKey: 'test-only', fetchImpl: provider({ secret: 'DO-NOT-LEAK' }, 401) }), (e: unknown) => e instanceof ApiError && e.status === 503 && !e.message.includes('DO-NOT-LEAK'));
  await assert.rejects(() => generateFromAI(defaultInput(), { apiKey: 'test-only', fetchImpl: provider({}, 429) }), (e: unknown) => e instanceof ApiError && e.status === 429);
});

test('cancellation aborts provider work', async () => {
  const controller = new AbortController();
  let markStarted!: () => void;
  const started = new Promise<void>(resolve => { markStarted = resolve; });
  const fetchImpl: typeof fetch = async (_, options) => new Promise((_, reject) => {
    const abort = () => reject(new DOMException('aborted', 'AbortError'));
    if (options?.signal?.aborted) abort();
    else options?.signal?.addEventListener('abort', abort, { once: true });
    markStarted();
  });
  const pending = generateFromAI(defaultInput(), { apiKey: 'test-only', fetchImpl }, controller.signal);
  await started;
  controller.abort();
  await assert.rejects(() => pending, (e: unknown) => e instanceof ApiError && e.status === 504);
});

test('HTTP boundary returns player-compatible questions and validates requests before paid calls', async () => {
  let paidCalls = 0;
  const fetchImpl: typeof fetch = async (_, options) => {
    paidCalls++;
    const input = JSON.parse(JSON.parse(String(options?.body)).contents[0].parts[0].text) as QuizGenerationInput;
    return new Response(JSON.stringify(envelope(fixture(input))));
  };
  const server = createQuizServer({ apiKey: 'test-only', fetchImpl, webOrigin: 'https://web.example' });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const health = await fetch(`${url}/health`); assert.equal(health.status, 200); assert.deepEqual(await health.json(), { status: 'ok', provider: 'gemini', configured: true });
    const response = await fetch(`${url}/quiz`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subject: 'Mathematics', topic: 'Fractions', questionCount: 5 }) });
    assert.equal(response.status, 200);
    const quiz = validateGeneratedQuiz(await response.json(), parseGenerationInput({ subject: 'Mathematics', topic: 'Fractions', questionCount: 5 }));
    assert.equal(quiz.questions.length, 5); assert.equal(paidCalls, 1);
    assert.ok(quiz.questions.every(q => q.explanation && q.id && isCorrect(q, q.correctAnswers)));
    for (const body of [{}, { subject: 'Science', topic: 'Water', questionCount: 0 }, { subject: 'Science', topic: 'Water', questionCount: 51 }, { subject: 'Science', topic: 'Water', difficulty: 'extreme' }, { subject: 'Science', topic: 'Water', notes: 'x'.repeat(30001) }]) {
      assert.equal((await fetch(`${url}/quiz`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).status, 400);
    }
    assert.equal(paidCalls, 1);
    assert.equal((await fetch(`${url}/quiz`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{broken' })).status, 400);
    assert.equal((await fetch(`${url}/quiz`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://other.example' }, body: '{}' })).status, 403);
    assert.equal((await fetch(`${url}/quiz`)).status, 405);
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); }
});

test('HTTP readiness reports missing configuration and paid endpoint is rate limited', async () => {
  const server = createQuizServer({ requestsPerMinute: 1 });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    assert.equal((await (await fetch(`${url}/health`)).json()).configured, false);
    const options = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subject: 'Science', topic: 'Water' }) };
    assert.equal((await fetch(`${url}/quiz`, options)).status, 503);
    assert.equal((await fetch(`${url}/quiz`, options)).status, 429);
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); }
});


test('model override is forwarded through the real SDK without retries or continuation', async () => {
  assert.equal(DEFAULT_GEMINI_MODEL, 'gemini-3.5-flash-lite');
  const input = defaultInput();
  const request = providerRequest(input, 'gemini-test-override');
  assert.equal(request.model, 'gemini-test-override'); assert.equal(request.config?.automaticContinuation, false);
  assert.equal(request.config?.candidateCount, 1);
  let calls = 0;
  const fetchImpl: typeof fetch = async url => {
    calls++; assert.ok(String(url).includes('/models/gemini-test-override:generateContent'));
    return new Response(JSON.stringify({ error: { code: 429, message: 'DO-NOT-LEAK', status: 'RESOURCE_EXHAUSTED' } }), { status: 429 });
  };
  await assert.rejects(() => generateFromAI(input, { apiKey: 'test-only', model: 'gemini-test-override', fetchImpl }), (e: unknown) => e instanceof ApiError && e.status === 429);
  assert.equal(calls, 1);
  const continuation = { candidates: [{ finishReason: 'CONTINUATION', content: { parts: [{ text: '{}' }] } }], continuationToken: 'test-token' };
  calls = 0;
  await assert.rejects(() => generateFromAI(input, { apiKey: 'test-only', fetchImpl: async () => { calls++; return new Response(JSON.stringify(continuation)); } }), (e: unknown) => e instanceof ApiError && e.status === 422);
  assert.equal(calls, 1);
});

test('Gemini request deadline maps to safe 504 and preserves transport cancellation', async () => {
  let transportAborted = false;
  let calls = 0;
  const fetchImpl: typeof fetch = async (_, options) => {
    calls++;
    return new Promise((_, reject) => {
      const abort = () => { transportAborted = true; reject(new DOMException('Internal timeout details', 'AbortError')); };
      if (options?.signal?.aborted) abort();
      else options?.signal?.addEventListener('abort', abort, { once: true });
    });
  };
  // Keep the event loop alive while the native AbortSignal timeout (unref'ed by Node) expires.
  const keepAlive = setTimeout(() => {}, 1000);
  try {
    await assert.rejects(() => generateFromAI(defaultInput(), { apiKey: 'test-only', fetchImpl, timeoutMs: 30 }), (e: unknown) => e instanceof ApiError && e.status === 504);
    assert.equal(calls, 1); assert.equal(transportAborted, true);
  } finally { clearTimeout(keepAlive); }
});

test('thinking text is excluded and oversized answer text is rejected', async () => {
  const input = defaultInput();
  const data = envelope(fixture(input));
  data.candidates[0].content.parts.unshift({ text: 'Not answer JSON', thought: true } as { text: string });
  const quiz = await generateFromAI(input, { apiKey: 'test-only', fetchImpl: provider(data) });
  assert.equal(quiz.questions.length, input.questionCount);
  data.candidates[0].content.parts = [{ text: 'x'.repeat(1000001) }];
  await assert.rejects(() => generateFromAI(input, { apiKey: 'test-only', fetchImpl: provider(data) }), (e: unknown) => e instanceof ApiError && e.status === 422);
});

test('automatic CBC accepts academically appropriate standalone questions without forcing a scenario', async () => {
  const input = parseGenerationInput({ subject: 'Mathematics', topic: 'Number facts', grade: 'Grade 4', scenarioBased: true, questionCount: 5 });
  const data = fixture(input);
  data.scenarios = [];
  data.questions.forEach(q => { q.scenarioId = null; });
  const quiz = await generateFromAI(input, { apiKey: 'test-only', fetchImpl: provider(envelope(data)) });
  assert.equal(quiz.scenarios.length, 0);
  assert.ok(quiz.questions.every(q => !q.scenarioId));
});

test('multiple scenario groups and standalone questions preserve original Gemini wording and settings', async () => {
  for (const [subject, topic] of [['English', 'Comprehension'], ['ICT', 'Internet safety'], ['Mathematics', 'Fractions']]) {
    const input = parseGenerationInput({ subject, topic, grade: 'Grade 7', difficulty: 'hard', scenarioBased: true, questionCount: 5 });
    const data = fixture(input);
    data.scenarios = [{ id: 's1', title: `${subject}: first context`, description: `Original ${topic} context, including its exact wording.`, imageReference: null }, { id: 's2', title: `${subject}: second context`, description: `A distinct ${topic} situation.`, imageReference: null }];
    data.questions.forEach((q, index) => { q.scenarioId = index < 2 ? 's1' : index < 4 ? 's2' : null; });
    let requests = 0;
    const quiz = await generateFromAI(input, { apiKey: 'test-only', fetchImpl: async (_, options) => {
      requests++;
      const body = JSON.parse(String(options?.body));
      const sent = JSON.parse(body.contents[0].parts[0].text);
      assert.equal(sent.subject, subject); assert.equal(sent.topic, topic); assert.equal(sent.grade, 'Grade 7'); assert.equal(sent.difficulty, 'hard');
      return new Response(JSON.stringify(envelope(data)));
    } });
    assert.equal(requests, 1);
    assert.equal(quiz.scenarios.length, 2);
    assert.equal(quiz.scenarios[0].description, data.scenarios[0].description);
    assert.deepEqual(quiz.questions.map(q => q.scenarioId), ['s1', 's1', 's2', 's2', undefined]);
    data.scenarios.push({ id: 'unused', title: 'Unused', description: 'No question uses this.', imageReference: null });
    assert.throws(() => validateGeneratedQuiz(data, input), /unused scenario/);
  }
});

test('Gemini grading metadata and canonical answers survive provider parsing and JSON delivery', async () => {
  const input = parseGenerationInput({ subject: 'Mathematics', topic: 'Algebra', questionCount: 2, questionType: 'short-answer' });
  const raw = fixture(input);
  const quiz = {
    ...raw,
    questions: [
      { ...raw.questions[0], prompt: 'Simplify (5x - 2y) + (3x + 4y).', correctAnswers: ['8x + 2y'], answerMode: 'polynomial' },
      { ...raw.questions[1], prompt: 'Name the device mentioned in the problem.', correctAnswers: ['Server', 'server', 'host'], answerMode: 'text' },
    ],
  };
  const generated = await generateFromAI(input, { apiKey: 'test-only', fetchImpl: provider(envelope(quiz)) });
  const delivered = validateGeneratedQuiz(JSON.parse(JSON.stringify(generated)), input);
  assert.deepEqual(delivered.questions[1].correctAnswers, ['Server', 'host']);
  assert.equal(delivered.questions[0].answerMode, 'polynomial');
  assert.ok(isCorrect(delivered.questions[0], ['2*y+8*x']));
  assert.ok(isCorrect(delivered.questions[1], ['server']));
});

test('regenerates an ambiguous quiz once and respects the shared attempt limit', async () => {
  const input = defaultInput();
  const ambiguous = fixture(input);
  ambiguous.questions[0].choices[1].text = 'Ｏption   A';
  for (const recover of [true, false]) {
    let calls = 0;
    const fetchImpl: typeof fetch = async () => provider(envelope(++calls === 2 && recover ? fixture(input) : ambiguous))('unused');
    const pending = generateFromAI(input, { apiKey: 'test-only', fetchImpl });
    if (recover) assert.equal((await pending).questions.length, input.questionCount);
    else await assert.rejects(pending, /did not match/);
    assert.equal(calls, 2);
  }
  const reversed = fixture(input);
  reversed.questions[1].choices.reverse().forEach((choice, index) => { choice.text = index ? 'False' : 'True'; });
  assert.throws(() => validateGeneratedQuiz(reversed, input), /true\/false/);
});
