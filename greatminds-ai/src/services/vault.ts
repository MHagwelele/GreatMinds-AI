import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const memory = new Map<string, string>();
const tabScoped = (key: string) => key.startsWith('gm.refresh.') || key.startsWith('gm.oauth.');
export async function readSecret(key: string) {
  try {
    if (Platform.OS === 'web') {
      if (tabScoped(key)) return window.sessionStorage.getItem(key);
      return memory.get(key) ?? null;
    }
    return await SecureStore.getItemAsync(key);
  } catch { throw new Error('Account storage is unavailable. Unlock your device or allow storage for this site.'); }
}
export async function writeSecret(key: string, value: string | null) {
  try {
    if (Platform.OS === 'web') {
      if (tabScoped(key)) {
        if (value === null) window.sessionStorage.removeItem(key);
        else window.sessionStorage.setItem(key, value);
      } else if (value === null) memory.delete(key);
      else memory.set(key, value);
    } else if (value === null) await SecureStore.deleteItemAsync(key);
    else await SecureStore.setItemAsync(key, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  } catch { throw new Error('Account storage is unavailable. Unlock your device or allow storage for this site.'); }
}
