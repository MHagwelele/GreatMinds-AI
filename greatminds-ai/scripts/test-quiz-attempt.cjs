const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const vm = require('node:vm');
function load(path, dependencies = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, { exports, require: name => dependencies[name] });
  return exports;
}
const model = require('../src/types/quiz.ts');
const { createAttempt, reduceAttempt, currentScenario, remainingSeconds, attemptResults, attemptGrades } = load('src/logic/quiz-attempt.ts', { '../types/quiz': model });
const choice = { type: 'multiple-choice', choices: [{ id: 'a', text: 'Correct' }, { id: 'b', text: 'Incorrect' }], correctAnswers: ['a'], explanation: 'Why A is correct.' };
function fixture() {
  return model.parseQuiz({ id: 'attempt-test', title: 'A mixed quiz', durationSeconds: 60,
    scenarios: [{ id: 's1', title: 'First scenario', description: 'Original first wording.' }, { id: 's2', title: 'Second scenario', description: 'A different context.' }],
    questions: [
      { ...choice, id: 'q1', prompt: 'First?', scenarioId: 's1' },
      { ...choice, id: 'q2', prompt: 'Second?', scenarioId: 's1' },
      { ...choice, id: 'q3', prompt: 'Third?', scenarioId: 's2' },
      { ...choice, id: 'q4', prompt: 'Standalone?' },
      { ...choice, id: 'q5', prompt: 'Return to original context?', scenarioId: 's1' },
    ] });
}
const event = (quiz, state, type, now, extra = {}) => reduceAttempt(quiz, state, { type, now, ...extra });
function answered(quiz, state, now, answer = ['a']) {
  state = event(quiz, state, 'answer', now, { answers: answer });
  return event(quiz, state, 'check', now);
}

test('scenario groups introduce automatically, share original objects and support multiple distinct scenarios', () => {
  const quiz = fixture(); let state = createAttempt(quiz, 0);
  assert.equal(state.overlay.scenarioId, 's1'); assert.equal(state.overlay.introduction, true);
  assert.strictEqual(currentScenario(quiz, state), quiz.scenarios[0]);
  state = event(quiz, state, 'close-scenario', 30000);
  state = event(quiz, answered(quiz, state, 31000), 'next', 32000);
  assert.equal(state.index, 1); assert.equal(state.overlay, null);
  assert.strictEqual(currentScenario(quiz, state), quiz.scenarios[0]);
  state = event(quiz, answered(quiz, state, 33000), 'next', 34000);
  assert.equal(state.overlay.scenarioId, 's2'); assert.equal(state.overlay.introduction, true);
  assert.strictEqual(currentScenario(quiz, state), quiz.scenarios[1]);
  state = event(quiz, state, 'close-scenario', 100000);
  state = event(quiz, answered(quiz, state, 101000), 'next', 102000);
  assert.equal(state.index, 3); assert.equal(currentScenario(quiz, state), undefined); assert.equal(state.overlay, null);
  state = event(quiz, state, 'open-scenario', 102100); assert.equal(state.overlay, null);
  state = event(quiz, answered(quiz, state, 103000), 'next', 104000);
  assert.equal(state.overlay.scenarioId, 's1'); assert.strictEqual(currentScenario(quiz, state), quiz.scenarios[0]);
});

test('blue shortcut reopening preserves question, selected answer, check state and original wording', () => {
  const quiz = fixture(); let state = event(quiz, createAttempt(quiz, 0), 'close-scenario', 2000);
  state = event(quiz, state, 'answer', 2300, { answers: ['a'] });
  for (const checked of [false, true]) {
    if (checked) state = event(quiz, state, 'check', 2400);
    const before = state;
    state = event(quiz, state, 'open-scenario', 2500);
    assert.equal(state.overlay.introduction, false);
    state = event(quiz, state, 'close-scenario', 100000);
    assert.strictEqual(state.answers, before.answers); assert.strictEqual(state.checked, before.checked);
    assert.equal(state.index, before.index); assert.equal(currentScenario(quiz, state).description, 'Original first wording.');
  }
});

test('reading never times out the overlay; the quiz clock pauses for any reading duration', () => {
  const quiz = fixture(); let state = createAttempt(quiz, 1000);
  state = event(quiz, state, 'tick', 900000);
  assert.equal(state.overlay.scenarioId, 's1'); assert.equal(state.phase, 'answering'); assert.equal(remainingSeconds(quiz, state), 60);
  state = event(quiz, state, 'close-scenario', 1000000);
  state = event(quiz, state, 'tick', 1001250);
  assert.equal(remainingSeconds(quiz, state), 59);
});

test('sub-second clock time survives repeated scenario and quit pauses', () => {
  const quiz = fixture(); let state = event(quiz, createAttempt(quiz, 0), 'close-scenario', 1000);
  state = event(quiz, state, 'open-scenario', 1450);
  state = event(quiz, state, 'close-scenario', 9000);
  state = event(quiz, state, 'quit', 9450);
  assert.equal(state.elapsedMs, 900);
  state = event(quiz, state, 'tick', 30000); assert.equal(state.elapsedMs, 900);
  state = event(quiz, state, 'cancel-quit', 31000);
  state = event(quiz, state, 'tick', 31150); assert.equal(state.elapsedMs, 1050); assert.equal(remainingSeconds(quiz, state), 59);
});

test('answers and navigation are locked during reading, quit and after checking', () => {
  const quiz = fixture(); let state = createAttempt(quiz, 0);
  state = answered(quiz, state, 10); assert.equal(state.answers.q1, undefined);
  state = event(quiz, state, 'next', 20); assert.equal(state.index, 0);
  state = event(quiz, state, 'close-scenario', 1000);
  state = event(quiz, state, 'quit', 1200);
  state = answered(quiz, state, 1300); assert.equal(state.answers.q1, undefined);
  state = event(quiz, state, 'cancel-quit', 2000);
  state = answered(quiz, state, 2200);
  state = event(quiz, state, 'answer', 2300, { answers: ['b'] }); assert.equal(state.answers.q1[0], 'a');
});

test('expiry includes background elapsed time, freezes answers and closes active controls', () => {
  const quiz = fixture(); let state = event(quiz, createAttempt(quiz, 0), 'close-scenario', 1000);
  state = event(quiz, state, 'answer', 62000, { answers: ['a'] });
  assert.equal(state.phase, 'results'); assert.equal(state.answers.q1, undefined); assert.equal(remainingSeconds(quiz, state), 0);
  state = event(quiz, state, 'tick', 900000); assert.equal(state.elapsedMs, 60000);
});

test('results count choice/text answers and include unanswered questions in the total', () => {
  const quiz = fixture();
  quiz.questions[1] = { ...quiz.questions[1], type: 'short-answer', correctAnswers: ['Water'], choices: [] };
  quiz.questions[2] = { ...quiz.questions[2], type: 'fill-in-the-blank', correctAnswers: ['tank'], choices: [] };
  const result = attemptResults(quiz, { q1: ['a'], q2: [' WATER '], q3: ['tank'], q4: ['b'] });
  assert.equal(result.correct, 3); assert.equal(result.wrong, 2); assert.equal(result.total, 5); assert.equal(result.percentage, 60); assert.equal(result.xpEarned, 0);
  assert.equal(attemptResults(quiz, {}).percentage, 0);
});

test('review preserves results; retry resets every attempt field and reintroduces scenarios without awarding XP', () => {
  const quiz = fixture(); let state = createAttempt(quiz, 0);
  for (let i = 0; i < quiz.questions.length; i++) {
    if (state.overlay) state = event(quiz, state, 'close-scenario', i * 1000);
    state = answered(quiz, state, i * 1000 + 100);
    state = event(quiz, state, 'next', i * 1000 + 200);
  }
  assert.equal(state.phase, 'results'); assert.equal(attemptResults(quiz, state.answers).percentage, 100);
  const completed = state;
  state = event(quiz, state, 'review', 100000); assert.equal(state.phase, 'review'); assert.strictEqual(state.answers, completed.answers);
  state = event(quiz, state, 'results', 200000); assert.equal(state.elapsedMs, completed.elapsedMs);
  for (let i = 0; i < 3; i++) {
    state = event(quiz, state, 'retry', 300000 + i * 1000);
    assert.equal(state.index, 0); assert.equal(Object.keys(state.answers).length, 0); assert.equal(Object.keys(state.checked).length, 0);
    assert.equal(state.elapsedMs, 0); assert.equal(state.quit, false); assert.equal(state.phase, 'answering');
    assert.equal(state.overlay.scenarioId, 's1'); assert.equal(attemptResults(quiz, state.answers).xpEarned, 0);
  }
});

test('a quiz without scenarios starts immediately and retries with the full timer', () => {
  const quiz = fixture(); quiz.scenarios = []; quiz.questions = quiz.questions.map(q => ({ ...q, scenarioId: undefined }));
  let state = createAttempt(quiz, 1000); assert.equal(state.overlay, null); assert.equal(state.runningSince, 1000);
  state = event(quiz, state, 'tick', 41000); assert.equal(remainingSeconds(quiz, state), 20);
  state = event(quiz, state, 'retry', 50000); assert.equal(state.runningSince, 50000); assert.equal(remainingSeconds(quiz, state), 60);
});

test('checked feedback is reused by scoring and review, and retry clears the grades', () => {
  const quiz = fixture();
  const algebra = { ...quiz.questions[0], type: 'short-answer', choices: [],
    prompt: 'Simplify (5x - 2y) + (3x + 4y).', correctAnswers: ['8x + 2y'] };
  quiz.questions = [algebra, quiz.questions[1], { ...algebra, id: 'q3' }];
  let state = event(quiz, createAttempt(quiz, 0), 'close-scenario', 1000);
  for (const [i, answer] of [['8x+2y'], ['b'], ['(16x+4y)/2']].entries()) {
    state = answered(quiz, state, 2000 + i * 100, answer);
    state = event(quiz, state, 'next', 2050 + i * 100);
  }
  assert.equal(state.phase, 'results');
  const score = attemptResults(quiz, state.answers, state.checked);
  assert.equal(score.correct, 1);
  assert.equal(score.wrong, 1);
  assert.equal(score.needsReview, 1);
  state = event(quiz, state, 'review', 3000);
  const review = attemptGrades(quiz, state.answers, state.checked);
  for (const [i, status] of ['correct', 'incorrect', 'needs-review'].entries()) {
    assert.strictEqual(review[i], state.checked[quiz.questions[i].id]);
    assert.equal(review[i].status, status);
  }
  state = event(quiz, state, 'retry', 3100);
  assert.equal(Object.keys(state.checked).length, 0);
  assert.equal(attemptResults(quiz, state.answers, state.checked).correct, 0);
});

test('generated IDs are treated as keys even when they match object prototype properties', () => {
  const quiz = fixture();
  quiz.questions = [{ ...quiz.questions[0], id: 'constructor', scenarioId: undefined }];
  let state = createAttempt(quiz, 0);
  assert.equal(attemptResults(quiz, state.answers, state.checked).correct, 0);
  state = answered(quiz, state, 1000);
  assert.equal(state.checked.constructor.status, 'correct');
  state = event(quiz, state, 'next', 2000);
  assert.equal(state.phase, 'results');
  assert.equal(attemptResults(quiz, state.answers, state.checked).correct, 1);
});

test('backtracking across scenario groups preserves checked answers, drafts and the clock', () => {
  const quiz = fixture();
  let state = event(quiz, createAttempt(quiz, 0), 'close-scenario', 0);
  state = event(quiz, answered(quiz, state, 100), 'next', 200);
  state = event(quiz, answered(quiz, state, 300), 'next', 400);
  state = event(quiz, state, 'close-scenario', 5000);
  state = event(quiz, state, 'answer', 5100, { answers: ['b'] });
  state = event(quiz, state, 'previous', 5200);
  assert.equal(state.index, 1);
  assert.equal(state.overlay.scenarioId, 's1');
  assert.equal(state.checked.q2.status, 'correct');
  state = event(quiz, state, 'close-scenario', 9000);
  state = event(quiz, state, 'next', 9100);
  assert.equal(state.overlay.scenarioId, 's2');
  assert.equal(state.answers.q3[0], 'b');
  assert.equal(state.elapsedMs, 700);
});

test('late press from the previous question cannot select or submit the next answer', () => {
  const quiz = fixture();
  let state = event(quiz, createAttempt(quiz, 0), 'close-scenario', 0);
  state = event(quiz, answered(quiz, state, 10), 'next', 20);
  const late = event(quiz, state, 'answer', 21, { questionId: 'q1', answers: ['a'] });
  assert.strictEqual(late, state);
});

test('semantic submission freezes input and clock, survives scenario rereading and scores the exact saved grade', () => {
  const quiz = fixture();
  const rubric = { criteria: ['Lists the change.', 'Explains its cause.'], allowPartial: true, caseSensitive: false };
  const q = { ...quiz.questions[0], type: 'short-answer', choices: [], correctAnswers: ['A full explanation'], rubric };
  quiz.questions = [q, { ...q, id: 'second', scenarioId: 's2' }];
  const original = '  My own explanation.  ';
  let state = event(quiz, createAttempt(quiz, 0), 'close-scenario', 400);
  state = answered(quiz, state, 1400, [original]);
  const submission = state.checking;
  assert.ok(submission);
  for (const type of ['tick', 'check', 'next', 'previous', 'answer', 'open-scenario', 'close-scenario']) {
    state = event(quiz, state, type, 10000, { answers: ['replacement'] });
    assert.strictEqual(state.checking, submission);
    assert.equal(state.index, 0);
    assert.equal(state.elapsedMs, 1000);
    assert.equal(state.answers.q1[0], original);
  }
  const evaluation = { ...model.reviewEvaluation(q), marksAwarded: 1, isPartiallyCorrect: true,
    requiresReview: false, confidence: 0.9, feedback: 'You described the change. Explain its cause.', explanation: 'Here is the cause.' };
  const evaluated = { questionId: q.id, attempt: 1, evaluation };
  state = event(quiz, state, 'evaluated', 10000, evaluated);
  const saved = state.checked.q1;
  assert.equal(saved.response, original);
  assert.equal(saved.status, 'partial');
  assert.strictEqual(event(quiz, state, 'evaluated', 10001, evaluated), state);
  state = event(quiz, state, 'next', 11000);
  assert.equal(state.overlay.scenarioId, 's2');
  state = event(quiz, state, 'close-scenario', 12000);
  state = event(quiz, state, 'answer', 13000, { answers: ['An unfinished answer'] });
  state = event(quiz, state, 'tick', 80000);
  assert.equal(state.checking.questionId, 'second');
  state = event(quiz, state, 'evaluated', 85000, { questionId: 'second', attempt: 1, evaluation: model.reviewEvaluation(q) });
  assert.equal(state.phase, 'results');
  const score = attemptResults(quiz, state.answers, state.checked);
  assert.deepEqual([score.correct, score.wrong, score.partial, score.needsReview], [0, 0, 1, 1]);
  assert.deepEqual([score.marksAwarded, score.gradedMarks, score.pendingMarks, score.maximumMarks, score.percentage], [1, 2, 2, 4, 50]);
  const review = attemptGrades(quiz, state.answers, state.checked);
  assert.strictEqual(review[0], saved);
  assert.equal(review[0].explanation, evaluation.explanation);
  state = event(quiz, state, 'retry', 86000);
  assert.equal(state.attempt, 2);
  assert.strictEqual(event(quiz, state, 'evaluated', 87000, evaluated), state);
});

test('account attempts keep objective answers pending until a stored server grade arrives, including expiry', () => {
  const original = fixture();
  const quiz = {...original,questions:original.questions.map(q=>({...q,correctAnswers:[],explanation:''}))};
  let state = {...createAttempt(quiz,0),serverGraded:true};
  state = event(quiz,state,'close-scenario',1);
  state = answered(quiz,state,1000);
  assert.equal(state.checking.questionId,'q1');
  assert.equal(state.checked.q1,undefined);
  state = event(quiz,state,'server-grade',2000,{questionId:'q1',grade:model.gradeQuestion(original.questions[0],['a'])});
  assert.equal(state.checked.q1.status,'correct');
  state = { ...state, answers: { ...state.answers, q2: ['   '] } };
  state = event(quiz,state,'tick',65000);
  for (const q of original.questions.slice(1)) {
    assert.equal(state.checking.questionId,q.id);
    assert.deepEqual(Array.from(state.checking.answers),[]);
    state = event(quiz,state,'server-grade',65000,{questionId:q.id,grade:model.gradeQuestion(q,[])});
  }
  assert.equal(state.phase,'results');
  assert.equal(state.checked.q2.status,'unanswered');
  assert.equal(attemptResults(quiz,state.answers,state.checked).correct,1);
});
