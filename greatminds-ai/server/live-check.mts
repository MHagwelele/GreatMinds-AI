import type { AddressInfo } from 'node:net';
import { createQuizServer } from './http.mts';
import { parseGenerationInput, validateGeneratedQuiz } from '../src/types/quiz.ts';
import { DEFAULT_GEMINI_MODEL } from './provider.mts';

const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

if (!process.env.GEMINI_API_KEY?.trim()) {
  console.error(`SKIPPED: GEMINI_API_KEY is missing (model: ${model}). No real Gemini request was made; live AI generation is unverified.`);
  process.exitCode = 2;
} else {
  const server = createQuizServer({ apiKey: process.env.GEMINI_API_KEY, model });
  try {
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/quiz`;
    const cases = [
      ['Information and Communication Technology', 'File compression', 'Select how to compress a folder for transfer.'],
      ['Mathematics', 'Simultaneous equations', 'Model two constraints and solve for the unknown quantities.'],
      ['English Language', 'Reading for main ideas', 'Identify the central idea of an original passage.'],
    ];
    for (const [subject, topic, competency] of cases) {
      const input = parseGenerationInput({ subject, topic, competency, curriculum: 'Zambia CBC', level: 'Ordinary Secondary',
        grade: 'Form 2', pathway: 'Natural Sciences', difficulty: 'easy', questionType: 'multiple-choice', questionCount: 5, scenarioBased: true });
      const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input), signal: AbortSignal.timeout(60000) });
      const body = await response.json();
      if (!response.ok) throw new Error(`Quiz API HTTP ${response.status}: ${body.error}`);
      const quiz = validateGeneratedQuiz(body, input);
      console.log(JSON.stringify({ liveProviderVerified: true, provider: 'gemini', model, subject, questions: quiz.questions.length, scenarios: quiz.scenarios.length }, null, 2));
    }
  } catch (error) {
    console.error(`FAILED (model: ${model}): ${error instanceof Error ? error.message : 'Live provider request failed.'}`);
    process.exitCode = 1;
  } finally {
    if (server.listening) await new Promise<void>(resolve => server.close(() => resolve()));
  }
}
