import { gradeQuestion, type QuestionGrade, type Quiz } from '../types/quiz';

export type Attempt = {
  index: number;
  answers: Record<string, string[]>;
  checked: Partial<Record<string, QuestionGrade>>;
  elapsedMs: number;
  runningSince: number | null;
  phase: 'answering' | 'results' | 'review';
  overlay: { scenarioId: string; introduction: boolean } | null;
  quit: boolean;
};
export type AttemptAction = (
  | { type: 'tick' | 'close-scenario' | 'open-scenario' | 'check' | 'previous' | 'next' | 'quit' | 'cancel-quit' | 'retry' | 'review' | 'results'; now: number }
  | { type: 'answer'; answers: string[]; now: number }) & { questionId?: string };

export function currentScenario(quiz: Quiz, state: Pick<Attempt, 'index'>) {
  return quiz.scenarios.find(s => s.id === quiz.questions[state.index].scenarioId);
}
export function createAttempt(quiz: Quiz, now: number): Attempt {
  const scenario = currentScenario(quiz, { index: 0 });
  return { index: 0, answers: {}, checked: {}, elapsedMs: 0, runningSince: scenario ? null : now,
    phase: 'answering', overlay: scenario ? { scenarioId: scenario.id, introduction: true } : null, quit: false };
}
export function remainingSeconds(quiz: Quiz, state: Attempt) {
  return Math.max(0, quiz.durationSeconds - Math.floor(state.elapsedMs / 1000));
}
export function answerFor(answers: Attempt['answers'], id: string) {
  return Object.hasOwn(answers, id) ? answers[id] : [];
}
export function checkedGrade(checked: Attempt['checked'], id: string) {
  return Object.hasOwn(checked, id) ? checked[id] : undefined;
}
/** No reward service exists yet. Retries, review and completion never mint XP locally. */
export function attemptGrades(quiz: Quiz, answers: Attempt['answers'], checked: Attempt['checked'] = {}) {
  return quiz.questions.map(q => checkedGrade(checked, q.id) ?? gradeQuestion(q, answerFor(answers, q.id)));
}
export function attemptResults(quiz: Quiz, answers: Attempt['answers'], checked?: Attempt['checked']) {
  const grades = attemptGrades(quiz, answers, checked);
  const correct = grades.filter(grade => grade.status === 'correct').length;
  const needsReview = grades.filter(grade => grade.status === 'needs-review').length;
  return { correct, wrong: grades.length - correct - needsReview, needsReview, total: grades.length,
    percentage: Math.round(correct / quiz.questions.length * 100), xpEarned: 0 };
}

/** All clock and overlay transitions share one boundary, including sub-second pauses. */
export function reduceAttempt(quiz: Quiz, previous: Attempt, action: AttemptAction): Attempt {
  if (action.type === 'retry') return createAttempt(quiz, action.now);
  const elapsedMs = previous.elapsedMs + (previous.runningSince === null ? 0 : Math.max(0, action.now - previous.runningSince));
  let state: Attempt = { ...previous, elapsedMs: Math.min(elapsedMs, quiz.durationSeconds * 1000), runningSince: null };
  if (state.phase === 'answering' && elapsedMs >= quiz.durationSeconds * 1000) {
    return { ...state, phase: 'results', overlay: null, quit: false };
  }
  if (action.type === 'review' && state.phase === 'results') return { ...state, phase: 'review' };
  if (action.type === 'results' && state.phase === 'review') return { ...state, phase: 'results' };
  if (state.phase !== 'answering') return state;
  const question = quiz.questions[state.index];
  if (action.questionId !== undefined && action.questionId !== question.id) return previous;
  const submitted = checkedGrade(state.checked, question.id);
  switch (action.type) {
    case 'answer':
      if (!state.overlay && !state.quit && !submitted) state = { ...state, answers: { ...state.answers, [question.id]: [...action.answers] } };
      break;
    case 'check': {
      const answers = answerFor(state.answers, question.id);
      if (!state.overlay && !state.quit && !submitted && answers.some(a => a.trim())) {
        const grade = gradeQuestion(question, answers);
        state = { ...state, checked: { ...state.checked, [question.id]: grade } };
      }
      break;
    }
    case 'previous':
    case 'next': {
      if (state.overlay || state.quit) break;
      if (action.type === 'previous' && state.index === 0) break;
      if (action.type === 'next' && !submitted) break;
      const index = state.index + (action.type === 'next' ? 1 : -1);
      if (index === quiz.questions.length) return { ...state, phase: 'results' };
      const scenario = currentScenario(quiz, { index });
      state = { ...state, index, overlay: scenario && scenario.id !== question.scenarioId ? { scenarioId: scenario.id, introduction: true } : null };
      break;
    }
    case 'open-scenario': {
      const scenario = currentScenario(quiz, state);
      if (scenario && !state.quit) state = { ...state, overlay: { scenarioId: scenario.id, introduction: false } };
      break;
    }
    case 'close-scenario': state = { ...state, overlay: null }; break;
    case 'quit': state = { ...state, quit: true }; break;
    case 'cancel-quit': state = { ...state, quit: false }; break;
  }
  return { ...state, runningSince: state.overlay || state.quit ? null : action.now };
}
