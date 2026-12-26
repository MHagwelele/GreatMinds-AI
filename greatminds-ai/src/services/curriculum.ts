import { parseAcademicLevels } from '@/types/curriculum';
import { quizEndpoint } from './quiz';

export async function fetchAcademicLevels(signal: AbortSignal) {
  const endpoint = quizEndpoint().replace(/\/quiz\/?$/, '/curriculum/levels');
  const response = await fetch(endpoint, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('Academic levels are unavailable.');
  return parseAcademicLevels(await response.json());
}
