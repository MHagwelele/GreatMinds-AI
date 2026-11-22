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
