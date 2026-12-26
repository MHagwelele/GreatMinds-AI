import { parseGenerationInput, parseQuiz } from '../src/types/quiz.ts';
import { quizHistoryRows } from './quiz-history.mts';
import assert from 'node:assert/strict';
import { testTransport } from './test-transport.mts';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { createQuizServer } from './http.mts';
import { currentLevels, ownProfile, previewLevels } from './foundation.mts';

test('server preview changes year at Lusaka midnight and never claims educational coverage', () => {
  assert.deepEqual(previewLevels(new Date('2030-01-01Z')), []);
  for (const [year, entering, leaving] of [[2027,'form-3','grade-10'],[2028,'form-4','grade-11'],[2029,null,'grade-12']] as const) {
    const boundary = Date.UTC(year - 1, 11, 31, 22);
    const before = previewLevels(new Date(boundary - 1));
    const after = previewLevels(new Date(boundary));
    assert(before.some(r => r.level_code === leaving));
    assert(!after.some(r => r.level_code === leaving));
    if (entering) {
      assert(!before.some(r => r.level_code === entering));
      assert(after.some(r => r.level_code === entering));
    }
    assert(after.every(r => !r.quiz_ready && r.stage === 'ordinary'));
  }
});

test('partial configuration fails closed', async () => {
  await assert.rejects(currentLevels({ publishableKey: 'fixture' }), { status: 503 });
  await assert.rejects(ownProfile({}, 'invalid'), { status: 401 });
});

test('HTTP catalogue and profile use project Auth and caller-scoped reads', async t => {
  const id = '00000000-0000-4000-8000-000000000001';
  const other = '00000000-0000-4000-8000-000000000002';
  const profile = { learner_id: id, level_code: null, preferences: {}, onboarding_complete: false };
  const levels = [{ level_code: 'future', label: 'Published year', system_code: 'fixture', stage: 'ordinary', quiz_ready: false }];
  let rows = [profile];
  let reads = 0;
  let catalogueOnline = true;
  const upstream = createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    assert.equal(req.headers.apikey, 'fixture');
    if (req.url === '/rest/v1/rpc/current_academic_levels') {
      res.statusCode = catalogueOnline ? 200 : 503;
      res.end(JSON.stringify(levels));
    } else if (req.url === '/auth/v1/user') {
      res.statusCode = req.headers.authorization === 'Bearer learner' ? 200 : 401;
      res.end(JSON.stringify({ id }));
    } else {
      assert.equal(req.headers.authorization, 'Bearer learner');
      assert.equal(new URL(req.url!, 'http://localhost').searchParams.get('learner_id'), 'eq.' + id);
      reads++;
      res.end(JSON.stringify(rows));
    }
  });
  const database = await testTransport(upstream);
  t.after(database.close);
  const app = createQuizServer({ foundation: { url: database.origin, publishableKey: 'fixture', fetchImpl: database.fetch } });
  const service = await testTransport(app);
  t.after(service.close);
  const read = (token?: string) => service.fetch(service.origin + '/learner/profile?learner_id=' + other,
    { headers: token ? { Authorization: 'Bearer ' + token } : {} });
  assert.deepEqual(await (await service.fetch(service.origin + '/curriculum/levels')).json(), levels);
  catalogueOnline = false;
  assert.equal((await service.fetch(service.origin + '/curriculum/levels')).status, 503);
  assert.equal((await read()).status, 401);
  assert.equal((await read('expired')).status, 401);
  assert.equal(reads, 0);
  assert.deepEqual(await (await read('learner')).json(), profile);
  rows = [];
  assert.equal(await (await read('learner')).json(), null);
  rows = [{ ...profile, learner_id: other }];
  assert.equal((await read('learner')).status, 502);
});

test('history rows preserve scenario, rubric, answers and curriculum independently of raw notes', () => {
  const input = parseGenerationInput({ subject: 'Fixture', topic: 'Test topic', grade: 'Test grade', notes: 'private raw notes' });
  const original = parseQuiz({ id: 'quiz', title: 'Test', durationSeconds: 60,
    scenarios: [{ id: 'shared', title: 'Reading', description: 'Original reading' }],
    questions: ['q1', 'q2'].map(id => ({ id, type: 'short-answer', prompt: 'Test prompt', choices: [],
      correctAnswers: ['Original answer'], explanation: 'Original explanation', scenarioId: 'shared',
      rubric: { criteria: ['Test criterion'], allowPartial: false, caseSensitive: false } })) });
  const rows = quizHistoryRows('owner','db-quiz',original,input,{ levelCode: 'test', edition: '1' });
  assert.equal(rows.quiz.curriculum_snapshot.grade, 'Test grade');
  assert.equal(rows.quiz.curriculum_snapshot.edition, '1');
  assert(!JSON.stringify(rows).includes('private raw notes'));
  assert.deepEqual(rows.questions.map(r => r.question), original.questions);
  assert(rows.questions.every(r => r.scenario_id === rows.scenarios[0].scenario_id));
  assert.equal(rows.scenarios[0].description, original.scenarios[0].description);
});
