import assert from 'node:assert/strict';
import { parseEvaluation } from '../src/types/evaluation.ts';
import type { AddressInfo } from 'node:net';
import { createQuizServer } from './http.mts';
import { gradingFixture, examples, providerEnvelope, settings } from './evaluation-fixture.mts';
import { parseGenerationInput, validateGeneratedQuiz } from '../src/types/quiz.ts';
import { DEFAULT_GEMINI_MODEL } from './provider.mts';

const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

// Live checks issue requests sequentially. Attribute validated output to the model that returned it.
let lastModel: string | undefined;
const checkedTransport: typeof fetch = async (url, options) => {
  const path = new URL(url instanceof Request ? url.url : url).pathname;
  lastModel = /\/models\/([^/]+):generateContent$/.exec(path)?.[1];
  const start = performance.now();
  try {
    const response = await fetch(url, options);
    console.log('Gemini HTTP', response.status, lastModel, Math.round(performance.now() - start), 'ms');
    return response;
  } catch (error) {
    console.error('Gemini transport interrupted', lastModel, Math.round(performance.now() - start), 'ms');
    throw error;
  }
};

if (!process.env.GEMINI_API_KEY?.trim()) {
  console.error(`SKIPPED: GEMINI_API_KEY is missing (model: ${model}). No real Gemini request was made; live AI generation and grading are unverified.`);
  process.exitCode = 2;
} else {
  const calibration = process.argv.includes('--calibrate');
  const server = createQuizServer({ practiceOnly: true, apiKey: process.env.GEMINI_API_KEY, model, fetchImpl: (url, options) => {
    // Only calibration question generation is fixed. The evaluation HTTP route uses live Gemini.
    if (calibration && JSON.parse(String(options?.body)).generationConfig.responseJsonSchema.properties.questions) {
      return Promise.resolve(providerEnvelope(gradingFixture));
    }
    return checkedTransport(url, options);
  } });
  try {
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/quiz`;
    const post = (path: string, data: unknown) => fetch(url + path, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data), signal: AbortSignal.timeout(60000) });
    if (calibration) {
      const generated = await post('', settings);
      assert.equal(generated.status, 200);
      const quiz = validateGeneratedQuiz(await generated.json(), settings);
      let pending = 0;
      for (const [i, example] of examples.entries()) {
        if (!example.evidence) continue;
        const response = await post('/evaluate', { quizId: quiz.id, attempt: i + 1, questionId: example.id, answers: [example.answer] });
        assert.equal(response.status, 200);
        const result = parseEvaluation(await response.json(), quiz.questions.find(q => q.id === example.id)?.rubric);
        console.log(JSON.stringify({ model, liveSemanticCase: example.name, expected: example.marks,
          awarded: result.requiresReview ? null : result.marksAwarded, requiresReview: result.requiresReview }));
        if (result.requiresReview || result.marksAwarded !== example.marks) process.exitCode = 1;
        pending = result.requiresReview ? pending + 1 : 0;
        if (pending >= 2) break;
      }
    } else {
      const evaluationOnly = process.argv.includes('--evaluation');
      const cases = evaluationOnly ? [] : [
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
        console.log(JSON.stringify({ liveProviderVerified: true, provider: 'gemini', model: lastModel, subject, questions: quiz.questions.length, scenarios: quiz.scenarios.length }, null, 2));
      }
      // An exact reference still goes through Gemini for this generated short-answer question.
      const input = parseGenerationInput({ subject: 'Geography', topic: 'Conserving water', competency: 'Explain ways a school can conserve water.',
        grade: 'Form 2', questionType: 'short-answer', questionCount: 1, scenarioBased: true });
      const generated = await post('', input);
      const raw = await generated.json();
      if (!generated.ok) throw new Error(`Generation HTTP ${generated.status}: ${raw.error}`);
      const quiz = validateGeneratedQuiz(raw, input);
      console.log(JSON.stringify({ liveProviderVerified: true, provider: 'gemini', model: lastModel, subject: input.subject, questions: quiz.questions.length }));
      const question = quiz.questions[0];
      for (const [index, answer] of [question.correctAnswers[0], 'I like the colour of my pencil.'].entries()) {
        const response = await post('/evaluate', { quizId: quiz.id, attempt: index + 1, questionId: question.id, answers: [answer] });
        assert.equal(response.status, 200);
        const evaluation = parseEvaluation(await response.json(), question.rubric);
        assert.equal(evaluation.requiresReview, false, 'No confirmed live evaluation was returned.');
        assert.equal(evaluation.marksAwarded, index === 0 ? evaluation.maximumMarks : 0);
        console.log(JSON.stringify({ liveEvaluationVerified: true, provider: 'gemini', model,
          answerCase: index === 0 ? 'reference' : 'unrelated', marks: evaluation.marksAwarded, maximum: evaluation.maximumMarks }));
      }
    }
  } catch (error) {
    console.error(`FAILED (model: ${model}): ${error instanceof Error ? error.message : 'Live provider request failed.'}`);
    process.exitCode = 1;
  } finally {
    if (server.listening) await new Promise<void>(resolve => server.close(() => resolve()));
  }
}
