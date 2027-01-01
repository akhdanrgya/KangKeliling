import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, ApiError } from '@/lib/api';
import { tokenStore } from '@/lib/token-store';
import type { User } from '@/lib/types';

type Session = {
  user: User | null;
  ready: boolean;
  enter: (path: '/auth/login' | '/auth/register', email: string, password: string) => Promise<User>;
  setUser: (user: User) => void;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
};
const Context = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        if (await tokenStore.get()) setUser(await api<User>('GET', '/me'));
      } catch (error) {
        // Token hanya dibuang kalau memang ditolak, bukan saat sedang luring.
        if (error instanceof ApiError && error.status === 401) await tokenStore.clear();
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const enter = useCallback<Session['enter']>(async (path, email, password) => {
    const result = await api<{ token: string; user: User }>('POST', path, { email: email.trim(), password });
    await tokenStore.set(result.token);
    setUser(result.user);
    return result.user;
  }, []);

  const signOut = useCallback(async () => {
    await api('POST', '/auth/logout').catch(() => {});
    await tokenStore.clear();
    setUser(null);
  }, []);

  const deleteAccount = useCallback(async () => {
    await api('DELETE', '/me');
    await tokenStore.clear();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, ready, enter, setUser, signOut, deleteAccount }),
    [user, ready, enter, signOut, deleteAccount],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useSession() {
  const value = useContext(Context);
  if (!value) throw new Error('useSession di luar SessionProvider');
  return value;
}
