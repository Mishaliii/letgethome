'use client';

import type { AuthResponse, UserProfileResponse } from '@letgethome/types';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { refreshAuthSession } from './api-client';

interface AuthContextValue {
  accessToken: string | null;
  user: UserProfileResponse | null;
  setSession: (auth: AuthResponse) => void;
  clearSession: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfileResponse | null>(null);

  useEffect(() => {
    let active = true;
    refreshAuthSession()
      .then((res) => {
        if (!active || !res) return;
        setAccessToken(res.accessToken);
        setUser(res.user);
      })
      .catch(() => {
        // Not signed in yet
      });
    return () => {
      active = false;
    };
  }, []);

  const setSession = useCallback((auth: AuthResponse) => {
    setAccessToken(auth.accessToken);
    setUser(auth.user);
  }, []);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ accessToken, user, setSession, clearSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
