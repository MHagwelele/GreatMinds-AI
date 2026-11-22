import { parseGenerationInput } from '../src/types/quiz.ts';
import { generateFromAI, DEFAULT_GEMINI_MODEL } from './provider.mts';

const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

if (!process.env.GEMINI_API_KEY?.trim()) {
  console.error(`SKIPPED: GEMINI_API_KEY is missing (model: ${model}). No real Gemini request was made; live AI generation is unverified.`);
  process.exitCode = 2;
} else {
  try {
    // ICT first, followed by other subjects through the same generation path.
    for (const [subject, topic] of [['ICT', 'Internet safety'], ['Mathematics', 'Fractions'], ['English', 'Verbs']]) {
      const quiz = await generateFromAI(parseGenerationInput({ subject, topic, difficulty: 'easy', questionType: 'multiple-choice', questionCount: 5, scenarioBased: true }), { apiKey: process.env.GEMINI_API_KEY, model });
      console.log(JSON.stringify({ liveProviderVerified: true, provider: 'gemini', model, subject, questions: quiz.questions.length, scenarios: quiz.scenarios.length }, null, 2));
    }
  } catch (error) {
    console.error(`FAILED (model: ${model}): ${error instanceof Error ? error.message : 'Live provider request failed.'}`);
    process.exitCode = 1;
  }
}
