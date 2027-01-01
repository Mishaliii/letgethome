'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { getPortalAreaKey, isPortalAppRoute } from '../../lib/portal-routes';

const SCROLL_MAP_KEY = 'lgh_page_scroll_map_v1';
const STAYS_SCROLL_KEY = 'lgh_stays_scroll';
const STAYS_RESTORE_ALLOWED_KEY = 'lgh_allow_stays_restore';

function readScrollMap(): Record<string, number> {
  try {
    const raw = sessionStorage.getItem(SCROLL_MAP_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function writeScrollY(urlKey: string, y: number): void {
  try {
    const map = readScrollMap();
    map[urlKey] = Math.max(0, Math.round(y));
    const keys = Object.keys(map);
    if (keys.length > 40) {
      delete map[keys[0]];
    }
    sessionStorage.setItem(SCROLL_MAP_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

function ScrollObserverInner() {
  const pathname = usePathname() || '/';
  const sp = useSearchParams();
  const qs = sp.toString();
  const currentKey = qs ? `${pathname}?${qs}` : pathname;
  const activeKeyRef = useRef(currentKey);
  const prevKeyRef = useRef(currentKey);
  const prevPathnameRef = useRef(pathname);
  const popNavigationRef = useRef(false);
  const pendingRestoreYRef = useRef<number | null>(null);

  useEffect(() => {
    const onPopState = () => {
      popNavigationRef.current = true;
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useLayoutEffect(() => {
    const prevKey = prevKeyRef.current;
    const prevPathname = prevPathnameRef.current;
    activeKeyRef.current = currentKey;
    prevKeyRef.current = currentKey;
    prevPathnameRef.current = pathname;

    if (prevKey !== currentKey) {
      if (popNavigationRef.current) {
        popNavigationRef.current = false;
        const savedY = readScrollMap()[currentKey];
        pendingRestoreYRef.current = typeof savedY === 'number' && savedY > 0 ? savedY : null;
        try {
          sessionStorage.setItem(STAYS_RESTORE_ALLOWED_KEY, '1');
        } catch {
          // Ignore storage errors
        }
      } else {
        pendingRestoreYRef.current = null;
        try {
          sessionStorage.removeItem(STAYS_RESTORE_ALLOWED_KEY);
          if (prevPathname !== pathname) {
            sessionStorage.removeItem(STAYS_SCROLL_KEY);
          }
        } catch {
          // Ignore storage errors
        }
        if (prevPathname !== pathname && !(isPortalAppRoute(prevPathname) && isPortalAppRoute(pathname) && getPortalAreaKey(prevPathname) === getPortalAreaKey(pathname))) {
          window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        }
      }
    }
  }, [currentKey, pathname]);

  useEffect(() => {
    activeKeyRef.current = currentKey;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let restoreTimer: ReturnType<typeof setTimeout> | null = null;

    const persist = () => {
      writeScrollY(activeKeyRef.current, window.scrollY);
    };
    const onScroll = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(persist, 80);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('click', persist, true);
    window.addEventListener('pagehide', persist);

    const targetRestoreY = pendingRestoreYRef.current;
    if (typeof targetRestoreY === 'number' && targetRestoreY > 0) {
      pendingRestoreYRef.current = null;
      let attempts = 0;
      const restore = () => {
        window.scrollTo({ top: targetRestoreY, left: 0, behavior: 'auto' });
        attempts += 1;
        // Re-apply across a few post-commit frames so Next.js ScrollAndFocusHandler or async content doesn't reset to 0
        if (attempts < 4 || (Math.abs(window.scrollY - targetRestoreY) > 16 && attempts < 14)) {
          restoreTimer = setTimeout(restore, 50);
        }
      };
      requestAnimationFrame(restore);
    }

    return () => {
      if (timer) clearTimeout(timer);
      if (restoreTimer) clearTimeout(restoreTimer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('click', persist, true);
      window.removeEventListener('pagehide', persist);
    };
  }, [currentKey]);

  return null;
}

export function RouteSmoothProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() || '/';
  const transitionKey = getPortalAreaKey(pathname);

  return (
    <>
      <Suspense fallback={null}>
        <ScrollObserverInner />
      </Suspense>
      <div key={transitionKey} className="lgh-page-enter">
        {children}
      </div>
    </>
  );
}
