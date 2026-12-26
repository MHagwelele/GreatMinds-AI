import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { providerEnvelope } from './evaluation-fixture.mts';
import { createQuizServer } from './http.mts';
import { testTransport } from './test-transport.mts';

const hosted = process.env.GM_SUPABASE_TARGET === 'linked-development';

// Only known public messages may enter test logs. Auth and database errors can echo submitted data.
const publicErrors = new Set([
  'Choose a supported quiz length.', 'Select an available subject offering.',
  'Complete your learning profile first.', 'Attempt unavailable.', 'Invalid attempt request.',
  'Could not synchronize this attempt. Reopen it from quiz history and retry.',
  'The quiz service is busy. Try again later.', 'Invalid login credentials', 'Email not confirmed',
  'provider_unconfigured', 'provider_overloaded', 'provider_access', 'provider_network', 'provider_request',
]);

async function checkStatus(response: Response, label: string, expected?: number) {
  if (expected === undefined ? response.ok : response.status === expected) return;
  const payload = await response.json().catch(() => null);
  const detail = [payload?.error, payload?.message, payload?.msg, payload?.code].find(value => publicErrors.has(value));
  assert.fail(`${label} returned HTTP ${response.status} (expected ${expected ?? '2xx'}). ${detail ?? 'Unrecognized error detail withheld.'}`);
}

function testProject() {
  if (hosted) {
    const ref = readFileSync('supabase/.temp/project-ref', 'utf8').trim();
    const url = new URL(process.env.SUPABASE_URL || '');
    assert.ok(/^[a-z0-9]{20}$/.test(ref) && url.href === 'https://' + ref + '.supabase.co/',
      'Test target must match the linked development project.');
    return { origin:url, publishableKey:process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY,
      serviceKey:process.env.SUPABASE_SERVICE_ROLE_KEY };
  }
  const status = JSON.parse(execFileSync(process.env.SUPABASE_TEST_CLI || 'supabase',
    ['status', '--workdir', process.env.SUPABASE_TEST_WORKDIR || '.', '-o', 'json'],
    { encoding:'utf8', stdio:['ignore','pipe','ignore'] }));
  const origin = new URL(status.API_URL);
  assert.ok(origin.protocol === 'http:' && ['127.0.0.1','localhost'].includes(origin.hostname),
    'A loopback local stack is required.');
  return { origin, publishableKey:status.PUBLISHABLE_KEY || status.ANON_KEY,
    serviceKey:status.SECRET_KEY || status.SERVICE_ROLE_KEY };
}

test('real ' + (hosted ? 'hosted' : 'local') + ' Auth and PostgREST restore an isolated learner and durable quiz result', async t => {
  const { origin, publishableKey, serviceKey } = testProject();
  assert.ok(publishableKey && serviceKey, 'Auth and REST keys are required');
  const adminHeaders = { apikey:serviceKey, 'Content-Type':'application/json',
    ...(serviceKey.startsWith('sb_secret_') ? {} : {Authorization:'Bearer '+serviceKey}) };

  async function api(path: string, token?: string, body?: object, method = body ? 'POST' : 'GET') {
    const response = await fetch(new URL(path, origin), { method, redirect: 'error', signal:AbortSignal.timeout(15000),
      headers: { apikey: publishableKey, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body && JSON.stringify(body) });
    await checkStatus(response, method + ' ' + path.split('?')[0]);
    const raw = await response.text();
    return raw && JSON.parse(raw);
  }
  function credentials() { return { email:'gm-qa-' + randomUUID() + '@example.com', password:randomUUID() }; }
  async function signup(login: ReturnType<typeof credentials>, fullName?: string) {
    const data = fullName ? {full_name:fullName} : {};
    if (!hosted) return api('/auth/v1/signup', undefined, {...login, data});

    // Generate an actual signup OTP without sending test mail or changing project settings.
    const created = await fetch(new URL('/auth/v1/admin/generate_link', origin), {
      method:'POST', headers:adminHeaders, redirect:'error', signal:AbortSignal.timeout(15000),
      body:JSON.stringify({type:'signup', ...login, data}),
    });
    await checkStatus(created, 'Generate test signup link');
    const user = await created.json();
    assert.ok(user.email === login.email && /^[0-9a-f-]{36}$/i.test(user.id), 'Unexpected test identity');
    const ownUrl = new URL('/auth/v1/admin/users/' + user.id, origin);
    t.after(async () => {
      const removed = await fetch(ownUrl, {method:'DELETE',headers:adminHeaders,redirect:'error',signal:AbortSignal.timeout(15000)});
      await checkStatus(removed, 'Remove disposable test account');
    });
    return api('/auth/v1/verify', undefined, {type:'signup',email:login.email,token:user.email_otp});
  }
  const login = credentials();
  const learner = await signup(login, 'Initial name');
  const other = await signup(credentials());
  assert.ok(learner.access_token && other.access_token, 'Both test learners need authenticated sessions');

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
    await checkStatus(result, 'POST /quiz' + path, expected);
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

  // Obtain the test learner's recovery OTP without sending mail.
  const recovery = await fetch(new URL('/auth/v1/admin/generate_link', origin), {
    method: 'POST', redirect: 'error',
    headers: adminHeaders, signal:AbortSignal.timeout(15000),
    body: JSON.stringify({ type:'recovery', email:login.email }),
  });
  await checkStatus(recovery, 'Generate test recovery link', 200);
  const { email_otp } = await recovery.json();
  assert.ok(email_otp);
  const verified = await api('/auth/v1/verify',undefined,{ type:'recovery',email:login.email,token:email_otp });
  const password = randomUUID();
  await api('/auth/v1/user',verified.access_token,{password},'PUT');
  const afterReset = await api('/auth/v1/token?grant_type=password',undefined,{email:login.email,password});
  assert.equal(afterReset.user.id,learner.user.id);
  assert.equal((await rest('rpc/learning_summary',afterReset.access_token,{})).xp,35);

  const live = hosted && process.env.GM_TEST_LIVE_GEMINI === 'confirmed-free-tier';
  if (live) assert.ok(process.env.GEMINI_API_KEY?.trim(), 'The live test requires the configured server Gemini key.');
  const topic = 'Explaining equivalent fractions';
  const questionCount = 5;
  const shortAnswerTransport: typeof fetch = async (_, options) => {
    const request = JSON.parse(String(options?.body));
    const input = JSON.parse(request.contents[0].parts[0].text);
    if (input.question) return providerEnvelope({ evidence: [null], feedback: 'The answer is unrelated.',
      explanation: 'Multiplying both terms by the same factor preserves the fraction.', confidence: 1, requiresReview: false });
    return providerEnvelope({ ...fixture, questions: fixture.questions.map((q, i) => ({
      ...q, type: 'short-answer', topic, choices: [], answerMode: 'text',
      prompt: `Explain why 1/2 equals ${i + 2}/${2 * (i + 2)}.`,
      correctAnswers: ['Both numerator and denominator are multiplied by the same factor.'],
      explanation: 'Multiplying by a fraction equal to one preserves the value.',
      rubric: { criteria: ['Explains the common factor.'], allowPartial: false, caseSensitive: false },
    })) });
  };
  await server.close();
  server = await testTransport(createQuizServer({ foundation: config.foundation,
    ...(live ? { apiKey: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL, fallbackModel: process.env.GEMINI_FALLBACK_MODEL }
      : { apiKey: 'fixture', fetchImpl: shortAnswerTransport }) }));
  const restoredToken = afterReset.access_token;
  const request = { ...filters, topic, questionType: 'short-answer', questionCount };
  if (!live) await assert.rejects(quiz('', restoredToken, { ...request, questionCount: 1 }),
    /POST \/quiz returned HTTP 400 .*Choose a supported quiz length\./);
  const generated = await quiz('', restoredToken, request);
  assert.equal(generated.quiz.questions.length, questionCount);
  const attempt = { attemptId: generated.attemptId };
  const answers = ['I prefer to wear a green hat.'];
  const grades = new Map();
  for (const question of generated.quiz.questions) {
    assert.equal(question.type, 'short-answer');
    const grade = await quiz('/answer', restoredToken, { ...attempt, questionId: question.id, answers });
    assert.equal(grade.requiresReview, false, 'Semantic grading returned a provisional result.');
    assert.equal(grade.marksAwarded, 0, 'An unrelated answer should receive zero marks.');
    grades.set(question.id, grade);
  }
  assert.equal(grades.size, questionCount);
  const completed = await quiz('/finish', restoredToken, { ...attempt, elapsed: 15 });
  const replay = await quiz('/open', restoredToken, attempt);
  for (const [id, grade] of grades) {
    assert.deepEqual(replay.answers[id], answers);
    assert.deepEqual(replay.checked[id], grade);
  }
  assert.deepEqual(replay.quiz, completed.quiz);
  const updated = await rest('rpc/learning_summary', restoredToken, {});
  assert.equal(updated.completed, 2);
  assert.equal(updated.xp, 35 + completed.xp);
  assert.ok(updated.achievements.includes('First Steps'));
  t.diagnostic(`${live ? 'Live Gemini' : 'Fixture provider'}: five short answers graded, completed and restored.`);
});
