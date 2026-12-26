const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const vm = require('node:vm');
function load(path, context = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, { exports, ...context });
  return exports;
}
const { validateGeneratedQuiz } = require('../src/types/quiz.ts');
const settings = { subject: 'Biology', topic: 'Water conservation', grade: '7', difficulty: 'hard', questionType: 'multiple-choice', questionCount: 5, scenarioBased: true };
const fixture = { id: 'quiz', title: 'Water', durationSeconds: 300, scenarios: [{ id: 'water', title: 'Water project', description: 'The school stores rainwater.' }], questions: [{ id: 'q1', type: 'multiple-choice', scenarioId: 'water', prompt: 'Why store water?', choices: [{ id: 'a', text: 'Later use' }, { id: 'b', text: 'More rain' }], correctAnswers: ['a'], explanation: 'Storage enables later use.' }] };
fixture.questions = Array.from({ length: 5 }, (_, i) => ({ ...fixture.questions[0], id: `q${i}`, prompt: `Water storage question ${i}?`, subject: settings.subject, topic: settings.topic, difficulty: settings.difficulty }));
function quizService(fetch) {
  return load('src/services/quiz.ts', { require: () => ({ validateGeneratedQuiz }), process: { env: { EXPO_PUBLIC_QUIZ_API_URL: 'https://school.example/quiz' } }, fetch });
}
test('default flow forwards all quiz settings without notes or grounding', async () => {
  const service = quizService(async (_, options) => {
    const body = JSON.parse(options.body);
    assert.deepEqual(body, { ...settings, curriculum: 'Zambia CBC' });
    assert.equal('notes' in body, false);
    assert.equal('grounding' in body, false);
    return { ok: true, text: async () => JSON.stringify(fixture) };
  });
  assert.equal((await service.generateQuiz(settings, new AbortController().signal)).questions.length, 5);
});
test('optional notes preserve subject, topic, settings and request notes-first grounding', async () => {
  const service = quizService(async (_, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.subject, settings.subject); assert.equal(body.topic, settings.topic);
    assert.equal(body.questionCount, 5); assert.equal(body.difficulty, 'hard');
    assert.equal(body.notes, 'Use a covered tank.'); assert.equal(body.grounding, 'notes-first');
    return { ok: true, text: async () => JSON.stringify(fixture) };
  });
  await service.generateQuiz({ ...settings, notes: '  Use a covered tank.  ' }, new AbortController().signal);
});
test('removed or blank notes produce the ordinary generation payload', () => {
  const { buildQuizRequest } = quizService();
  assert.equal(JSON.stringify(buildQuizRequest({ ...settings, notes: '   ' })), JSON.stringify(buildQuizRequest(settings)));
});
function notesService(fetch, endpoint = 'https://school.example/notes') {
  return load('src/services/notes.ts', { process: { env: { EXPO_PUBLIC_NOTES_API_URL: endpoint } }, FormData, Blob, fetch });
}
test('note extraction uploads actual file content and returns reviewable text', async () => {
  const file = new File(['Covered tanks reduce contamination.'], 'notes.txt', { type: 'text/plain' });
  const { extractNotes } = notesService(async (_, options) => {
    assert.equal(await options.body.get('file').text(), 'Covered tanks reduce contamination.');
    return { ok: true, text: async () => JSON.stringify({ text: '  Covered tanks reduce contamination. ' }) };
  });
  const note = await extractNotes({ uri: 'blob:preview', name: 'notes.txt', mimeType: 'text/plain', size: file.size, file }, new AbortController().signal);
  assert.equal(note.text, 'Covered tanks reduce contamination.'); assert.equal(note.name, 'notes.txt');
});
test('unreadable, missing and excessive extracted text fail clearly', () => {
  const { parseExtractedNotes } = notesService();
  for (const value of [null, {}, { text: '' }, { text: '  ' }, { text: 42 }, { text: 'x'.repeat(30001) }]) assert.throws(() => parseExtractedNotes(value));
});
test('oversize files and absent processor fail without affecting normal quiz payload', async () => {
  const file = { uri: 'file:///notes.pdf', name: 'notes.pdf', mimeType: 'application/pdf', size: 11 * 1024 * 1024 };
  await assert.rejects(() => notesService().extractNotes(file, new AbortController().signal), /10 MB/);
  await assert.rejects(() => notesService(undefined, '').extractNotes({ ...file, size: 100 }, new AbortController().signal), /without notes/);
  assert.equal('notes' in quizService().buildQuizRequest(settings), false);
});

test('every configured subject and an additional subject use the same no-notes client contract', async () => {
  const { subjects } = load('src/data/learning.ts');
  for (const subject of ['ICT', ...subjects.filter(subject => subject !== 'ICT'), 'Geography']) {
    const input = { ...settings, subject, topic: 'A custom learner topic', scenarioBased: false };
    const generated = { ...fixture, scenarios: [], questions: fixture.questions.map(q => ({ ...q, subject, topic: input.topic, scenarioId: undefined })) };
    const service = quizService(async (_, options) => {
      assert.deepEqual(JSON.parse(options.body), { ...input, curriculum: 'Zambia CBC' });
      return { ok: true, text: async () => JSON.stringify(generated) };
    });
    const quiz = await service.generateQuiz(input, new AbortController().signal);
    assert.ok(quiz.questions.every(q => q.subject === subject && q.topic === input.topic));
  }
});

test('private forwarded ports and HTML login pages produce actionable errors', async () => {
  for (const response of [
    { ok: true, redirected: true },
    { ok: true, headers: { get: () => 'text/html; charset=utf-8' } },
  ]) {
    await assert.rejects(() => quizService(async () => response).generateQuiz(settings, new AbortController().signal), /sign-in page/);
  }
});

test('endpoint access and routing failures explain what needs correcting', async () => {
  for (const [status, message] of [[401, /sign-in/], [403, /denied/], [404, /endpoint was not found/], [502, /port is forwarded/]]) {
    await assert.rejects(() => quizService(async () => ({ ok: false, status })).generateQuiz(settings, new AbortController().signal), message);
  }
});

test('display normalization preserves real line breaks and legitimate apostrophes', () => {
  const { formatDisplayText } = load('src/components/display-text.ts');
  assert.equal(formatDisplayText('Next ’n', true), 'Next');
  assert.equal(formatDisplayText("Next 'n", true), 'Next');
  assert.equal(formatDisplayText('First\nSecond'), 'First\nSecond');
  assert.equal(formatDisplayText('First\\nSecond'), 'First\nSecond');
  assert.equal(formatDisplayText('Learner’s notes'), 'Learner’s notes');
});

test('profile selects primary learning areas and distinct ordinary secondary pathways', () => {
  const { gradesForLevel, subjectsForProfile, practiceTargets, subjects } = load('src/data/learning.ts');
  assert.equal(gradesForLevel('Primary School').join(','), 'Grade 1,Grade 2,Grade 3,Grade 4,Grade 5,Grade 6');
  const catalogue = [{ stage: 'ordinary', label: 'Published year' }, { stage: 'advanced', label: 'Verified advanced year' }];
  assert.deepEqual(Array.from(gradesForLevel('Ordinary Secondary', catalogue)), ['Published year']);
  assert.deepEqual(Array.from(gradesForLevel('Advanced Secondary', catalogue)), ['Verified advanced year']);
  assert.equal(gradesForLevel('Advanced Secondary').length, 0);
  assert.ok(subjectsForProfile({ level: 'Primary School', grade: 'Grade 2' }).includes('Mathematics and Science'));
  const options = pathway => subjectsForProfile({ level: 'Ordinary Secondary', grade: 'Form 1', pathway });
  assert.ok(options('Natural Sciences').includes('Biology'));
  assert.ok(options('Agricultural Science').includes('Agricultural Science'));
  assert.ok(!options('Agricultural Science').includes('Biology'));
  for (const grade of ['Form 1', 'Form 2']) {
    for (const subject of subjects) assert.ok(practiceTargets.some(([g, s]) => g === grade && s === subject));
  }
  const [, subject, topic, competency] = practiceTargets[0];
  const context = { ...settings, subject, topic, competency, grade: 'Form 1', level: 'Ordinary Secondary', pathway: 'Natural Sciences' };
  const { parseGenerationInput } = require('../src/types/quiz.ts');
  const body = parseGenerationInput(quizService().buildQuizRequest(context));
  assert.deepEqual(body, { ...context, curriculum: 'Zambia CBC' });
});
test('notes reject missing and unsupported files before upload', async () => {
  const service = notesService(() => assert.fail('unexpected upload'));
  const file = { uri: 'file:///notes.txt', name: 'notes.txt', mimeType: 'text/plain', size: 10 };
  for (const invalid of [{ uri: '' }, { size: 0 }, { mimeType: 'application/javascript' }]) {
    await assert.rejects(service.extractNotes({ ...file, ...invalid }, new AbortController().signal), /without notes/);
  }
});

test('private Codespace challenges offer the quiz on its authenticated browser origin', async () => {
  const endpoint = 'https://my-space-3001.app.github.dev/quiz';
  for (const response of [{ ok: false, status: 401 }, { ok: true, redirected: true }]) {
    const service = load('src/services/quiz.ts', { require: () => ({ validateGeneratedQuiz }),
      process: { env: { EXPO_PUBLIC_QUIZ_API_URL: endpoint } }, fetch: async () => response });
    await assert.rejects(service.generateQuiz(settings, new AbortController().signal),
      error => error instanceof service.PrivateQuizSignIn && error.browserUrl === endpoint);
  }
});

test('signed-in web preview posts to its own /quiz using the normal validation path', async () => {
  const service = load('src/services/quiz.ts', { require: () => ({ validateGeneratedQuiz }),
    window: { location: { origin: 'https://my-space-3001.app.github.dev' } },
    process: { env: { EXPO_PUBLIC_QUIZ_API_URL: '/quiz' } }, fetch: async (url, init) => {
      assert.equal(url, '/quiz');
      assert.equal(init.method, 'POST');
      return { ok: true, text: async () => JSON.stringify(fixture) };
    } });
  assert.equal((await service.generateQuiz(settings, new AbortController().signal)).questions.length, 5);
});

test('USB development accepts only the local quiz port and release builds still require HTTPS', async () => {
  const loopback = 'http://127.0.0.1:3001/quiz';
  const service = (endpoint, dev) => load('src/services/quiz.ts', { require: () => ({ validateGeneratedQuiz }),
    __DEV__: dev, process: { env: { EXPO_PUBLIC_QUIZ_API_URL: endpoint } },
    fetch: async () => ({ ok: true, text: async () => JSON.stringify(fixture) }) });
  const generate = (endpoint, dev) => service(endpoint, dev).generateQuiz(settings, new AbortController().signal);
  assert.equal((await generate(loopback, true)).questions.length, 5);
  await assert.rejects(generate(loopback, false), /HTTPS/);
  await assert.rejects(generate('http://192.168.1.1:3001/quiz', true), /HTTPS/);
});

test('Android displays the distinct server diagnosis for generation failures', async () => {
  for (const [status, code, message] of [[503, 'provider_unconfigured', 'Set the server Gemini API key.'], [503, 'provider_overloaded', 'Gemini is experiencing high demand.'],
    [503, 'provider_network', 'Check the server internet connection.'], [503, 'provider_access', 'Check the server credentials.'],
    [502, 'provider_request', 'Gemini rejected the quiz request format.']]) {
    const service = quizService(async () => ({ ok: false, status, headers: { get: () => 'application/json' }, json: async () => ({ code, error: message }) }));
    await assert.rejects(service.generateQuiz(settings, new AbortController().signal), e => e.message === message);
  }
});
