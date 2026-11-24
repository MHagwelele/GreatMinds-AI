const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const vm = require('node:vm');
const { parseQuiz, readingPeriod, isCorrect, gradeQuestion, validateGeneratedQuiz } = require('../src/types/quiz.ts');
const question = { id: 'q1', type: 'multiple-choice', subject: 'Science', topic: 'Water', difficulty: 'medium', prompt: 'Why store rain?', choices: [{ id: 'a', text: 'Later use' }, { id: 'b', text: 'More rain' }], correctAnswers: ['a'], explanation: 'Storage allows later use.', scenarioId: 's1' };
const fixture = () => ({ id: 'quiz', title: 'Water', durationSeconds: 120, scenarios: [{ id: 's1', title: 'School water', description: 'The school stores rainwater.' }], questions: [question, { ...question, id: 'q2', prompt: 'How does storing water help?' }] });
test('consecutive questions reference the same original scenario', () => {
  const quiz = parseQuiz(fixture());
  assert.equal(quiz.questions[0].scenarioId, quiz.questions[1].scenarioId);
  assert.equal(quiz.scenarios.length, 1);
});
test('regular quiz needs no scenario', () => {
  const data = fixture(); delete data.scenarios; data.questions = [{ ...question, scenarioId: undefined }];
  assert.equal(parseQuiz(data).scenarios.length, 0);
});
test('invalid scenario references, duplicates, missing and excessive content reject', () => {
  for (const mutate of [d => d.scenarios = [], d => d.scenarios.push(d.scenarios[0]), d => d.scenarios[0].description = '', d => d.scenarios[0].description = 'a'.repeat(30001), d => d.questions[0] = { ...question, correctAnswers: ['unknown'] }]) {
    const data = fixture(); mutate(data); assert.throws(() => parseQuiz(data));
  }
});
test('unsafe optional image is omitted without losing scenario', () => {
  const data = fixture(); data.scenarios[0].imageReference = 'file:///private';
  assert.equal(parseQuiz(data).scenarios[0].imageReference, undefined);
});
test('reading period scales with text and stays bounded', () => {
  assert.equal(readingPeriod('Short scenario'), 15000);
  assert.equal(readingPeriod('word '.repeat(180)), 60000);
  assert.equal(readingPeriod('word '.repeat(10000)), 600000);
});
test('grading supports choices, multiple selection and accepted short answers', () => {
  assert.equal(isCorrect(question, ['a']), true);
  assert.equal(isCorrect(question, []), false);
  assert.equal(isCorrect({ ...question, type: 'multiple-select', correctAnswers: ['a', 'b'] }, ['b', 'a']), true);
  assert.equal(isCorrect({ ...question, type: 'multiple-select', correctAnswers: ['a', 'b'] }, ['a']), false);
  assert.equal(isCorrect({ ...question, type: 'short-answer', correctAnswers: ['Water'] }, [' water ']), true);
});

function service(endpoint, fetchImpl) {
  const serviceExports = {};
  const source = ts.transpileModule(readFileSync('src/services/quiz.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  vm.runInNewContext(source, { exports: serviceExports, require: () => ({ validateGeneratedQuiz }), process: { env: { EXPO_PUBLIC_QUIZ_API_URL: endpoint } }, fetch: fetchImpl });
  return serviceExports.generateQuiz;
}
test('generation sends curriculum and mode to the server and preserves shared scenarios', async () => {
  const generate = service('https://school.example/quiz', async (url, options) => {
    assert.equal(url, 'https://school.example/quiz');
    assert.equal(JSON.parse(options.body).curriculum, 'Zambia CBC');
    assert.equal(JSON.parse(options.body).scenarioBased, true);
    return { ok: true, text: async () => JSON.stringify(fixture()) };
  });
  const quiz = await generate({ subject: 'Science', topic: 'Water', difficulty: 'medium', questionType: 'mixed', questionCount: 2, grade: '7', scenarioBased: true }, new AbortController().signal);
  assert.equal(quiz.scenarios.length, 1);
  assert.equal(quiz.questions.length, 2);
});
test('generation handles absent configuration, HTTP errors, malformed and excessive responses', async () => {
  const input = { subject: 'Science', topic: 'Water', difficulty: 'medium', questionType: 'mixed', questionCount: 2, grade: '7', scenarioBased: true };
  for (const [endpoint, response] of [[undefined, {}], ['http://school.example/quiz', {}], ['https://school.example/quiz', { ok: false }], ['https://school.example/quiz', { ok: true, text: async () => 'not json' }], ['https://school.example/quiz', { ok: true, text: async () => 'x'.repeat(500001) }]]) {
    await assert.rejects(() => service(endpoint, async () => response)(input, new AbortController().signal));
  }
});
test('regular generation rejects an unexpected scenario response', async () => {
  const generate = service('https://school.example/quiz', async () => ({ ok: true, text: async () => JSON.stringify(fixture()) }));
  await assert.rejects(() => generate({ subject: 'Science', topic: 'Water', difficulty: 'medium', questionType: 'mixed', questionCount: 2, grade: '7', scenarioBased: false }, new AbortController().signal));
});

test('offline client gets an actionable connection error', async () => {
  const generate = service('https://school.example/quiz', async () => { throw new TypeError('Network request failed'); });
  await assert.rejects(() => generate({ subject: 'Science', topic: 'Water', difficulty: 'medium', questionType: 'mixed', questionCount: 2, grade: '7', scenarioBased: true }, new AbortController().signal), /internet connection/);
});
test('provider service status codes become clear client messages', async () => {
  for (const [status, message] of [[400, /settings/], [422, /valid quiz/], [429, /busy/], [503, /temporarily unavailable/], [504, /too long/]]) {
    const generate = service('https://school.example/quiz', async () => ({ ok: false, status }));
    await assert.rejects(() => generate({}, new AbortController().signal), message);
  }
});

test('short answers normalize Unicode and verify integer polynomial equivalence', () => {
  const algebra = { ...question, type: 'short-answer', choices: [],
    prompt: 'Simplify (5x - 2y) + (3x + 4y).', correctAnswers: ['8x + 2y'] };
  for (const answer of ['8x+2y', ' ８ｘ + ２ｙ ', '2*y+8*x', '(4x+y)*2']) {
    assert.equal(gradeQuestion(algebra, [answer]).status, 'correct', answer);
  }
  assert.equal(gradeQuestion(algebra, ['8x+3y']).status, 'incorrect');
  assert.equal(gradeQuestion(algebra, ['8X+2y']).status, 'incorrect');
  assert.equal(gradeQuestion(algebra, ['(16x+4y)/2']).status, 'needs-review');
  assert.equal(gradeQuestion(algebra, ['globalThis.alert()']).status, 'needs-review');
  const square = { ...algebra, answerMode: 'polynomial', prompt: 'Give an equivalent expression.', correctAnswers: ['x²+2x+1'] };
  assert.equal(gradeQuestion(square, ['(x+1)^2']).status, 'correct');
});

test('form, rounding, notation and units use controlled accepted forms', () => {
  const samples = [
    ['Factor the expression.', '2(x+1)', '2x+2'],
    ['Expand the expression.', '2x+2', '2(x+1)'],
    ['Round to two decimal places.', '2.50', '2.5'],
    ['Give the distance in metres, with units.', '100 m', '0.1 km'],
    ['Give the result in exponent notation.', 'x^2', 'x*x'],
  ];
  for (const [prompt, canonical, other] of samples) {
    const math = { ...question, prompt, type: 'short-answer', choices: [], answerMode: 'exact-math', correctAnswers: [canonical] };
    assert.equal(gradeQuestion(math, [canonical]).status, 'correct');
    assert.equal(gradeQuestion(math, [other]).status, 'incorrect');
    assert.equal(gradeQuestion({ ...math, answerMode: 'polynomial' }, [other]).status, 'incorrect');
  }
});

test('text aliases deduplicate across parsing while preserving canonical display and valid synonyms', () => {
  const data = fixture();
  data.questions = [{ ...question, type: 'fill-in-the-blank', prompt: 'The ____ provides a service.',
    choices: [], correctAnswers: ['Server', 'server', '  Ｓｅｒｖｅｒ  ', 'host computer', 'host   computer'] }];
  const parsed = parseQuiz(data).questions[0];
  assert.deepEqual(parsed.correctAnswers, ['Server', 'host computer']);
  assert.deepEqual(parseQuiz({ ...data, questions: [parsed] }).questions[0], parsed);
  for (const answer of ['Server', 'server', ' HOST  COMPUTER ']) {
    const grade = gradeQuestion(parsed, [answer]);
    assert.equal(grade.status, 'correct');
    assert.equal(grade.expectedAnswer, 'Server');
    assert.equal(grade.expectedLabel, 'Correct answer');
  }
});

test('multi-select grades an exact set and distinguishes missed, selected and incorrect options', () => {
  const data = fixture();
  data.questions = [{ ...question, type: 'multiple-select', correctAnswers: ['switch', 'cable'], choices: [
    { id: 'switch', text: 'Network switch' },
    { id: 'cable', text: 'Ethernet cable' },
    { id: 'keyboard', text: 'Keyboard' },
  ] }];
  const parsed = parseQuiz(data).questions[0];
  const complete = gradeQuestion(parsed, ['cable', 'switch']);
  assert.equal(complete.status, 'correct');
  assert.equal(complete.expectedAnswer, 'Network switch, Ethernet cable');
  assert.equal(complete.expectedLabel, 'Correct answers');
  assert.equal(complete.choices.switch, 'correct-selected');
  assert.equal(complete.choices.cable, 'correct-selected');
  assert.equal(complete.choices.keyboard, 'neutral');
  const extra = gradeQuestion(parsed, ['switch', 'cable', 'keyboard']);
  assert.equal(extra.status, 'incorrect');
  assert.equal(extra.choices.keyboard, 'incorrect-selected');
  const missing = gradeQuestion(parsed, ['switch']);
  assert.equal(missing.status, 'incorrect');
  assert.equal(missing.choices.switch, 'correct-selected');
  assert.equal(missing.choices.cable, 'correct-unselected');
});

test('numeric grading accepts equivalent values and protects precision and required form', () => {
  const q = { ...question, type: 'short-answer', prompt: 'What share is left?', answerMode: 'numeric', correctAnswers: ['0.5'] };
  for (const value of ['1/2', '50%', '.50', '5e-1', '-2/-4']) assert.equal(gradeQuestion(q, [value]).status, 'correct');
  for (const value of ['0.50000000000000001', '-50%']) assert.equal(gradeQuestion(q, [value]).status, 'incorrect');
  assert.equal(gradeQuestion(q, ['sqrt(0.25)']).status, 'needs-review');
  assert.equal(gradeQuestion({ ...q, prompt: 'Give a decimal.' }, ['1/2']).status, 'incorrect');
});
test('wrong single selection highlights exactly one correct option and one error', () => {
  const q = { ...question, choices: ['a','b','c'].map(id => ({ id, text: id })), correctAnswers: ['a'] };
  assert.deepEqual(gradeQuestion(q, ['b']).choices, { a: 'correct-unselected', b: 'incorrect-selected', c: 'neutral' });
});
test('equivalent numeric distractors reject, while different required forms can coexist', () => {
  const q = { ...question, type: 'multiple-choice', subject: 'Mathematics', prompt: 'Which value is smallest?',
    choices: [{ id: 'a', text: '1/2' }, { id: 'b', text: '50%' }], correctAnswers: ['a'] };
  assert.throws(() => parseQuiz({ ...fixture(), questions: [q] }), /duplicate/);
  assert.doesNotThrow(() => parseQuiz({ ...fixture(), questions: [{ ...q, prompt: 'Which is written as a fraction?' }] }));
});

test('absolute tolerance is explicit, inclusive and never inferred for exact questions', () => {
  const question = { type: 'fill-in-the-blank', prompt: 'Estimate ____. Use an absolute tolerance of 0.01.',
    answerMode: 'numeric', correctAnswers: ['1000.50'], choices: [] };
  assert.equal(gradeQuestion(question, ['1,000.49']).status, 'correct');
  assert.equal(gradeQuestion(question, ['1000.51']).status, 'correct');
  assert.equal(gradeQuestion(question, ['1000.5100001']).status, 'incorrect');
  assert.equal(gradeQuestion({ ...question, prompt: 'Enter ____.' }, ['1000.51']).status, 'incorrect');
});

test('older mathematics questions with numerical keys still accept equivalent values', () => {
  const q = { ...question, type: 'short-answer', choices: [], correctAnswers: ['1/2'],
    subject: 'Mathematics', prompt: 'How much remains?' };
  assert.equal(gradeQuestion(q, ['0.5']).status, 'correct');
  assert.equal(gradeQuestion({ ...q, prompt: 'Write a fraction.' }, ['0.5']).status, 'incorrect');
});

test('recognized abbreviations earn full blank credit while case-sensitive symbols go to the evaluator', () => {
  const { needsSemanticEvaluation } = require('../src/types/quiz.ts');
  const blank = { ...question, choices: [], type: 'fill-in-the-blank', prompt: 'The ____ executes program instructions.',
    correctAnswers: ['central processing unit', 'CPU'], rubric: { criteria: ['Identifies the processor.'], allowPartial: false, caseSensitive: false } };
  const grade = gradeQuestion(blank, [' cpu ']);
  assert.equal(grade.marksAwarded, 1);
  assert.equal(needsSemanticEvaluation(blank, grade), false);
  const symbol = { ...blank, prompt: 'Use the chemical symbol for cobalt: ____.', correctAnswers: ['Co'],
    rubric: { ...blank.rubric, caseSensitive: true } };
  assert.equal(needsSemanticEvaluation(symbol, gradeQuestion(symbol, ['CO'])), true);
});

test('grading contract rejects out-of-range marks, conflicting flags and partial credit outside the rubric', () => {
  const { parseEvaluation } = require('../src/types/evaluation.ts');
  const rubric = { criteria: ['First concept', 'Second concept'], allowPartial: true, caseSensitive: false };
  const grade = { isCorrect: false, isPartiallyCorrect: true, marksAwarded: 1, maximumMarks: 2, feedback: 'One point.',
    explanation: 'The second concept is missing.', acceptedAnswer: 'Both points', requiresReview: false, confidence: 0.95 };
  assert.deepEqual(parseEvaluation(grade, rubric), grade);
  for (const change of [{ marksAwarded: -1 }, { marksAwarded: 3 }, { marksAwarded: 0.5 }, { isCorrect: true },
    { isPartiallyCorrect: false }, { maximumMarks: 10 }, { confidence: 0.1 }, { confidence: NaN }, { requiresReview: true },
    { feedback: '' }, { explanation: [] }, { acceptedAnswer: null }]) {
    assert.throws(() => parseEvaluation({ ...grade, ...change }, rubric));
  }
  assert.throws(() => parseEvaluation(grade, { ...rubric, allowPartial: false }));
});
