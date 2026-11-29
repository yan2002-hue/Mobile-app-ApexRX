/**
 * The patient's session.
 *
 * The access token lives in the secure store, so the app stays signed in when
 * it is closed, until the server ends the session: after 30 minutes without
 * activity or 12 hours at most (backend SESSION_* settings). While the app is
 * in use it tells the server so (POST /auth/session/activity, at most once a
 * minute), which also returns a fresh token. When the server refuses the token
 * the app forgets it and shows the signed-out state.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { api, ApiError, configureApi } from '@/lib/api';
import { unregisterForPush } from '@/lib/push';
import { Keys, read, write } from '@/lib/storage';
import type { Me } from '@/lib/types';

type Status = 'loading' | 'signed_out' | 'signed_in';

type Auth = {
  status: Status;
  user: Me | null;
  /** True right after the server ended the session (to explain why). */
  sessionEnded: boolean;
  signIn: (email: string, password: string) => Promise<Me>;
  register: (input: { name: string; email: string; phone: string; password: string }) => Promise<Me>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<Me | null>;
  /** Call on user activity (screen focus, taps); throttled. */
  touch: () => void;
};

const AuthContext = createContext<Auth | null>(null);
const ACTIVITY_INTERVAL_MS = 60_000;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<Me | null>(null);
  const [sessionEnded, setSessionEnded] = useState(false);
  const token = useRef<string | null>(null);
  const lastActivity = useRef(0);

  const forget = useCallback(async (ended: boolean) => {
    token.current = null;
    await write(Keys.token, null);
    setUser(null);
    setSessionEnded(ended);
    setStatus('signed_out');
  }, []);

  useEffect(() => {
    configureApi({
      getToken: () => token.current,
      onUnauthorized: () => {
        forget(true);
      },
    });
  }, [forget]);

  const loadUser = useCallback(async () => {
    const me = await api.me();
    setUser(me);
    setStatus('signed_in');
    return me;
  }, []);

  // Restore the saved session on launch.
  useEffect(() => {
    (async () => {
      const saved = await read(Keys.token);
      if (!saved) {
        setStatus('signed_out');
        return;
      }
      token.current = saved;
      try {
        await loadUser();
        lastActivity.current = Date.now();
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) await forget(false);
        else {
          // Offline or server asleep: keep the token and try again later.
          setStatus('signed_out');
        }
      }
    })();
  }, [forget, loadUser]);

  const startSession = useCallback(
    async (access: string, deviceToken: string | null) => {
      token.current = access;
      lastActivity.current = Date.now();
      await write(Keys.token, access);
      if (deviceToken) await write(Keys.deviceToken, deviceToken);
      setSessionEnded(false);
      return loadUser();
    },
    [loadUser],
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      const deviceToken = await read(Keys.deviceToken);
      const issued = await api.login({ email: email.trim(), password, device_token: deviceToken });
      return startSession(issued.access_token, issued.device_token);
    },
    [startSession],
  );

  const register = useCallback(
    async (input: { name: string; email: string; phone: string; password: string }) => {
      await api.register({ ...input, name: input.name.trim(), email: input.email.trim() });
      return signIn(input.email, input.password);
    },
    [signIn],
  );

  const signOut = useCallback(async () => {
    try {
      // First, while the session still works: this phone stops receiving
      // this account's reservation updates.
      if (token.current) await unregisterForPush();
      if (token.current) await api.logout();
    } catch {
      // Signed out on this phone whatever the server says.
    }
    await forget(false);
  }, [forget]);

  const touch = useCallback(() => {
    if (!token.current || Date.now() - lastActivity.current < ACTIVITY_INTERVAL_MS) return;
    lastActivity.current = Date.now();
    api
      .renewSession()
      .then(async (issued) => {
        token.current = issued.access_token;
        await write(Keys.token, issued.access_token);
      })
      .catch(() => {
        // 401 is handled by the API client; other errors: try next time.
      });
  }, []);

  // Coming back to the app counts as activity, and retries a restore that
  // failed because the phone was offline.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      if (token.current && status !== 'signed_in') loadUser().catch(() => {});
      else touch();
    });
    return () => sub.remove();
  }, [loadUser, status, touch]);

  const refreshUser = useCallback(async () => {
    if (!token.current) return null;
    try {
      return await loadUser();
    } catch {
      return null;
    }
  }, [loadUser]);

  const value = useMemo<Auth>(
    () => ({ status, user, sessionEnded, signIn, register, signOut, refreshUser, touch }),
    [status, user, sessionEnded, signIn, register, signOut, refreshUser, touch],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth outside AuthProvider');
  return value;
}
