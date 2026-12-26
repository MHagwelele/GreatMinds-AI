import { isRunningInExpoGo } from 'expo';
import * as Crypto from 'expo-crypto';
import * as Browser from 'expo-web-browser';
import { Platform } from 'react-native';
import { accountOrigin, exchangeGoogleCode, oauthSlot, requireGoogleProvider } from './account';
import { readSecret, writeSecret } from './vault';

const nativeRedirect = 'greatmindsai:///auth-callback';
const expired = 'This Google sign-in request has expired. Start again.';
const invalid = 'The Google sign-in response could not be verified. Start again.';
const redirectUri = () => Platform.OS === 'web' ? window.location.origin + '/auth-callback' : nativeRedirect;
export const googleNeedsBuild = Platform.OS !== 'web' && isRunningInExpoGo();
let opening = false;
let completion: Promise<void> | undefined;

async function complete(raw: string) {
  let result: URL;
  try { result = new URL(raw); } catch { throw new Error(invalid); }
  if (raw.split(/[?#]/, 1)[0] !== redirectUri()) throw new Error(invalid);
  const saved = await readSecret(oauthSlot);
  if (!saved) throw new Error(expired);
  await writeSecret(oauthSlot, null);
  let transaction;
  try { transaction = JSON.parse(saved); } catch { throw new Error(expired); }
  if (transaction?.redirect !== redirectUri() || !(transaction.deadline > Date.now()) ||
      !/^[a-f0-9]{64}$/.test(transaction.verifier)) throw new Error(expired);
  const error = result.searchParams.get('error') || new URLSearchParams(result.hash.slice(1)).get('error');
  if (error === 'access_denied') throw new Error('Google sign-in was cancelled.');
  const codes = result.searchParams.getAll('code');
  if (error || result.hash || codes.length !== 1 || !codes[0]) throw new Error(invalid);
  await exchangeGoogleCode(codes[0], transaction.verifier);
}

// The native browser and Router can receive the same deep link in either order.
export function completeGoogle(raw: string) {
  completion ??= complete(raw).finally(() => { completion = undefined; });
  return completion;
}

export async function startGoogle() {
  if (opening) return;
  if (googleNeedsBuild) throw new Error('Open the Android development build to continue with Google.');
  opening = true;
  try {
    await requireGoogleProvider();
    const redirect = redirectUri();
    const verifier = Array.from(await Crypto.getRandomBytesAsync(32), b => b.toString(16).padStart(2, '0')).join('');
    const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, { encoding: Crypto.CryptoEncoding.BASE64 });
    const authorize = new URL('/auth/v1/authorize', accountOrigin);
    authorize.searchParams.set('provider', 'google');
    authorize.searchParams.set('prompt', 'select_account');
    authorize.searchParams.set('redirect_to', redirect);
    authorize.searchParams.set('code_challenge_method', 's256');
    authorize.searchParams.set('code_challenge', digest.replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_'));
    await writeSecret(oauthSlot, JSON.stringify({ verifier, redirect, deadline: Date.now() + 10 * 60_000 }));
    if (Platform.OS === 'web') {
      window.location.assign(authorize.href);
      return;
    }
    const result = await Browser.openAuthSessionAsync(authorize.href, redirect).catch(() => {
      throw new Error('Could not open the Google sign-in browser. Try again.');
    });
    if (result.type !== 'success') throw new Error('Google sign-in was cancelled.');
    await completeGoogle(result.url);
  } catch (error) {
    await writeSecret(oauthSlot, null);
    throw error;
  } finally { opening = false; }
}
