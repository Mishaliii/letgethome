'use client';

import type { AuthResponse, UserProfileResponse } from '@letgethome/types';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { logoutAuthSession } from './account-api';
import { refreshAuthSession } from './api-client';

interface AuthContextValue {
  accessToken: string | null;
  user: UserProfileResponse | null;
  authReady: boolean;
  sessionExpired: boolean;
  setSession: (auth: AuthResponse) => void;
  updateUser: (user: UserProfileResponse) => void;
  clearSession: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function hasSessionHintCookie(): boolean {
  if (typeof document === 'undefined') return false;
  return document.cookie.split(';').some((part) => part.trim() === 'lgh_session=1');
}

function clearClientAuthArtifacts(): void {
  if (typeof document !== 'undefined') {
    document.cookie = 'lgh_session=; Path=/; Max-Age=0; SameSite=Lax';
  }
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.removeItem('lgh_pending_auth_otp');
    } catch {
      // Ignore storage errors
    }
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfileResponse | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const sessionEpochRef = useRef(0);

  useEffect(() => {
    const onExpired = () => {
      sessionEpochRef.current += 1;
      setAccessToken(null);
      setUser(null);
      setSessionExpired(true);
      clearClientAuthArtifacts();
    };
    window.addEventListener('lgh:session-expired', onExpired);
    return () => window.removeEventListener('lgh:session-expired', onExpired);
  }, []);

  useEffect(() => {
    if (!hasSessionHintCookie()) {
      setAuthReady(true);
      return;
    }
    let active = true;
    const epoch = sessionEpochRef.current;
    refreshAuthSession()
      .then((res) => {
        if (!active || sessionEpochRef.current !== epoch) return;
        if (!res) {
          setSessionExpired(true);
          clearClientAuthArtifacts();
          return;
        }
        setAccessToken(res.accessToken);
        setUser(res.user);
        setSessionExpired(false);
      })
      .catch(() => {
        if (!active || sessionEpochRef.current !== epoch) return;
        setSessionExpired(true);
        clearClientAuthArtifacts();
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setSession = useCallback((auth: AuthResponse) => {
    sessionEpochRef.current += 1;
    setAccessToken(auth.accessToken);
    setUser(auth.user);
    setSessionExpired(false);
    setAuthReady(true);
  }, []);

  const updateUser = useCallback((nextUser: UserProfileResponse) => {
    setUser((prev) => (prev ? nextUser : null));
  }, []);

  const clearSession = useCallback(async () => {
    sessionEpochRef.current += 1;
    setAccessToken(null);
    setUser(null);
    setSessionExpired(false);
    clearClientAuthArtifacts();
    try {
      await logoutAuthSession();
    } catch {
      // Ignore logout network errors during cleanup
    }
  }, []);

  const signOut = useCallback(async () => {
    await clearSession();
    router.replace('/signin');
  }, [clearSession, router]);

  return (
    <AuthContext.Provider value={{ accessToken, user, authReady, sessionExpired, setSession, updateUser, clearSession, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
