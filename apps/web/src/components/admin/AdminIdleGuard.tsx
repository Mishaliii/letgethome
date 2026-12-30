'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../lib/auth-store';

const DEFAULT_IDLE_MS = 15 * 60 * 1000; // TODO-confirm

function resolveIdleTimeoutMs(): number {
  if (typeof window !== 'undefined') {
    const winOverride = (window as unknown as { __LGH_ADMIN_IDLE_MS?: number }).__LGH_ADMIN_IDLE_MS;
    if (typeof winOverride === 'number' && winOverride >= 500) return winOverride;
  }
  const raw = Number(process.env.NEXT_PUBLIC_ADMIN_IDLE_MS ?? DEFAULT_IDLE_MS);
  return Number.isFinite(raw) && raw >= 500 ? raw : DEFAULT_IDLE_MS;
}

export function AdminIdleGuard() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!user || user.role !== 'ADMIN') return;
    const timeoutMs = resolveIdleTimeoutMs();

    const resetTimer = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        void signOut().finally(() => {
          router.replace('/signin?role=admin&reason=idle');
        });
      }, timeoutMs);
    };

    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll', 'focus'];
    for (const ev of events) {
      window.addEventListener(ev, resetTimer, { passive: true });
    }
    resetTimer();

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      for (const ev of events) {
        window.removeEventListener(ev, resetTimer);
      }
    };
  }, [router, signOut, user]);

  return null;
}
