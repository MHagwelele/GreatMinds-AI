// Runs in the Expo configuration process. Only validated public settings enter the manifest.
function legacyRole(key) {
  const parts = key.split('.');
  if (parts.length !== 3 || !parts.every(part => /^[\w-]+$/.test(part))) return '';
  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString());
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
    return header.alg === 'HS256' ? payload.role : '';
  } catch { return ''; }
}

function isPublicKey(key) {
  return /^sb_publishable_[A-Za-z0-9_-]+$/.test(key) || legacyRole(key) === 'anon';
}

function isServiceKey(key) {
  return /^sb_secret_[A-Za-z0-9_-]+$/.test(key) || legacyRole(key) === 'service_role';
}

function publicConfig(env) {
  const address = env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const key = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const missing = [];
  if (!address) missing.push('EXPO_PUBLIC_SUPABASE_URL');
  if (!key) missing.push('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
  if (missing.length) return { error: 'Account setup is missing ' + missing.join(' and ') + '. Add the setting in .env.local and restart Expo.' };
  try {
    const url = new URL(address);
    const local = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if ((!local && url.protocol !== 'https:') || url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
      /[<>\s\\]/.test(address) || ['supabase.com','supabase.co'].includes(url.hostname)) throw new Error();
    if (!isPublicKey(key))
      return { error: 'The Supabase public key is invalid. Copy the publishable or legacy anon key from the same project, then restart Expo.' };
    return { url: url.origin, key };
  } catch {
    return { error: 'The Supabase project URL is invalid. Use the project HTTPS origin or a local loopback address, then restart Expo.' };
  }
}

// Metro can include public variables in development bundles. Stop before it sees private credentials.
function protectPublicEnvironment(env) {
  for (const [name, raw] of Object.entries(env)) {
    if (!name.startsWith('EXPO_PUBLIC_') || !raw) continue;
    const value = raw.trim();
    if (/SERVICE_ROLE|SUPABASE_SECRET|DATABASE_PASSWORD|GEMINI_API_KEY|CLIENT_SECRET/.test(name) ||
        /^(sb_secret_|GOCSPX-|AIza|postgres(?:ql)?:\/\/)/i.test(value) || legacyRole(value) === 'service_role')
      throw new Error('Remove the private credential from ' + name + ' before starting Expo. Use server/.env.local for server credentials.');
    if (['EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY','EXPO_PUBLIC_SUPABASE_ANON_KEY'].includes(name) && !isPublicKey(value))
      throw new Error(name + ' must contain a publishable or legacy anon key. Correct or clear it before starting Expo.');
    if (name.endsWith('_URL') && /^[a-z][a-z0-9+.-]*:\/\/[^/?#]*@/i.test(value))
      throw new Error('Remove the embedded credentials from ' + name + ' before starting Expo.');
  }
}

module.exports = { publicConfig, protectPublicEnvironment, isServiceKey };
