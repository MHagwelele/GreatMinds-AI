const fs = require('node:fs');
const { parseEnv } = require('node:util');
const { parseAcademicLevels } = require('../src/types/curriculum.ts');
const { parseProjectEnv } = require('@expo/env');
const { publicConfig, protectPublicEnvironment, isServiceKey } = require('./supabase-config.cjs');

async function checkAuth(client, fetchImpl = fetch) {
  const issues = [];
  for (const path of ['/auth/v1/settings','/rest/v1/rpc/current_academic_levels']) {
    const service = path.startsWith('/auth') ? 'Auth settings' : 'Curriculum';
    let response;
    try {
      response = await fetchImpl(client.url + path, {
        headers:{apikey:client.key}, redirect:'error', signal:AbortSignal.timeout(10000)
      });
    } catch {
      issues.push(service + ' request could not reach the project. Check the network and try again.');
      continue;
    }
    try {
      if (!response.ok) {
        issues.push(path.startsWith('/auth') ? 'Auth settings request returned HTTP ' + response.status + '. Check the project URL and public key.'
          : 'Curriculum lookup returned HTTP ' + response.status + '. Check the Data API, migrations and schema cache.');
        continue;
      }
      if (path.startsWith('/auth')) {
        const settings = await response.json();
        if (typeof settings?.external?.email !== 'boolean' || typeof settings.mailer_autoconfirm !== 'boolean')
          throw new Error('Invalid Auth settings');
        console.log('Email confirmation required:', !settings.mailer_autoconfirm);
        if (!settings.external?.email || settings.disable_signup) issues.push('Enable email authentication and registration for email signup.');
        console.log('Optional Google provider:', settings.external?.google ? 'enabled' : 'disabled');
      } else {
        const levels = parseAcademicLevels(await response.json());
        console.log('Curriculum lookup succeeded. Available levels:', levels.length);
      }
    } catch { issues.push(service + ' returned an unexpected response. Check the project URL and Data API configuration.'); }
  }
  return issues;
}

function checkServer(app, server, client, issues) {
  const backendKey = server.SUPABASE_PUBLISHABLE_KEY?.trim() || server.SUPABASE_ANON_KEY?.trim();
  const backend = publicConfig({ EXPO_PUBLIC_SUPABASE_URL: server.SUPABASE_URL, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: backendKey });
  if (backend.error) issues.push('Check SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in the server environment.');
  if (client.url && backend.url && client.url !== backend.url) issues.push('Check that the app and server URLs point to the same project.');
  const serviceKey = server.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!serviceKey) issues.push('Set SUPABASE_SERVICE_ROLE_KEY in the server environment for quiz persistence.');
  else if (!isServiceKey(serviceKey)) issues.push('SUPABASE_SERVICE_ROLE_KEY requires the project secret or legacy service_role key for quiz persistence.');
  if (!server.GEMINI_API_KEY?.trim()) issues.push('Set GEMINI_API_KEY in the server environment for quiz generation.');
  if (!app.EXPO_PUBLIC_QUIZ_API_URL?.trim()) issues.push('Set EXPO_PUBLIC_QUIZ_API_URL in the app environment.');
}

async function main() {
  const app = { ...parseProjectEnv(process.cwd(), { mode: 'development' }).env, ...process.env };
  const server = { ...(fs.existsSync('server/.env.local') && parseEnv(fs.readFileSync('server/.env.local', 'utf8'))), ...process.env };
  const issues = [];
  try { protectPublicEnvironment(app); } catch (error) { issues.push(error.message); }
  const client = publicConfig(app);
  if (client.error) issues.push(client.error);
  if (process.argv.includes('--auth')) {
    if (!issues.length) issues.push(...await checkAuth(client));
  } else checkServer(app, server, client, issues);
  for (const issue of issues) console.error(issue);
  if (issues.length) process.exitCode = 1;
  else console.log(process.argv.includes('--auth') ? 'Public Auth and curriculum checks passed. Verify sign-in with a test learner.'
    : 'Required settings are present. Run npm run check:setup -- --auth to check network and provider configuration.');
}
if (require.main === module) void main();
module.exports = { checkAuth };
