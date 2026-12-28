'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';

const NAV_PERF_KEY = 'lgh_nav_perf_v1';

export function useStayPrefetch(href: string, prefetchOnView = false) {
  const router = useRouter();
  const cardRef = useRef<HTMLElement>(null);
  const prefetchedRef = useRef(false);

  const triggerPrefetch = useCallback(() => {
    if (prefetchedRef.current || !href) return;
    prefetchedRef.current = true;
    router.prefetch(href);
  }, [href, router]);

  useEffect(() => {
    if (!prefetchOnView || prefetchedRef.current) return;
    const node = cardRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          triggerPrefetch();
          obs.disconnect();
        }
      },
      { rootMargin: '200px' },
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [prefetchOnView, triggerPrefetch]);

  const recordClick = useCallback(() => {
    try {
      sessionStorage.setItem(NAV_PERF_KEY, JSON.stringify({ href, startedAt: performance.now() }));
    } catch {
      // Ignore storage errors
    }
  }, [href]);

  return { cardRef, triggerPrefetch, recordClick };
}

export function consumeStayNavTiming(): number | null {
  try {
    const raw = sessionStorage.getItem(NAV_PERF_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(NAV_PERF_KEY);
    const parsed = JSON.parse(raw) as { startedAt?: number };
    if (typeof parsed.startedAt !== 'number') return null;
    return Math.max(0, Math.round(performance.now() - parsed.startedAt));
  } catch {
    return null;
  }
}
