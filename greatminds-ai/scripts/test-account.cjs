const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');

const { publicConfig, protectPublicEnvironment, isServiceKey } = require('./supabase-config.cjs');
const email = 'learner@example.test';
const address = 'https://accounts.example.test';
const fixtureConfig = { url: address, key: 'sb_publishable_test' };
function loadAccount(fetch, vault, config = fixtureConfig, schedule = setTimeout) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync('src/services/account.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  const constants = { __esModule: true, default: { expoConfig: { extra: { supabase: config } } } };
  vm.runInNewContext(source, { exports, require: name => name === 'expo-constants' ? constants : vault,
    fetch, AbortController, setTimeout:schedule, clearTimeout });
  return exports;
}

test('public connection accepts project origins, loopback and legacy anon keys, with secret-safe diagnostics', () => {
  const env = { EXPO_PUBLIC_SUPABASE_URL: address + '/', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: fixtureConfig.key };
  assert.deepEqual(publicConfig(env), fixtureConfig);
  assert.equal(publicConfig({...env, EXPO_PUBLIC_SUPABASE_URL:'http://127.0.0.1:54321'}).url, 'http://127.0.0.1:54321');
  assert.match(publicConfig({}).error, /missing EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  for (const url of ['http://projects.example.test', address + '/rest/v1', address + '?token=x',
    'https://user:password@accounts.example.test', 'https://supabase.com', '<project-url>'])
    assert.match(publicConfig({...env, EXPO_PUBLIC_SUPABASE_URL:url}).error, /URL is invalid/);
  const enc = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const jwt = role => [enc({alg:'HS256'}),enc({role}), 'fixture'].join('.');
  assert.equal(isServiceKey('sb_secret_test'), true);
  assert.equal(isServiceKey(jwt('service_role')), true);
  for (const inappropriate of [fixtureConfig.key, jwt('anon'), 'invalid', '']) assert.equal(isServiceKey(inappropriate), false);
  const legacy = { EXPO_PUBLIC_SUPABASE_URL:address, EXPO_PUBLIC_SUPABASE_ANON_KEY:jwt('anon') };
  assert.equal(publicConfig(legacy).key, legacy.EXPO_PUBLIC_SUPABASE_ANON_KEY);
  for (const value of ['fixture', 'sb_secret_internal', jwt('service_role'), jwt('authenticated')]) {
    const result = publicConfig({...env, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:value});
    assert.match(result.error, /key is invalid/);
    assert.ok(!JSON.stringify(result).includes(value));
  }
  for (const secret of [jwt('service_role'), 'sb_secret_internal']) {
    assert.throws(() => protectPublicEnvironment({...env, EXPO_PUBLIC_SUPABASE_ANON_KEY:secret}),
      err => err.message.includes('EXPO_PUBLIC_SUPABASE_ANON_KEY') && !err.message.includes(secret));
  }
});

test('signup on an auto-confirm project stores the refresh token and publishes the authenticated identity', async () => {
  const request = [];
  const storage = new Map();
  const app = loadAccount(async (url, options) => {
    request.push([new URL(url).pathname, JSON.parse(options.body).email]);
    return Response.json({ user: { id: 'new-learner' }, access_token: 'access', refresh_token: 'refresh', expires_in: 3600 });
  }, { writeSecret: async (slot, token) => storage.set(slot, token) });
  const identities = [];
  app.observeIdentity(id => identities.push(id));
  assert.equal(await app.signIn(' ' + email + ' ', 'test-password', true), true);
  assert.deepEqual(request, [['/auth/v1/signup', email]]);
  assert.deepEqual(identities, ['new-learner']);
  assert.deepEqual([...storage.values()], ['refresh']);
  assert.equal(await app.accessToken(), 'access');
});

test('missing configuration or invalid form fields cannot issue requests', async () => {
  let calls = 0;
  const app = loadAccount(async () => { calls++; }, {}, publicConfig({}));
  assert.equal(await app.restoreSession(), null);
  await assert.rejects(app.signIn(email, 'password', false), /missing EXPO_PUBLIC/);
  await assert.rejects(app.signIn('invalid', 'password', true), /email address/);
  await assert.rejects(app.signIn(email, 'short', true), /8 characters/);
  await assert.rejects(app.resetPassword(email, 'abcd', 'new-password'), /numeric code/);
  assert.equal(calls, 0);
});

test('credential errors are readable and a project-key error preserves the stored session', async () => {
  let stored = 'existing';
  const vault = { readSecret: async () => stored, writeSecret: async (_, v) => { stored = v; } };
  let response = { error_code:'invalid_credentials', msg:'untrusted response string' };
  const app = loadAccount(async () => Response.json(response,{status:401}),vault);
  await assert.rejects(app.signIn(email,'wrong',false), /email or password is incorrect/);
  response = { error_code: 'email_not_confirmed' };
  await assert.rejects(app.signIn(email,'password',false), /Confirm your email/);
  response = { message: 'Invalid API key' };
  await assert.rejects(app.restoreSession(), /rejected its public key/);
  assert.equal(stored,'existing');
  response = { error_code: 'refresh_token_not_found' };
  assert.equal(await app.restoreSession(), null);
  assert.equal(stored,null);
});

test('recovery retries a rejected password without consuming another email code', async () => {
  let checks = 0, updates = 0, stored;
  const app = loadAccount(async url => {
    if (url.endsWith('/verify')) {
      checks++;
      return Response.json({access_token:'test', refresh_token:'refresh', user:{id:'learner'}, expires_in:3600});
    }
    updates++;
    return updates === 1 ? Response.json({error_code:'weak_password'},{status:422}) : Response.json({});
  }, {writeSecret: async (_,v) => { stored=v; }});
  await assert.rejects(app.resetPassword(email,'123456','password1'), /stronger password/);
  assert.equal(stored, undefined);
  await app.resetPassword(email,'123456','different password');
  assert.equal(checks,1);
  assert.equal(stored,'refresh');
});

test('signup confirmation, login, recovery, concurrent session restoration and logout', async () => {
  const storage = new Map();
  const vault = {
    readSecret: async k => storage.get(k) || null,
    writeSecret: async (k,v) => v === null ? storage.delete(k) : storage.set(k,v)
  };
  const session = { user: { id: 'learner' }, access_token: 'test-access', refresh_token: 'test-refresh', expires_in: 3600 };
  const calls = [];
  const fetch = async (url, options) => {
    const path = new URL(url).pathname;
    calls.push([path, options]);
    const value = path.endsWith('/signup') ? { id:'learner' } : path.endsWith('/token') || path.endsWith('/verify') ? session : null;
    return new Response(JSON.stringify(value));
  };
  const app = () => loadAccount(fetch, vault);
  const first = app();
  assert.equal(await first.signIn('learner@example.test','test-password',true),false);
  assert.equal(storage.size,0);
  await first.resendConfirmation(email);
  await first.confirmSignup(email, '123456');
  assert.equal(JSON.parse(calls.at(-1)[1].body).type,'signup');
  assert.equal(await first.signIn('learner@example.test','test-password',false),true);
  await first.recover('learner@example.test');
  await first.resetPassword('learner@example.test','123456','new-password');
  assert.deepEqual([...storage.values()],['test-refresh']);
  const second = app();
  await Promise.all([second.restoreSession(), second.restoreSession()]);
  assert.equal(calls.filter(([path]) => path.endsWith('/token')).length,2);
  await second.learnerData('learner_profiles');
  assert.equal(calls.at(-1)[1].headers.Authorization,'Bearer test-access');
  await second.signOut();
  assert.equal(storage.size,0);
  await assert.rejects(second.accessToken(),/Sign in/);
});

test('an interrupted native draft write preserves the previous bank and Unicode answers', async () => {
  const source = ts.transpileModule(fs.readFileSync('src/services/attempt-draft.ts','utf8'), {
    compilerOptions: { module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022 }
  }).outputText;
  const rows = new Map();
  let writes = 0;
  let failAt = -1;
  const vault = {
    readSecret: async key => rows.get(key) || null,
    writeSecret: async (key,value) => {
      if (++writes === failAt) throw new Error('simulated storage interruption');
      if (value === null) rows.delete(key); else rows.set(key,value);
    }
  };
  function instance() {
    const exports = {};
    vm.runInNewContext(source,{ exports, require:() => vault });
    return exports;
  }
  const before = instance();
  const saved = {attemptId:'fixture-attempt',quiz:{questions:[{id:'q'}]}};
  const draft = {index:0,elapsedMs:3500,overlay:null,values:['Δ🌱'.repeat(400)]};
  await before.saveDraft(saved.attemptId,draft);
  failAt = writes + 2;
  await assert.rejects(before.saveDraft(saved.attemptId,{...draft,elapsedMs:9000}));
  const after = instance();
  assert.equal(JSON.stringify(await after.loadDraft(saved)),JSON.stringify(draft));
  assert.equal(await after.loadDraft({...saved,attemptId:'different-attempt'}),null);
  await after.saveDraft(saved.attemptId,null);
  assert.equal(rows.size,0);
});

test('explicit duplicate, weak password, mismatched confirmation and outage show distinct safe messages', async () => {
  let failure = { error_code:'user_already_exists', msg:'private diagnostic' };
  let status = 422;
  const app = loadAccount(async () => Response.json(failure,{status}), {});
  assert.throws(() => app.validateConfirmation('password','different'), /do not match/);
  await assert.rejects(app.signIn(email,'test-password',true), /already uses this email/);
  failure.error_code = 'weak_password';
  await assert.rejects(app.signIn(email,'test-password',true), /stronger password/);
  status = 503;
  await assert.rejects(app.signIn(email,'test-password',false), /unavailable/);
});

test('interrupted refresh preserves the token, reconnect succeeds, and expiration signs out', async () => {
  let stored = 'old';
  let result = 'offline';
  const events = [];
  const app = loadAccount(async () => {
    if (result === 'offline') throw new TypeError('private transport details');
    if (result === 'expired') return Response.json({error_code:'session_expired'}, {status:400});
    return Response.json({user:{id:'owner'},access_token:'access',refresh_token:'rotated',expires_in:30});
  }, {readSecret: async () => stored, writeSecret:async (_,v) => { stored=v; }});
  app.observeIdentity((...args) => events.push(args));
  await assert.rejects(app.restoreSession(), /Check your connection/);
  assert.equal(stored,'old');
  assert.equal(events.length,0);
  result = 'online';
  assert.equal(await app.accessToken(),'access');
  assert.equal(stored,'rotated');
  result = 'expired';
  await assert.rejects(app.accessToken(),/Sign in/);
  assert.equal(stored,null);
  assert.match(events.at(-1)[1],/session expired/);
});

test('request deadline has a separate safe message', async () => {
  const app = loadAccount(async (_, options) => new Promise((_, reject) =>
    options.signal.addEventListener('abort', () => reject(new Error('private timeout details')))),
    {}, fixtureConfig, fn => setTimeout(fn, 1));
  await assert.rejects(app.signIn(email,'test-password',false), /request timed out/);
});

test('old accounts can enter onboarding without a profile and failed reads stay distinguishable', async () => {
  let reply = [];
  let status = 200;
  const app = loadAccount(async url => {
    if (url.includes('grant_type=password'))
      return Response.json({ user:{id:'learner'}, access_token:'access', refresh_token:'refresh', expires_in:3600 });
    assert.equal(new URL(url).searchParams.get('learner_id'), 'eq.learner');
    return Response.json(reply, {status});
  }, {writeSecret:async () => {}});
  await app.signIn(email,'test-password',false);
  assert.equal(await app.loadLearnerProfile('learner'), null);
  reply = [{learner_id:'learner', onboarding_complete:true}];
  assert.deepEqual({ ...await app.loadLearnerProfile('learner') }, reply[0]);
  reply = [{learner_id:'other'}];
  await assert.rejects(app.loadLearnerProfile('learner'), /Invalid learner profile/);
  status = 503;
  await assert.rejects(app.loadLearnerProfile('learner'), /unavailable/);
});

test('email readiness is independent of the optional Google provider and rejects malformed catalogue responses', async () => {
  const { checkAuth } = require('./check-setup.cjs');
  let catalogue = [];
  let enabled = true;
  const mock = async url => Response.json(url.endsWith('/settings') ?
    { external:{email:enabled,google:false}, mailer_autoconfirm:false, disable_signup:false } : catalogue);
  assert.deepEqual(await checkAuth(fixtureConfig, mock), []);
  catalogue = [{level_code:'form-2'}];
  assert.match((await checkAuth(fixtureConfig, mock)).join(' '), /Curriculum returned an unexpected response/);
  catalogue = [];
  enabled = false;
  assert.match((await checkAuth(fixtureConfig, mock)).join(' '), /Enable email authentication/);
});

test('preview builds require the linked project, HTTPS quiz endpoint and hosted public Supabase settings', (t) => {
  const { expo } = require('../app.json');
  const resolve = () => require('../app.config.js')({config:expo});
  const original = process.env;
  process.env = { ...original, EAS_BUILD_PROFILE:'preview', EAS_PROJECT_ID:expo.extra.eas.projectId,
    EXPO_PUBLIC_SUPABASE_URL:'https://accounts.example.test', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture',
    EXPO_PUBLIC_QUIZ_API_URL:'https://api.example.test/quiz' };
  t.after(() => { process.env = original; });
  const app = resolve();
  assert.equal(app.android.package, 'com.greatmindsai.app');
  assert.equal(app.ios.bundleIdentifier, 'com.greatmindsai.app');
  assert.equal(app.extra.eas.projectId, '3911d341-62da-4f72-b33d-2bbeba7c7521');
  assert.equal(app.scheme, 'greatmindsai');
  for (const invalid of ['', 'http://localhost:3001/quiz', 'https://example.test/health', 'https://example.test/quiz?key=x']) {
    process.env.EXPO_PUBLIC_QUIZ_API_URL=invalid;
    assert.throws(resolve,/deployed HTTPS/);
  }
  process.env.EXPO_PUBLIC_QUIZ_API_URL='https://api.example.test/quiz';
  process.env.EAS_PROJECT_ID='different-project';
  assert.throws(resolve,/linked GreatMinds/);
  process.env.EAS_PROJECT_ID=expo.extra.eas.projectId;
  process.env.EXPO_PUBLIC_SUPABASE_URL='http://127.0.0.1:54321';
  assert.throws(resolve,/HTTPS Supabase/);
});
