import { mathNotation, polynomialKey } from './polynomial.ts';
import { maximumMarks, parseRubric, type Evaluation, type MarkingRubric } from './evaluation.ts';

export type Scenario = { id: string; title: string; description: string; imageReference?: string };
type AnswerMode = 'text' | 'numeric' | 'polynomial' | 'exact-math';
export type Question = {
  id: string;
  type: 'multiple-choice' | 'multiple-select' | 'true-false' | 'short-answer' | 'fill-in-the-blank';
  prompt: string;
  choices: { id: string; text: string }[];
  correctAnswers: string[];
  answerMode?: AnswerMode;
  rubric?: MarkingRubric;
  explanation: string;
  scenarioId?: string;
  subject?: string;
  topic?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
};
export type Quiz = { id: string; title: string; durationSeconds: number; scenarios: Scenario[]; questions: Question[] };

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid quiz data. Please generate another quiz.');
  return value as Record<string, unknown>;
}
function text(value: unknown, limit: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > limit) throw new Error('Quiz content is missing or too long. Please generate another quiz.');
  return value.trim();
}
function unique(ids: string[]) {
  if (new Set(ids).size !== ids.length) throw new Error('Quiz contains duplicate IDs. Please generate another quiz.');
}
export function isTextQuestion(type: Question['type']) {
  return type === 'short-answer' || type === 'fill-in-the-blank';
}

const normalizeText = (value: string) => value.normalize('NFKC').trim().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').toLowerCase();
const requiresForm = /\b(factor\w*|expand\w*|round\w*|decimal\w*|significant|units?|notation|form|format|fraction|coefficient|standard|scientific|order\w*|simplest|collect|like terms|combin\w*)\b/i;

function answerMode(question: Pick<Question, 'answerMode' | 'prompt' | 'correctAnswers' | 'subject'>): AnswerMode {
  if ((question.answerMode === 'polynomial' || question.answerMode === 'numeric') && requiresForm.test(question.prompt)) return 'exact-math';
  if (question.answerMode) return question.answerMode;
  if (question.subject === 'Mathematics' && question.correctAnswers.every(value => rationalKey(value) !== undefined)) return requiresForm.test(question.prompt) ? 'exact-math' : 'numeric';
  // Legacy quizzes have no grading metadata. Infer math only from a math instruction and answer.
  if (/^\s*(simplify|expand|factor\w*|round\w*|evaluate)\b/i.test(question.prompt)
      && /^[0-9a-zA-Z+*^()−–×·⋅⁰¹²³⁴⁵⁶⁷⁸⁹.\s\/-]+$/.test(question.correctAnswers[0])
      && /[0-9+*/^()−–×⁰¹²³⁴⁵⁶⁷⁸⁹-]/.test(question.correctAnswers[0])) {
    return /^\s*simplify\b/i.test(question.prompt) && !requiresForm.test(question.prompt)
      ? 'polynomial' : 'exact-math';
  }
  return 'text';
}

// Exact decimal, percentage or integer ratio. Bounds limit BigInt work.
function rationalKey(value: string): string | undefined {
  let clean = mathNotation(value);
  if (clean.length > 64) return;
  if (/^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?%?$/.test(clean)) clean = clean.replaceAll(',', '');
  let numerator: bigint;
  let denominator: bigint;
  const fraction = /^([+-]?\d+)\/([+-]?\d+)$/.exec(clean);
  if (fraction) {
    numerator = BigInt(fraction[1]);
    denominator = BigInt(fraction[2]);
    if (!denominator) return;
  } else {
    const decimal = /^([+-]?)(\d*\.?\d+)(?:e([+-]?\d{1,2}))?(%)?$/i.exec(clean);
    if (!decimal) return;
    const [whole, part = ''] = decimal[2].split('.');
    numerator = BigInt(decimal[1] + whole + part);
    const scale = part.length - Number(decimal[3] || 0) + (decimal[4] ? 2 : 0);
    denominator = 10n ** BigInt(Math.max(0, scale));
    numerator *= 10n ** BigInt(Math.max(0, -scale));
  }
  let a = numerator, b = denominator;
  while (b) [a, b] = [b, a % b];
  if (denominator / a < 0n) a = -a;
  return String(numerator / a) + '/' + String(denominator / a);
}

// Use a tolerance only if the question explicitly states it in absolute units.
function withinStatedTolerance(actual: string, expected: string, prompt: string) {
  const match = /\babsolute tolerance (?:of )?(\d+(?:\.\d+)?)(?=[.!?]?(?:\s*$|\)))/i.exec(prompt);
  const tolerance = match && rationalKey(match[1]);
  if (!tolerance) return false;
  const [a, b] = actual.split('/').map(BigInt);
  const [c, d] = expected.split('/').map(BigInt);
  const [limit, scale] = tolerance.split('/').map(BigInt);
  const difference = (a * d - b * c) * scale;
  return (difference < 0n ? -difference : difference) <= limit * b * d;
}

function normalizeAnswer(value: string, mode: AnswerMode, rubric?: MarkingRubric) {
  if (mode === 'text' && rubric) {
    const clean = value.normalize('NFC').trim().replace(/\s+/g, ' ');
    return rubric.caseSensitive ? clean : clean.toLowerCase();
  }
  return mode === 'text' ? normalizeText(value) : mathNotation(value);
}

export function parseQuiz(value: unknown): Quiz {
  const data = record(value);
  if (!Array.isArray(data.questions) || !data.questions.length || data.questions.length > 50) throw new Error('A quiz must contain 1–50 questions.');
  if (data.scenarios !== undefined && (!Array.isArray(data.scenarios) || data.scenarios.length > 50)) throw new Error('Invalid scenarios.');
  const scenarios: Scenario[] = ((data.scenarios || []) as unknown[]).map(value => {
    const s = record(value);
    const image = typeof s.imageReference === 'string' ? s.imageReference.trim() : '';
    const imageReference = image.length <= 2048 && /^https:\/\/[^/\s?#]+(?:[/?#][^\s]*)?$/i.test(image) ? image : undefined;
    return { id: text(s.id, 120), title: text(s.title, 200), description: text(s.description, 30000), imageReference };
  });
  unique(scenarios.map(s => s.id));
  const questions: Question[] = data.questions.map(value => {
    const q = record(value);
    if (typeof q.type !== 'string' || !['multiple-choice', 'multiple-select', 'true-false', 'short-answer', 'fill-in-the-blank'].includes(q.type)) throw new Error('Unsupported question type.');
    const type = q.type as Question['type'];
    const choices = Array.isArray(q.choices) ? q.choices.map(value => { const c = record(value); return { id: text(c.id, 120), text: text(c.text, 2000) }; }) : [];
    unique(choices.map(c => c.id));
    unique(choices.map(c => normalizeText(c.text)));
    if (q.subject === 'Mathematics' && !requiresForm.test(String(q.prompt))) {
      unique(choices.map(c => rationalKey(c.text)).filter(key => key !== undefined));
    }
    if (!['short-answer', 'fill-in-the-blank'].includes(type) && (choices.length < 2 || choices.length > 8)) throw new Error('Invalid answer choices.');
    if (!Array.isArray(q.correctAnswers) || !q.correctAnswers.length || q.correctAnswers.length > 20) throw new Error('Missing correct answers.');
    const rawAnswers = q.correctAnswers.map(a => text(a, 2000));
    const mode = q.answerMode;
    if (mode != null && (!isTextQuestion(type) || (mode !== 'text' && mode !== 'numeric' && mode !== 'polynomial' && mode !== 'exact-math'))) throw new Error('Invalid answer grading mode.');
    const prompt = text(q.prompt, 6000);
    const rubric = q.rubric == null ? undefined : parseRubric(q.rubric);
    if (rubric && !isTextQuestion(type)) throw new Error('Choice questions use one mark.');
    let correctAnswers = rawAnswers;
    if (isTextQuestion(type)) {
      const gradingMode = answerMode({ answerMode: mode ?? undefined, prompt, correctAnswers: rawAnswers, subject: typeof q.subject === 'string' ? q.subject : undefined });
      const seen = new Set<string>();
      correctAnswers = rawAnswers.filter(answer => {
        const normalized = normalizeAnswer(answer, gradingMode, rubric);
        if (seen.has(normalized)) return false;
        seen.add(normalized);
        return true;
      });
    }
    if (!isTextQuestion(type)) unique(correctAnswers);
    if (!['short-answer', 'fill-in-the-blank'].includes(type) && correctAnswers.some(id => !choices.some(c => c.id === id))) throw new Error('Invalid correct answer.');
    if (['multiple-choice', 'true-false'].includes(type) && correctAnswers.length !== 1) throw new Error('Expected one correct answer.');
    const scenarioId = q.scenarioId == null ? undefined : text(q.scenarioId, 120);
    if (scenarioId && !scenarios.some(s => s.id === scenarioId)) throw new Error('A question references a missing scenario. Please regenerate.');
    const subject = q.subject === undefined ? undefined : text(q.subject, 200);
    const topic = q.topic === undefined ? undefined : text(q.topic, 200);
    const difficulty = q.difficulty === undefined ? undefined : text(q.difficulty, 20);
    if (difficulty && !['easy', 'medium', 'hard'].includes(difficulty)) throw new Error('Invalid question difficulty.');
    return { subject, topic, difficulty: difficulty as Question['difficulty'], id: text(q.id, 120), type, prompt, choices, correctAnswers, ...(rubric ? { rubric } : {}), ...(mode ? { answerMode: mode } : {}), explanation: text(q.explanation, 10000), scenarioId };
  });
  unique(questions.map(q => q.id));
  if (!Number.isInteger(data.durationSeconds) || Number(data.durationSeconds) < 30 || Number(data.durationSeconds) > 14400) throw new Error('Invalid quiz duration.');
  return { id: text(data.id, 120), title: text(data.title, 200), durationSeconds: Number(data.durationSeconds), scenarios, questions };
}
export const readingPeriod = (description: string) => Math.min(600000, Math.max(15000, Math.ceil(description.trim().split(/\s+/).length / 180 * 60000)));
export type ChoiceFeedback = 'correct-selected' | 'correct-unselected' | 'incorrect-selected' | 'neutral';

export type QuestionGrade = Evaluation & {
  status: 'correct' | 'partial' | 'incorrect' | 'needs-review' | 'unanswered';
  expectedAnswer: string;
  expectedLabel: 'Correct answer' | 'Correct answers' | 'Example answer';
  response: string;
  choices: Record<string, ChoiceFeedback>;
};

export function gradeQuestion(question: Question, answers: string[]): QuestionGrade {
  const textAnswer = isTextQuestion(question.type);
  const selected = new Set(answers);
  const expected = new Set(question.correctAnswers);
  const expectedAnswer = textAnswer ? question.correctAnswers[0] : question.choices
    .filter(choice => expected.has(choice.id)).map(choice => choice.text).join(', ');
  const response = textAnswer ? answers[0] : question.choices
    .filter(choice => selected.has(choice.id)).map(choice => choice.text).join(', ');
  const choices: Record<string, ChoiceFeedback> = Object.fromEntries(question.choices.map(({ id }) => [
    id,
    expected.has(id) ? selected.has(id) ? 'correct-selected' : 'correct-unselected'
      : selected.has(id) ? 'incorrect-selected' : 'neutral',
  ]));
  let status: QuestionGrade['status'] = 'incorrect';
  if (!answers.some(answer => answer.trim())) {
    status = 'unanswered';
  } else if (!textAnswer) {
    if (selected.size === expected.size && [...expected].every(id => selected.has(id))) status = 'correct';
  } else if (response) {
    const mode = answerMode(question);
    const normalized = normalizeAnswer(response, mode, question.rubric);
    const accepted = question.correctAnswers.map(answer => normalizeAnswer(answer, mode, question.rubric));
    if (accepted.includes(normalized)) {
      status = 'correct';
    } else if (mode === 'text') {
      status = 'needs-review';
    } else if (mode === 'numeric') {
      const key = rationalKey(response);
      const expectedKeys = accepted.map(rationalKey);
      if (key === undefined || expectedKeys.every(item => item === undefined)) status = 'needs-review';
      else if (expectedKeys.some(expected => expected && (expected === key || withinStatedTolerance(key, expected, question.prompt)))) status = 'correct';
    } else if (mode === 'polynomial') {
      const actual = polynomialKey(normalized);
      const expectedKeys = accepted.map(polynomialKey);
      if (actual !== undefined && expectedKeys.includes(actual)) status = 'correct';
      else if (actual === undefined || expectedKeys.every(key => key === undefined)) status = 'needs-review';
    }
  }
  const maximum = maximumMarks(question.rubric);
  const feedback = { correct: 'Your answer earns full marks.', incorrect: 'Check your answer against the explanation.',
    'needs-review': 'Your answer needs review before marks can be confirmed.', unanswered: 'No answer was submitted.' };
  return { status, expectedAnswer, expectedLabel: question.type === 'short-answer' ? 'Example answer' : question.type === 'multiple-select' ? 'Correct answers' : 'Correct answer',
    response: response || 'Not answered', choices, isCorrect: status === 'correct', isPartiallyCorrect: false,
    marksAwarded: status === 'correct' ? maximum : 0, maximumMarks: maximum, requiresReview: status === 'needs-review',
    feedback: feedback[status], explanation: question.explanation, acceptedAnswer: expectedAnswer, confidence: status === 'needs-review' ? 0 : 1 };
}

export function needsSemanticEvaluation(question: Question, grade: QuestionGrade) {
  if (!isTextQuestion(question.type) || grade.status === 'unanswered') return false;
  return grade.requiresReview || question.type === 'short-answer'
    || (grade.status === 'incorrect' && answerMode(question) === 'exact-math')
    || (grade.status === 'incorrect' && !!question.rubric?.allowPartial);
}

export function reviewEvaluation(question: Question): Evaluation {
  return { isCorrect: false, isPartiallyCorrect: false, marksAwarded: 0, maximumMarks: maximumMarks(question.rubric),
    feedback: 'Your answer has been saved for review. Its marks are pending.', explanation: question.explanation,
    acceptedAnswer: question.correctAnswers[0], confidence: 0, requiresReview: true };
}

export function applyEvaluation(grade: QuestionGrade, evaluation: Evaluation): QuestionGrade {
  return { ...grade, ...evaluation, expectedAnswer: evaluation.acceptedAnswer,
    status: evaluation.requiresReview ? 'needs-review' : evaluation.isCorrect ? 'correct' : evaluation.isPartiallyCorrect ? 'partial' : 'incorrect' };
}

export function isCorrect(question: Question, answers: string[]) {
  return gradeQuestion(question, answers).status === 'correct';
}

export type QuizGenerationInput = {
  subject: string;
  topic: string;
  grade: string;
  curriculum?: string;
  level?: string;
  pathway?: string;
  competency?: string;
  scenarioBased: boolean;
  difficulty: 'easy' | 'medium' | 'hard';
  questionType: 'mixed' | Question['type'];
  questionCount: number;
  notes?: string;
};

/** Shared trust boundary for HTTP input; only subject and topic are required. */
export function parseGenerationInput(value: unknown): QuizGenerationInput {
  const data = record(value);
  const difficulty = data.difficulty ?? 'medium';
  const questionType = data.questionType ?? 'mixed';
  const questionCount = data.questionCount ?? 10;
  if (typeof difficulty !== 'string' || !['easy', 'medium', 'hard'].includes(difficulty)) throw new Error('Choose a valid difficulty.');
  if (typeof questionType !== 'string' || !['mixed', 'multiple-choice', 'multiple-select', 'true-false', 'short-answer', 'fill-in-the-blank'].includes(questionType)) throw new Error('Choose a valid question type.');
  if (!Number.isInteger(questionCount) || Number(questionCount) < 1 || Number(questionCount) > 50) throw new Error('Choose between 1 and 50 questions.');
  if (data.scenarioBased !== undefined && typeof data.scenarioBased !== 'boolean') throw new Error('Invalid scenario mode.');
  if (data.grade !== undefined && typeof data.grade !== 'string') throw new Error('Invalid grade.');
  const grade = typeof data.grade === 'string' ? data.grade.trim() : '';
  if (grade.length > 120) throw new Error('Grade is too long.');
  const notes = data.notes === undefined ? undefined : typeof data.notes === 'string' && !data.notes.trim() ? undefined : text(data.notes, 30000);
  const context: Partial<QuizGenerationInput> = {};
  for (const field of ['curriculum', 'level', 'pathway', 'competency'] as const) {
    if (data[field] !== undefined) context[field] = text(data[field], field === 'competency' ? 500 : 120);
  }
  return { ...context, subject: text(data.subject, 200), topic: text(data.topic, 200), grade, difficulty: difficulty as QuizGenerationInput['difficulty'], questionType: questionType as QuizGenerationInput['questionType'], questionCount: Number(questionCount), scenarioBased: data.scenarioBased === true, ...(notes ? { notes } : {}) };
}

/** Validates the generated contract without changing legacy quiz/preview data. */
export function validateGeneratedQuiz(value: unknown, input: QuizGenerationInput): Quiz {
  const quiz = parseQuiz(value);
  if (quiz.questions.length !== input.questionCount) throw new Error('The AI returned the wrong number of questions. Please try again.');
  const prompts = new Set<string>();
  for (const q of quiz.questions) {
    if (q.subject !== input.subject || q.topic !== input.topic || q.difficulty !== input.difficulty) throw new Error('The generated quiz does not match the selected subject, topic or difficulty.');
    if (input.questionType !== 'mixed' && q.type !== input.questionType) throw new Error('The AI returned the wrong question type.');
    const normalized = q.prompt.trim().toLowerCase().replace(/\s+/g, ' ');
    if (prompts.has(normalized)) throw new Error('The AI repeated a question. Please try again.');
    prompts.add(normalized);
    if (q.type === 'true-false' && (q.choices.length !== 2 || !q.choices.some(c => c.id === 'true') || !q.choices.some(c => c.id === 'false') || q.choices.some(c => normalizeText(c.text) !== c.id))) throw new Error('Invalid true/false choices.');
    if (['short-answer', 'fill-in-the-blank'].includes(q.type) && q.choices.length) throw new Error('Text answers should not have choices.');
    if (q.type === 'fill-in-the-blank' && (q.prompt.match(/_{2,}/g) || []).length !== 1) throw new Error('Fill-in-the-blank questions must have one blank.');
    if (!input.scenarioBased && q.scenarioId) throw new Error('The AI returned a scenario for a regular quiz.');
  }
  if (quiz.scenarios.some(s => !quiz.questions.some(q => q.scenarioId === s.id))) throw new Error('The AI returned an unused scenario.');
  if (!input.scenarioBased && quiz.scenarios.length) throw new Error('Regular quizzes must not contain scenarios.');
  return quiz;
}
