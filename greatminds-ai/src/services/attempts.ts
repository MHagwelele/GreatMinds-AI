import { accessToken } from './account';
import { quizEndpoint, PrivateQuizSignIn } from './quiz';
import type { LearningAttempt } from '@/types/learning-attempt';
import type { QuizGenerationInput, QuestionGrade } from '@/types/quiz';

async function post<T>(action: string, body: object, signal?: AbortSignal): Promise<T> {
  const base = quizEndpoint();
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timeout = setTimeout(abort, action ? 35000 : 65000);
  signal?.addEventListener('abort', abort);
  try {
    const token = await accessToken();
    if (signal?.aborted) throw new Error('Request cancelled.');
    const response = await fetch(base + action, { method: 'POST', redirect: 'manual', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(body) });
    if ((response.type === 'opaqueredirect' || response.status >= 300 && response.status < 400 || response.headers.get('content-type')?.includes('text/html')) && /^https:\/\/[a-z0-9-]+-\d+\.app\.github\.dev\/quiz$/i.test(base))
      throw new PrivateQuizSignIn(base);
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      throw new Error(typeof data?.error === 'string' && data.error.length <= 240 ? data.error : 'Could not synchronize your quiz. Try again.');
    }
    return await response.json();
  } finally { clearTimeout(timeout); signal?.removeEventListener('abort',abort); }
}
export const generateAttempt = (input: Omit<QuizGenerationInput, 'grade'>, offeringId: string | undefined, signal: AbortSignal) =>
  post<LearningAttempt>('', { ...input, offeringId }, signal);
export const openAttempt = (attemptId: string) => post<LearningAttempt>('/open',{ attemptId });
export const retryAttempt = (attemptId: string) => post<LearningAttempt>('/retry',{ attemptId });
export const finishAttempt = (attemptId: string, elapsed: number) => post<LearningAttempt>('/finish',{ attemptId, elapsed });
export const checkAnswer = (attemptId: string, questionId: string, answers: string[], signal: AbortSignal) =>
  post<QuestionGrade>('/answer',{ attemptId, questionId, answers },signal);
