import type { Evaluation } from '../types/evaluation';
import { applyEvaluation, needsSemanticEvaluation, gradeQuestion, type QuestionGrade, type Quiz } from '../types/quiz';

export type Attempt = {
  serverGraded?: boolean;
  index: number;
  attempt: number;
  checking: { questionId: string; answers: string[] } | null;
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
  | { type: 'server-grade'; grade: QuestionGrade; questionId: string; now: number }
  | { type: 'evaluated'; attempt: number; evaluation: Evaluation; questionId: string; now: number }
  | { type: 'answer'; answers: string[]; now: number }) & { questionId?: string };

export function currentScenario(quiz: Quiz, state: Pick<Attempt, 'index'>) {
  return quiz.scenarios.find(s => s.id === quiz.questions[state.index].scenarioId);
}
export function createAttempt(quiz: Quiz, now: number): Attempt {
  const scenario = currentScenario(quiz, { index: 0 });
  return { index: 0, attempt: 1, checking: null, answers: {}, checked: {}, elapsedMs: 0, runningSince: scenario ? null : now,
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
/** Display totals use locked grades. Only the server awards XP. */
export function attemptGrades(quiz: Quiz, answers: Attempt['answers'], checked: Attempt['checked'] = {}) {
  return quiz.questions.map(q => checkedGrade(checked, q.id) ?? gradeQuestion(q, answerFor(answers, q.id)));
}
export function attemptResults(quiz: Quiz, answers: Attempt['answers'], checked?: Attempt['checked']) {
  const grades = attemptGrades(quiz, answers, checked);
  const correct = grades.filter(grade => grade.status === 'correct').length;
  const needsReview = grades.filter(grade => grade.status === 'needs-review').length;
  const partial = grades.filter(grade => grade.isPartiallyCorrect).length;
  const marksAwarded = grades.reduce((sum, grade) => sum + grade.marksAwarded, 0);
  const maximumMarks = grades.reduce((sum, grade) => sum + grade.maximumMarks, 0);
  const pendingMarks = grades.reduce((sum, grade) => sum + (grade.requiresReview ? grade.maximumMarks : 0), 0);
  const gradedMarks = maximumMarks - pendingMarks;
  return { correct, partial, wrong: grades.length - correct - needsReview - partial, needsReview, total: grades.length,
    marksAwarded, maximumMarks, gradedMarks, pendingMarks,
    percentage: gradedMarks ? Math.round(marksAwarded / gradedMarks * 100) : 0, xpEarned: 0 };
}

/** All clock and overlay transitions share one boundary, including sub-second pauses. */
export function reduceAttempt(quiz: Quiz, previous: Attempt, action: AttemptAction): Attempt {
  if (action.type === 'retry') return { ...createAttempt(quiz, action.now), attempt: previous.attempt + 1 };
  const elapsedMs = previous.elapsedMs + (previous.runningSince === null ? 0 : Math.max(0, action.now - previous.runningSince));
  let state: Attempt = { ...previous, elapsedMs: Math.min(elapsedMs, quiz.durationSeconds * 1000), runningSince: null };
  if (action.type === 'server-grade') {
    if (state.checking?.questionId !== action.questionId) return previous;
    state = { ...state, checking: null, checked: { ...state.checked, [action.questionId]: action.grade } };
  }
  if (action.type === 'evaluated') {
    if (action.attempt !== state.attempt || state.checking?.questionId !== action.questionId) return previous;
    const grade = gradeQuestion(quiz.questions[state.index], state.checking.answers);
    state = { ...state, checking: null, checked: { ...state.checked, [action.questionId]: applyEvaluation(grade, action.evaluation) } };
  }
  if (state.phase === 'answering' && elapsedMs >= quiz.durationSeconds * 1000) {
    if (state.checking) return state;
    // Expiry submits saved drafts through the same marking path as Check Answer.
    for (const [index, question] of quiz.questions.entries()) {
      if (checkedGrade(state.checked, question.id)) continue;
      const answers = answerFor(state.answers, question.id);
      if (state.serverGraded) {
        const submitted = answers.some(value => value.trim()) ? answers : [];
        return { ...state, index, overlay: null, quit: false, checking: { questionId: question.id, answers: submitted } };
      }
      const grade = gradeQuestion(question, answers);
      if (question.rubric && needsSemanticEvaluation(question, grade)) {
        return { ...state, index, overlay: null, quit: false, checking: { questionId: question.id, answers } };
      }
      state.checked = { ...state.checked, [question.id]: grade };
    }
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
      if (!state.overlay && !state.quit && !state.checking && !submitted) state = { ...state, answers: { ...state.answers, [question.id]: [...action.answers] } };
      break;
    case 'check': {
      const answers = answerFor(state.answers, question.id);
      if (!state.overlay && !state.quit && !submitted && !state.checking && answers.some(a => a.trim())) {
        if (state.serverGraded) return { ...state, checking: { questionId: question.id, answers } };
        const grade = gradeQuestion(question, answers);
        if (question.rubric && needsSemanticEvaluation(question, grade)) {
          state = { ...state, checking: { questionId: question.id, answers } };
          break;
        }
        state = { ...state, checked: { ...state.checked, [question.id]: grade } };
      }
      break;
    }
    case 'previous':
    case 'next': {
      if (state.overlay || state.quit || state.checking) break;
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
  return { ...state, runningSince: state.overlay || state.quit || state.checking ? null : action.now };
}
