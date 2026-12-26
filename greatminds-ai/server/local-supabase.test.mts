import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { providerEnvelope } from './evaluation-fixture.mts';
import { createQuizServer } from './http.mts';
import { testTransport } from './test-transport.mts';

// Reads keys only from the local CLI. Creates two synthetic accounts in the
// disposable stack. No application environment files or paid provider are used.
test('real local Auth and PostgREST restore an isolated learner and durable quiz result', async t => {
  const status = JSON.parse(execFileSync(process.env.SUPABASE_TEST_CLI || 'supabase',
    ['status', '--workdir', process.env.SUPABASE_TEST_WORKDIR || '.', '-o', 'json'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
  const origin = new URL(status.API_URL);
  assert.equal(origin.protocol, 'http:');
  assert.ok(['127.0.0.1','localhost'].includes(origin.hostname), 'A loopback test stack is required');
  const publishableKey = status.PUBLISHABLE_KEY || status.ANON_KEY;
  const serviceKey = status.SECRET_KEY || status.SERVICE_ROLE_KEY;
  assert.ok(publishableKey && serviceKey, 'Local Auth and REST keys are required');

  async function api(path: string, token?: string, body?: object, method = body ? 'POST' : 'GET') {
    const response = await fetch(new URL(path, origin), { method, redirect: 'error',
      headers: { apikey: publishableKey, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body && JSON.stringify(body) });
    assert.ok(response.ok, path + ' returned ' + response.status);
    const raw = await response.text();
    return raw && JSON.parse(raw);
  }
  function credentials() { return { email: 'gm-' + randomUUID() + '@example.test', password: randomUUID() }; }
  const login = credentials();
  const learner = await api('/auth/v1/signup', undefined, {...login, data:{full_name:'Initial name'}});
  const other = await api('/auth/v1/signup', undefined, credentials());
  assert.ok(learner.access_token && other.access_token, 'Use local email auto-confirm for this test');

  const rest = (name: string, token: string, body?: object) => api('/rest/v1/' + name, token, body);
  const initialized = await rest('learner_profiles?select=learner_id,preferences,onboarding_complete', learner.access_token);
  assert.deepEqual(initialized, [{ learner_id:learner.user.id, preferences:{displayName:'Initial name'}, onboarding_complete:false }]);
  const levels = await rest('rpc/current_academic_levels', learner.access_token, {});
  const level = levels.find((r: {level_code:string}) => r.level_code === 'form-2');
  assert.ok(level, 'The test needs a scheduled Form 2 academic year');
  const offerings = await rest('rpc/current_subject_offerings', learner.access_token, { selected_level: level.level_code });
  const offering = offerings.find((r: {subject_name:string;pathway_name:string|null}) => r.subject_name === 'Mathematics' && !r.pathway_name);
  await rest('rpc/save_learning_profile', learner.access_token, { selected_level: level.level_code,
    selected_subjects: [offering.offering_id], settings: { displayName: 'Test learner' }, completed: true });
  const refreshed = await api('/auth/v1/token?grant_type=refresh_token', undefined, { refresh_token: learner.refresh_token });
  const token = refreshed.access_token;
  const fixture = { id:'local', title:'Counting', durationSeconds:120, scenarios:[], questions:
    Array.from({length:5}, (_,i) => ({ id:'q'+i, type:'multiple-choice', subject:'Mathematics', topic:'Counting', difficulty:'medium',
      prompt:'What is '+i+' plus one?', choices:[{id:'a',text:String(i+1)},{id:'b',text:String(i)}],
      correctAnswers:['a'], explanation:'Add one to the starting number.' })) };
  const config = { foundation:{ url:origin.origin, publishableKey, serviceKey }, apiKey:'fixture',
    fetchImpl:async () => providerEnvelope(fixture) };
  let server = await testTransport(createQuizServer(config));
  t.after(() => server.close());
  async function quiz(path: string, bearer: string, body: object, expected = 200) {
    const result = await server.fetch(server.origin+'/quiz'+path, { method:'POST',
      headers:{ Authorization:'Bearer '+bearer,'Content-Type':'application/json' }, body:JSON.stringify(body) });
    assert.equal(result.status, expected, 'Quiz route '+path);
    return result.json();
  }
  const filters = { subject:'Mathematics',topic:'Counting',questionType:'multiple-choice',questionCount:5,offeringId:offering.offering_id };
  const issued = await quiz('',token,filters);
  const keys = { attemptId:issued.attemptId };
  assert.equal(issued.quiz.questions.length, 5);
  assert.ok(issued.quiz.questions.every((q: {correctAnswers:string[]}) => !q.correctAnswers.length));
  for (const q of issued.quiz.questions) await quiz('/answer',token,{ ...keys, questionId:q.id, answers:['a'] });
  const receipt = await quiz('/finish',token,{ ...keys, elapsed:30 });
  assert.equal(receipt.xp,35);
  assert.equal((await quiz('/finish',token,{...keys,elapsed:30})).xp,35);
  await api('/auth/v1/logout?scope=local', token, {});
  await server.close();
  server = await testTransport(createQuizServer(config));
  const signedIn = await api('/auth/v1/token?grant_type=password', undefined, login);
  const restored = await quiz('/open',signedIn.access_token,keys);
  assert.deepEqual(restored.quiz.questions,receipt.quiz.questions);
  assert.deepEqual(restored.answers.q0,['a']);
  assert.deepEqual(restored.quiz.questions[0].correctAnswers,['a']);
  assert.equal(restored.quiz.questions[0].explanation,fixture.questions[0].explanation);
  const summary = await rest('rpc/learning_summary',signedIn.access_token,{});
  assert.deepEqual([summary.xp,summary.completed,summary.streak],[35,1,1]);
  assert.ok(summary.achievements.includes('First Steps'));
  assert.equal((await rest('learning_history?select=id',signedIn.access_token))[0].id,keys.attemptId);
  assert.equal((await rest('learner_profiles?select=preferences',signedIn.access_token))[0].preferences.displayName,'Test learner');
  await quiz('/open',other.access_token,keys,404);
  assert.deepEqual(await rest('learning_history?select=id',other.access_token),[]);
  assert.deepEqual(await rest('learner_profiles?select=learner_id',other.access_token),[{learner_id:other.user.id}]);

  // Obtain the synthetic learner's recovery OTP locally without sending mail.
  const recovery = await fetch(new URL('/auth/v1/admin/generate_link', origin), {
    method: 'POST', redirect: 'error',
    headers: { apikey: serviceKey, 'Content-Type': 'application/json',
      ...(serviceKey.startsWith('sb_secret_') ? {} : { Authorization: 'Bearer '+serviceKey }) },
    body: JSON.stringify({ type:'recovery', email:login.email }),
  });
  assert.equal(recovery.status,200);
  const { email_otp } = await recovery.json();
  assert.ok(email_otp);
  const verified = await api('/auth/v1/verify',undefined,{ type:'recovery',email:login.email,token:email_otp });
  const password = randomUUID();
  await api('/auth/v1/user',verified.access_token,{password},'PUT');
  const afterReset = await api('/auth/v1/token?grant_type=password',undefined,{email:login.email,password});
  assert.equal(afterReset.user.id,learner.user.id);
  assert.equal((await rest('rpc/learning_summary',afterReset.access_token,{})).xp,35);
});
