import { parseEvaluation } from '@/types/evaluation';
import { reviewEvaluation, validateGeneratedQuiz, type Question, type QuizGenerationInput } from '@/types/quiz';

export type { QuizGenerationInput } from '@/types/quiz';

export function buildQuizRequest(input: QuizGenerationInput) {
  const { notes, ...settings } = input;
  return { ...settings, curriculum: input.curriculum || 'Zambia CBC', ...(notes?.trim() ? { notes: notes.trim(), grounding: 'notes-first' } : {}) };
}

export class PrivateQuizSignIn extends Error {
  constructor(readonly browserUrl: string) {
    super('This private Codespace needs your GitHub sign-in. Open the quiz in your browser to sign in and practise there.');
  }
}

// Public URL only. Provider credentials and AI generation belong on the server.
export function quizEndpoint() {
  const endpoint = process.env.EXPO_PUBLIC_QUIZ_API_URL;
  if (!endpoint) throw new Error('Quiz generation is not connected yet. Configure EXPO_PUBLIC_QUIZ_API_URL with your server endpoint.');
  // A private web export posts on its own origin, with the browser's Codespaces session cookie.
  const sameOrigin = endpoint === '/quiz' && typeof window !== 'undefined' && !!window.location?.origin;
  const usbLoopback = typeof __DEV__ !== 'undefined' && __DEV__ && endpoint === 'http://127.0.0.1:3001/quiz';
  if (!sameOrigin && !usbLoopback && !/^https:\/\//i.test(endpoint)) throw new Error('Quiz generation requires a secure HTTPS endpoint.');
  return endpoint;
}

export async function generateQuiz(input: QuizGenerationInput, signal: AbortSignal) {
  const endpoint = quizEndpoint();
  let response: Response;
  try {
    response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(buildQuizRequest(input)), signal });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error('Could not reach the quiz service. Check your internet connection and try again.');
  }
  // Codespaces private ports redirect native requests to an HTML GitHub login page.
  const signInPage = response.redirected || /text\/html/i.test(response.headers?.get('content-type') || '');
  if ((response.status === 401 || signInPage) && /^https:\/\/[a-z0-9-]+-\d+\.app\.github\.dev\/quiz$/i.test(endpoint)) {
    throw new PrivateQuizSignIn(endpoint);
  }
  if (signInPage) {
    throw new Error('The quiz service opened a sign-in page instead of a quiz. Ask the app administrator to make the configured quiz endpoint accessible to this device, then retry.');
  }
  if (!response.ok) {
    if ([502, 503].includes(response.status) && response.headers?.get('content-type')?.includes('application/json')) {
      const failure = await response.json().catch(() => null);
      if (['provider_unconfigured', 'provider_overloaded', 'provider_access', 'provider_network', 'provider_request'].includes(failure?.code)
          && typeof failure.error === 'string' && failure.error.length <= 240) throw new Error(failure.error);
    }
    const messages: Record<number, string> = {
      401: 'The quiz service requires sign-in. Ask the app administrator to check endpoint access.',
      403: 'Access to the quiz service was denied. Ask the app administrator to check endpoint access.',
      404: 'The quiz endpoint was not found. Ask the app administrator to check the server URL and /quiz path.',
      502: 'The quiz server could not be reached. Ask the app administrator to check that it is running and its port is forwarded.',
      400: 'Please check your quiz settings and try again.',
      422: 'The AI could not create a valid quiz for this topic. Try again or use fewer questions.',
      429: 'Quiz generation is busy. Wait a minute and try again.',
      503: 'The quiz service is temporarily unavailable. Please try again shortly.',
      504: 'The AI took too long. Try fewer questions or try again.',
    };
    throw new Error(messages[response.status] || 'Could not generate your quiz. Please try again.');
  }
  const raw = await response.text();
  if (raw.length > 500000) throw new Error('Generated quiz is too large. Please try again.');
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error('The quiz service returned invalid data. Please try again.'); }
  return validateGeneratedQuiz(value, input);
}

export async function evaluateAnswer(quizId: string, attempt: number, question: Question, answers: string[], signal: AbortSignal) {
  try {
    const endpoint = quizEndpoint().replace(/\/$/, '') + '/evaluate';
    const body = JSON.stringify({ quizId, attempt, questionId: question.id, answers });
    // Replay the same submission once if its response was lost. Both calls share the UI deadline.
    for (let request = 0; request < 2 && !signal.aborted; request++) {
      let response: Response;
      try {
        response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal });
      } catch { continue; }
      if ([502, 503, 504].includes(response.status)) continue;
      if (!response.ok) break;
      const raw = await response.text();
      if (raw.length <= 32000) return parseEvaluation(JSON.parse(raw), question.rubric);
      break;
    }
  } catch { /* An interrupted or invalid evaluation leaves the marks pending. */ }
  return reviewEvaluation(question);
}
