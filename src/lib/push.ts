/**
 * Push notifications: the pharmacy's answer to a reservation (confirmed,
 * declined, cancelled) and its expiry reach the patient's phone even when the
 * app is closed.
 *
 * - The phone registers its Expo push token with the server
 *   (PUT /push-devices) while a patient is signed in, and removes it when
 *   they sign out (POST /push-devices/remove). The server sends through the
 *   Expo Push Service (backend app/services/push).
 * - The system permission is asked for only when it helps: after a
 *   reservation is sent, or from Account. Never at launch.
 * - Tapping a notification opens that reservation.
 *
 * Remote push needs a real phone and, on Android, a development or store
 * build: Expo Go on Android has no remote push (since SDK 53), so the module
 * is not even loaded there and everything here quietly does nothing. The
 * build also needs the EAS project id (`eas init`), see README.
 */
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import type * as NotificationsModule from 'expo-notifications';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import type { Language } from '@/i18n/strings';
import { api } from '@/lib/api';
import { Keys, read, write } from '@/lib/storage';

type Notifications = typeof NotificationsModule;
export type PushPermission = 'granted' | 'denied' | 'undetermined' | 'unsupported';

/** The Android channel; the server sends to it (backend push/expo.py). */
export const CHANNEL_ID = 'reservations';
const REFERENCE = /^RX-[A-Z0-9]{10}$/;

const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
export const pushSupported =
  (Platform.OS === 'ios' || Platform.OS === 'android') && Device.isDevice && !(inExpoGo && Platform.OS === 'android');

let loaded: Notifications | null | undefined;
function notifications(): Notifications | null {
  if (loaded === undefined) {
    // Loaded lazily: importing it in Expo Go on Android only produces errors.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    loaded = pushSupported ? (require('expo-notifications') as Notifications) : null;
  }
  return loaded;
}

function projectId(): string | null {
  return Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId ?? null;
}

function permissionOf(p: NotificationsModule.NotificationPermissionsStatus): PushPermission {
  const N = notifications()!;
  if (p.granted || p.ios?.status === N.IosAuthorizationStatus.PROVISIONAL) return 'granted';
  if (p.status === 'undetermined' || p.canAskAgain) return 'undetermined';
  return 'denied';
}

// Reservations on screen reload when an update arrives while the app is open.
const listeners = new Set<() => void>();
const handledTaps = new Set<string>();

/** Once, at startup (root layout, module scope). */
export function configurePush() {
  const N = notifications();
  if (!N) return;
  N.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  N.addNotificationReceivedListener(() => listeners.forEach((fn) => fn()));
}

/** Where things stand on this phone (no prompt). */
export async function pushPermission(): Promise<PushPermission> {
  const N = notifications();
  if (!N || !projectId()) return 'unsupported';
  try {
    return permissionOf(await N.getPermissionsAsync());
  } catch {
    return 'unsupported';
  }
}

/**
 * Registers this phone for the signed-in patient. Asks for the permission
 * only when `ask` is true and it was never refused. Returns the permission.
 * A failed registration (offline, server asleep) is retried on the next
 * launch or return to the app.
 */
export async function registerForPush(opts: { ask: boolean; language: Language; channelName: string }): Promise<PushPermission> {
  const N = notifications();
  const id = projectId();
  if (!N || !id) return 'unsupported';
  let permission: PushPermission;
  try {
    // Android 13+: the channel must exist before the permission prompt can show.
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync(CHANNEL_ID, {
        name: opts.channelName,
        importance: N.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#1a9458',
      });
    }
    permission = permissionOf(await N.getPermissionsAsync());
    if (permission === 'undetermined' && opts.ask) permission = permissionOf(await N.requestPermissionsAsync());
  } catch {
    return 'unsupported';
  }
  if (permission !== 'granted') return permission;
  try {
    const { data: token } = await N.getExpoPushTokenAsync({ projectId: id });
    await api.registerPushDevice({ token, platform: Platform.OS as 'ios' | 'android', locale: opts.language });
    await write(Keys.pushToken, token);
  } catch {
    // Offline or server asleep: registered next time.
  }
  return permission;
}

/** On sign-out, while the session still works: this phone stops receiving them. */
export async function unregisterForPush(): Promise<void> {
  const token = await read(Keys.pushToken);
  if (!token) return;
  try {
    await api.removePushDevice(token);
  } catch {
    // The server also forgets tokens Expo reports as gone.
  }
  await write(Keys.pushToken, null);
}

/** Keeps the registration current while a patient is signed in: at start,
 * when the language changes (texts are sent in it), and when the push
 * service gives the phone a new token. Never prompts. */
export function usePushRegistration(enabled: boolean, language: Language, channelName: string) {
  useEffect(() => {
    if (!enabled) return;
    registerForPush({ ask: false, language, channelName });
    const N = notifications();
    if (!N) return;
    const sub = N.addPushTokenListener(() => {
      registerForPush({ ask: false, language, channelName });
    });
    return () => sub.remove();
  }, [enabled, language, channelName]);
}

/** Opens the reservation of a tapped notification, including the one that
 * launched the app. Call once navigation is ready. */
export function useNotificationTaps(ready: boolean, open: (reference: string) => void) {
  useEffect(() => {
    const N = notifications();
    if (!ready || !N) return;
    const handle = (response: NotificationsModule.NotificationResponse) => {
      const id = response.notification.request.identifier;
      if (handledTaps.has(id)) return;
      handledTaps.add(id);
      N.clearLastNotificationResponseAsync().catch(() => {});
      if (response.actionIdentifier !== N.DEFAULT_ACTION_IDENTIFIER) return;
      const reference = response.notification.request.content.data?.reference;
      if (typeof reference === 'string' && REFERENCE.test(reference)) open(reference);
    };
    N.getLastNotificationResponseAsync()
      .then((response) => response && handle(response))
      .catch(() => {});
    const sub = N.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  }, [ready, open]);
}

/** Calls `fn` when a notification arrives while the app is open. */
export function useOnPushReceived(fn: () => void) {
  useEffect(() => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, [fn]);
}
