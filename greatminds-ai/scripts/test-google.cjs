const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const source = ts.transpileModule(fs.readFileSync('src/services/google.ts','utf8'), {
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText;
const redirect = 'greatmindsai:///auth-callback';

function client({ browser, stored = new Map(), platform = 'android', go = false, provider = true }) {
  const exchanges = [];
  const account = {
    accountOrigin:'https://accounts.example.test', oauthSlot:'project',
    requireGoogleProvider: async () => { if (!provider) throw new Error('Google sign-in is unavailable'); },
    exchangeGoogleCode: async (code, verifier) => { exchanges.push({code,verifier}); }
  };
  const deps = {
    expo: {isRunningInExpoGo:() => go},
    'expo-crypto': {getRandomBytesAsync:crypto.randomBytes, CryptoDigestAlgorithm:{SHA256:'sha256'},
      CryptoEncoding:{BASE64:'base64'}, digestStringAsync:async (alg,input) => crypto.createHash(alg).update(input).digest('base64')},
    'expo-web-browser':{openAuthSessionAsync:browser},'react-native':{Platform:{OS:platform}},
    './account':account,'./vault':{readSecret:async k=>stored.get(k),writeSecret:async (k,v)=>v===null?stored.delete(k):stored.set(k,v)}
  };
  const exports = {};
  vm.runInNewContext(source, { exports, URL, URLSearchParams, require:id=>deps[id],
    window:{location:{origin:'https://app.example.test', assign:browser}} });
  return { ...exports, exchanges };
}

test('single browser request asks for account selection, uses S256, and exchanges a single code', async () => {
  let challenge, calls = 0;
  const app = client({browser:async (address,returnUri) => {
    calls++;
    const url = new URL(address);
    assert.equal(returnUri,redirect);
    assert.equal(url.origin+url.pathname,'https://accounts.example.test/auth/v1/authorize');
    assert.equal(url.searchParams.get('provider'),'google');
    assert.equal(url.searchParams.get('redirect_to'),redirect);
    assert.equal(url.searchParams.get('prompt'),'select_account');
    assert.equal(url.searchParams.get('code_challenge_method'),'s256');
    challenge = url.searchParams.get('code_challenge');
    return {type:'success',url:returnUri+'?code=one-time'};
  }});
  await Promise.all([app.startGoogle(), app.startGoogle()]);
  assert.equal(calls,1);
  assert.equal(app.exchanges.length,1);
  assert.equal(app.exchanges[0].code,'one-time');
  assert.equal(challenge, crypto.createHash('sha256').update(app.exchanges[0].verifier).digest('base64url'));
  await assert.rejects(app.completeGoogle(redirect+'?code=replay'),/expired/);
});

test('rejects wrong callback, fragment tokens, duplicates, expiration, provider errors and cancellation', async () => {
  const targets = ['malicious:///auth-callback?code=x',redirect+'-other?code=x',redirect+'#access_token=fixture',
    redirect+'?code=1&code=2',redirect+'?error=access_denied',redirect+'?error=server_error&error_description=private-detail'];
  for (const url of targets) {
    const app = client({browser:async()=>({type:'success',url})});
    await assert.rejects(app.startGoogle(), /could not be verified|cancelled/);
    assert.equal(app.exchanges.length,0);
  }
  const stored = new Map();
  const app = client({browser:async()=>({type:'cancel'}),stored});
  await assert.rejects(app.startGoogle(),/cancelled/);
  assert.equal(stored.size,0);
  stored.set('project',JSON.stringify({redirect,verifier:'a'.repeat(64),deadline:1}));
  await assert.rejects(app.completeGoogle(redirect+'?code=x'),/expired/);
  await assert.rejects(client({go:true}).startGoogle(),/development build/);
  await assert.rejects(client({provider:false}).startGoogle(),/unavailable/);
});

test('web tab redirect restores its pending transaction after reload, collapses duplicate delivery', async () => {
  const stored = new Map();
  let target;
  await client({platform:'web',stored,browser:url=>{ target = new URL(url); }}).startGoogle();
  const callback = target.searchParams.get('redirect_to');
  assert.equal(callback,'https://app.example.test/auth-callback');
  const restored = client({platform:'web',stored});
  await Promise.all([restored.completeGoogle(callback+'?code=valid'),restored.completeGoogle(callback+'?code=valid')]);
  assert.equal(restored.exchanges.length,1);
  assert.equal(stored.size,0);
});
