import { validateGeneratedQuiz, type QuizGenerationInput } from '@/types/quiz';

export type { QuizGenerationInput } from '@/types/quiz';

export function buildQuizRequest(input: QuizGenerationInput) {
  const { notes, ...settings } = input;
  return { ...settings, curriculum: input.curriculum || 'Zambia CBC', ...(notes?.trim() ? { notes: notes.trim(), grounding: 'notes-first' } : {}) };
}

// Public URL only. Provider credentials and AI generation belong on the server.
export async function generateQuiz(input: QuizGenerationInput, signal: AbortSignal) {
  const endpoint = process.env.EXPO_PUBLIC_QUIZ_API_URL;
  if (!endpoint) throw new Error('Quiz generation is not connected yet. Configure EXPO_PUBLIC_QUIZ_API_URL with your server endpoint.');
  if (!/^https:\/\//i.test(endpoint)) throw new Error('Quiz generation requires a secure HTTPS endpoint.');
  let response: Response;
  try {
    response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(buildQuizRequest(input)), signal });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error('Could not reach the quiz service. Check your internet connection and try again.');
  }
  // Codespaces private ports redirect native requests to an HTML GitHub login page.
  if (response.redirected || /text\/html/i.test(response.headers?.get('content-type') || '')) {
    throw new Error('The quiz service opened a sign-in page instead of a quiz. Ask the app administrator to make the configured quiz endpoint accessible to this device, then retry.');
  }
  if (!response.ok) {
    const messages: Record<number, string> = {
      401: 'The quiz service requires sign-in. Ask the app administrator to check endpoint access.',
      403: 'Access to the quiz service was denied. Ask the app administrator to check endpoint access.',
      404: 'The quiz endpoint was not found. Ask the app administrator to check the server URL and /quiz path.',
      502: 'The quiz server could not be reached. Ask the app administrator to check that it is running and its port is forwarded.',
      400: 'Please check your quiz settings and try again.',
      422: 'The AI could not create a valid quiz for this topic. Try again or use fewer questions.',
      429: 'Quiz generation is busy. Wait a minute and try again.',
      503: 'AI generation is not configured or is temporarily unavailable. Please try again later.',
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
