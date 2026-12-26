import Constants from 'expo-constants';
import { readSecret, writeSecret } from './vault';

type PublicConnection = { url?: string; key?: string; error?: string };
const config: PublicConnection = Constants.expoConfig?.extra?.supabase ?? {};
const { url, key } = config;
export const accountSetupIssue = config.error || (!url || !key ? 'Account settings are missing. Run npm run check:setup and restart Expo.' : '');
export const accountOrigin = url;
const project = (url || '').replace(/[^a-zA-Z0-9.-]/g, '-');
const slot = 'gm.refresh.' + project;
export const oauthSlot = 'gm.oauth.' + project;
type Session = { user: { id: string }; access_token: string; refresh_token: string; expires_in: number };
let session: Session | null = null;
let expires = 0;
let refreshing: Promise<Session | null> | undefined;
let onChange: (id: string | null, notice?: string) => void = () => {};
export function observeIdentity(listener: typeof onChange) {
  onChange = listener;
  return () => { onChange = () => {}; };
}
class AccountError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}
async function declined(response: Response, path: string) {
  const detail = await response.json().catch(() => null);
  const code = typeof detail?.error_code === 'string' ? detail.error_code : '';
  const messages: Record<string, string> = {
    user_already_exists: 'An account already uses this email. Sign in or reset your password.',
    email_exists: 'An account already uses this email. Sign in or reset your password.',
    flow_state_expired: 'Google sign-in expired. Start again.',
    flow_state_not_found: 'Google sign-in expired. Start again.',
    bad_code_verifier: 'Google sign-in could not be verified. Start again.',
    invalid_credentials: 'The email or password is incorrect.',
    email_not_confirmed: 'Confirm your email before signing in.',
    weak_password: 'Choose a stronger password that meets your account’s password requirements.',
    same_password: 'Choose a different password from your current one.',
    otp_expired: 'The code is invalid or expired. Check the latest email or request a new code.',
    signup_disabled: 'New account registration is currently closed.',
    email_provider_disabled: 'Email sign-in is disabled for this project.',
    email_address_invalid: 'Enter a valid email address.',
    over_email_send_rate_limit: 'Please wait before requesting another email.',
  };
  let message = messages[code];
  if (response.status === 429) message = 'Too many requests. Wait a moment and try again.';
  else if (response.status >= 500) message = 'The account service is unavailable. Try again shortly.';
  else if (!message && response.status === 401 && !code && /api key/i.test(String(detail?.message)))
    message = 'The project rejected its public key. Check the Supabase settings and restart Expo.';
  else if (!message && path.includes('grant_type=password') && response.status === 400)
    message = 'The email or password is incorrect.';
  return new AccountError(response.status, code, message || 'Your request could not be completed. Check your details and try again.');
}
async function request(path: string, body?: object, token?: string, method = body ? 'POST' : 'GET') {
  if (accountSetupIssue || !url || !key) throw new Error(accountSetupIssue);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url + path, { method, redirect: 'error', signal: controller.signal,
      headers: { apikey: key, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body && JSON.stringify(body) });
    if (!res.ok) throw await declined(res, path);
    const raw = await res.text();
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    if (controller.signal.aborted) throw new Error('The request timed out. Check your connection and try again.');
    if (err instanceof AccountError) throw err;
    throw new Error('Could not reach the account service. Check your connection.');
  } finally { clearTimeout(timer); }
}
async function accept(next: Session) {
  if (!next?.user?.id || !next.access_token || !next.refresh_token || !(next.expires_in > 0))
    throw new Error('Invalid sign-in response.');
  await writeSecret(slot, next.refresh_token);
  const changed = session?.user.id !== next.user.id;
  session = next;
  expires = Date.now() + next.expires_in * 1000;
  if (changed) onChange(next.user.id);
  return next;
}
async function refresh() {
  if (!url || !key) return null;
  const saved = await readSecret(slot);
  if (!saved) return null;
  try { return await accept(await request('/auth/v1/token?grant_type=refresh_token', { refresh_token: saved })); }
  catch (error) {
    if (!(error instanceof AccountError) ||
        !['refresh_token_not_found', 'refresh_token_already_used', 'session_not_found', 'session_expired', 'user_not_found'].includes(error.code)) throw error;
    await writeSecret(slot, null);
    session = null; onChange(null, 'Your session expired. Please sign in again.');
    return null;
  }
}
export function restoreSession() {
  refreshing ??= refresh().finally(() => { refreshing = undefined; });
  return refreshing;
}
export async function accessToken() {
  const current = session && Date.now() + 60000 < expires ? session : await restoreSession();
  if (!current) throw new Error('Sign in to continue.');
  return current.access_token;
}
function validateEmail(email: string) {
  const value = email.trim();
  if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new Error('Enter a valid email address.');
  return value;
}
function validateNewPassword(password: string) {
  if (password.length < 8) throw new Error('Use at least 8 characters for your new password.');
}
function validateCode(code: string) {
  if (!/^\d{6,10}$/.test(code.trim())) throw new Error('Enter the numeric code from your email.');
  return code.trim();
}
export async function requireGoogleProvider() {
  const settings = await request('/auth/v1/settings');
  if (!settings?.external?.google) throw new Error('Google sign-in is unavailable for this project. Use email or contact the project owner.');
}
export async function exchangeGoogleCode(code: string, verifier: string) {
  await accept(await request('/auth/v1/token?grant_type=pkce', { auth_code: code, code_verifier: verifier }));
}
export function validateConfirmation(password: string, confirmation: string) {
  if (password !== confirmation) throw new Error('The passwords do not match. Enter the same password twice.');
}
export async function signIn(email: string, password: string, register: boolean, name?: string) {
  const address = validateEmail(email);
  if (register) validateNewPassword(password);
  if (!password) throw new Error('Enter your password.');
  const displayName = name?.trim();
  if (register && name !== undefined && (!displayName || displayName.length > 60))
    throw new Error('Enter a name of up to 60 characters. A nickname is welcome.');
  const value = await request(register ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password', { email: address, password, ...(register && displayName && { data: { full_name: displayName } }) });
  if (register && value?.id && !value.access_token) return false;
  await accept(value); return true;
}
export async function resendConfirmation(email: string) {
  await request('/auth/v1/resend', { type: 'signup', email: validateEmail(email) });
}
export async function confirmSignup(email: string, code: string) {
  await accept(await request('/auth/v1/verify', { type: 'signup', email: validateEmail(email), token: validateCode(code) }));
}
export async function recover(email: string) { await request('/auth/v1/recover', { email: validateEmail(email) }); }
let recovery: { email: string; code: string; session: Session; expires: number } | undefined;
export function clearRecovery() { recovery = undefined; }
export async function resetPassword(email: string, code: string, password: string) {
  const address = validateEmail(email);
  const otp = validateCode(code);
  validateNewPassword(password);
  // The verification call consumes the code. Keep its session only in memory while
  // the form is open so a password-policy error or interrupted update can be retried.
  if (!recovery || recovery.email !== address || recovery.code !== otp || recovery.expires <= Date.now()) {
    const verified: Session = await request('/auth/v1/verify', { type: 'recovery', email: address, token: otp });
    if (!verified?.access_token) throw new Error('Request a new recovery code.');
    recovery = { email: address, code: otp, session: verified, expires: Date.now() + verified.expires_in * 1000 };
  }
  const verified = recovery.session;
  await request('/auth/v1/user', { password }, verified.access_token, 'PUT');
  clearRecovery();
  await accept(verified);
}
export async function signOut() {
  await refreshing?.catch(() => {});
  const token = session?.access_token;
  await writeSecret(oauthSlot, null);
  await writeSecret(slot, null);
  clearRecovery();
  session = null; onChange(null);
  if (token) await request('/auth/v1/logout?scope=local', {}, token).catch(() => {});
}
export async function learnerData(path: string, body?: object) {
  return request('/rest/v1/' + path, body, await accessToken());
}

// Older projects create the profile on the first owner-scoped onboarding save.
export async function loadLearnerProfile(id: string) {
  const rows = await learnerData('learner_profiles?select=learner_id,preferences,level_code,onboarding_complete,learner_subjects(offering_id)&learner_id=eq.' + encodeURIComponent(id));
  if (!Array.isArray(rows) || rows.length > 1 || (rows.length && rows[0]?.learner_id !== id))
    throw new Error('Invalid learner profile response.');
  return rows[0] ?? null;
}
