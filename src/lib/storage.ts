/** Small values kept on the device: the session token in the secure store
 * (Keychain / Keystore), preferences too since they are tiny. */
import * as SecureStore from 'expo-secure-store';

export const Keys = {
  token: 'apexrx.access_token',
  deviceToken: 'apexrx.device_token',
  language: 'apexrx.language',
  /** The Expo push token this phone registered with the server (to remove it on sign-out). */
  pushToken: 'apexrx.push_token',
} as const;

export async function read(key: string): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

export async function write(key: string, value: string | null): Promise<void> {
  try {
    if (value === null) await SecureStore.deleteItemAsync(key);
    else await SecureStore.setItemAsync(key, value);
  } catch {
    // Not fatal: the value simply is not remembered.
  }
}
