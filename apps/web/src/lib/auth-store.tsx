'use client';

import type { AuthResponse, UserProfileResponse } from '@letgethome/types';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { logoutAuthSession } from './account-api';
import { refreshAuthSession } from './api-client';

interface AuthContextValue {
  accessToken: string | null;
  user: UserProfileResponse | null;
  authReady: boolean;
  setSession: (auth: AuthResponse) => void;
  updateUser: (user: UserProfileResponse) => void;
  clearSession: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function hasSessionHintCookie(): boolean {
  if (typeof document === 'undefined') return false;
  return document.cookie.split(';').some((part) => part.trim() === 'lgh_session=1');
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfileResponse | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    if (!hasSessionHintCookie()) {
      setAuthReady(true);
      return;
    }
    let active = true;
    refreshAuthSession()
      .then((res) => {
        if (!active || !res) return;
        setAccessToken(res.accessToken);
        setUser(res.user);
      })
      .catch(() => {
        // Not signed in yet
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setSession = useCallback((auth: AuthResponse) => {
    setAccessToken(auth.accessToken);
    setUser(auth.user);
    setAuthReady(true);
  }, []);

  const updateUser = useCallback((nextUser: UserProfileResponse) => {
    setUser(nextUser);
  }, []);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    void logoutAuthSession().catch(() => {
      // Ignore logout network error during local cleanup
    });
  }, []);

  return (
    <AuthContext.Provider value={{ accessToken, user, authReady, setSession, updateUser, clearSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
