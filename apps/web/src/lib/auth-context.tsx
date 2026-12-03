'use client';

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Role } from '@lms/shared';
import { api, ApiError, refreshSession, setAccessToken } from './api';

export interface SessionUser {
  id: string;
  role: Role;
  prenom: string;
  nom: string;
  /** « F » / « M » : personnage dessiné de l'avatar (null = initiales). */
  genre?: 'F' | 'M' | null;
  etablissementId: string;
}

interface LoginResponse {
  status: 'OK' | 'TOTP_SETUP_REQUIRED';
  accessToken: string;
  user: SessionUser;
}

type Status = 'loading' | 'anonymous' | 'authenticated' | 'totp-setup';

interface AuthState {
  status: Status;
  user: SessionUser | null;
  login: (email: string, password: string, totpCode?: string) => Promise<LoginResponse['status']>;
  completeSetup: (session: LoginResponse) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const ok = await refreshSession();
      if (cancelled) return;
      if (!ok) return setStatus('anonymous');
      try {
        const me = await api<SessionUser & { id: string }>('/auth/me');
        if (!cancelled) {
          setUser(me);
          setStatus('authenticated');
        }
      } catch {
        if (!cancelled) setStatus('anonymous');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback<AuthState['login']>(async (email, password, totpCode) => {
    const res = await api<LoginResponse>('/auth/login', {
      method: 'POST',
      body: { email, password, totpCode: totpCode || undefined },
    });
    setAccessToken(res.accessToken);
    setUser(res.user);
    setStatus(res.status === 'OK' ? 'authenticated' : 'totp-setup');
    return res.status;
  }, []);

  const completeSetup = useCallback((session: LoginResponse) => {
    setAccessToken(session.accessToken);
    setUser(session.user);
    setStatus('authenticated');
  }, []);

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } finally {
      setAccessToken(null);
      setUser(null);
      setStatus('anonymous');
    }
  }, []);

  const value = useMemo(
    () => ({ status, user, login, completeSetup, logout }),
    [status, user, login, completeSetup, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth hors AuthProvider');
  return ctx;
}

export { ApiError };
