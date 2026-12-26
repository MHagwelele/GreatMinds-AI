import { randomUUID } from 'node:crypto';
import { connection, FoundationError, type FoundationConfig } from './foundation.mts';
import { evaluate } from './evaluation.mts';
import { ApiError, type ProviderConfig } from './provider.mts';
import { quizHistoryRows } from './quiz-history.mts';
import { gradeQuestion, applyEvaluation, isTextQuestion, type Quiz, type Question, type QuestionGrade, type QuizGenerationInput } from '../src/types/quiz.ts';
import { gradingText } from '../src/types/evaluation.ts';
import type { LearningAttempt } from '../src/types/learning-attempt.ts';

type Stored = LearningAttempt & { context: QuizGenerationInput };
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
async function rpc(config: FoundationConfig, name: string, args: object) {
  const { origin } = connection(config);
  const key = config.serviceKey;
  if (!key) throw new FoundationError(503, 'Learning history is not configured.');
  const result = await (config.fetchImpl ?? fetch)(origin + '/rest/v1/rpc/' + name, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
    headers: { apikey: key, ...(key.startsWith('sb_secret_') ? {} : { Authorization: 'Bearer ' + key }), 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  if (!result.ok) throw new FoundationError(result.status === 409 || result.status === 400 ? 409 : 503,
    'Could not synchronize this attempt. Reopen it from quiz history and retry.');
  const raw = await result.text();
  return raw ? JSON.parse(raw) : null;
}
export function learnerView(data: Stored): LearningAttempt {
  const { context: _context, ...attempt } = data;
  if (attempt.completed) return attempt;
  return { ...attempt, quiz: { ...attempt.quiz, questions: attempt.quiz.questions.map(q => ({
    id: q.id, type: q.type, prompt: q.prompt, choices: q.choices, scenarioId: q.scenarioId,
    correctAnswers: [], explanation: '' })) } };
}
export async function issueQuiz(config: FoundationConfig, owner: string, quiz: Quiz, input: QuizGenerationInput,
  academic: Parameters<typeof quizHistoryRows>[4]) {
  const attemptId = randomUUID();
  const snapshot = quizHistoryRows(owner, randomUUID(), quiz, input, academic);
  await rpc(config, 'issue_learning_quiz', { snapshot, attempt_key: attemptId });
  return learnerView({ attemptId, number: 1, started: new Date().toISOString(), quiz: { ...quiz, id: snapshot.quiz.id },
    answers: {}, checked: {}, completed: null, elapsed: null, xp: 0, context: input });
}
export async function attemptAction(config: FoundationConfig, provider: ProviderConfig, owner: string, action: string, value: unknown) {
  if (!value || typeof value !== 'object') throw new ApiError(400,'Invalid attempt.');
  const data = value as Record<string,unknown>;
  const allowed = action === 'answer' ? ['questionId','answers'] : action === 'finish' ? ['elapsed'] : [];
  if (Object.keys(data).some(k => k !== 'attemptId' && !allowed.includes(k)) || typeof data.attemptId !== 'string' || !uuid.test(data.attemptId)) throw new ApiError(400,'Invalid attempt request.');
  const keys = { owner_id: owner, attempt_key: data.attemptId };
  async function read(attempt_key = keys.attempt_key): Promise<Stored> {
    const attempt = await rpc(config,'read_learning_attempt',{ ...keys, attempt_key });
    if (!attempt) throw new ApiError(404,'Attempt unavailable.');
    return attempt;
  }
  if (action === 'open') return learnerView(await read());
  if (action === 'retry') return learnerView(await read(await rpc(config,'retry_learning_attempt',keys)));
  if (action === 'finish') {
    const stored = await read();
    if (!Number.isInteger(data.elapsed) || Number(data.elapsed)<0 || Number(data.elapsed)>stored.quiz.durationSeconds) throw new ApiError(400,'Invalid attempt duration.');
    await rpc(config,'finish_learning_attempt',{ ...keys, active_seconds: data.elapsed });
    return learnerView(await read());
  }
  if (action !== 'answer') throw new ApiError(404,'Unknown action.');
  if (typeof data.questionId !== 'string' || data.questionId.length > 120) throw new ApiError(400,'Invalid question.');
  const stored = await rpc(config,'read_learning_question',{ ...keys, question_key:data.questionId }) as {
    question: Question; context: QuizGenerationInput; scenario: Quiz['scenarios'][number] | null;
    answers: string[] | null; evaluation: QuestionGrade | null; completed: string | null;
  } | null;
  if (!stored) throw new ApiError(404,'Question unavailable.');
  const q = stored.question;
  if (!q || !Array.isArray(data.answers) || data.answers.length > (q.type === 'multiple-select' ? q.choices.length : 1)) throw new ApiError(400,'Invalid answer.');
  const answers = data.answers.map((v: unknown) => {
    try { return gradingText(v); } catch { throw new ApiError(400,'Invalid answer text.'); }
  });
  if (new Set(answers).size !== answers.length || (!isTextQuestion(q.type) && answers.some(a => !q.choices.some(c => c.id === a)))) throw new ApiError(400,'Invalid choice.');
  if (!isTextQuestion(q.type)) answers.sort();
  if (stored.evaluation) {
    if (JSON.stringify(answers) !== JSON.stringify(stored.answers)) throw new ApiError(409,'This answer is already locked.');
    return stored.evaluation;
  }
  if (stored.completed) throw new ApiError(409,'Attempt already completed.');
  const grade = gradeQuestion(q, answers);
  const assessed = grade.status === 'unanswered' ? grade : applyEvaluation(grade, await evaluate(provider,{ quiz: { scenarios: stored.scenario ? [stored.scenario] : [] }, context: {
    grade: stored.context.grade, curriculum: stored.context.curriculum, competency: stored.context.competency,
    level: stored.context.level, pathway: stored.context.pathway } }, q, answers));
  return rpc(config,'record_learning_answer',{ ...keys, question_key:q.id, submitted:answers, grade:assessed });
}
