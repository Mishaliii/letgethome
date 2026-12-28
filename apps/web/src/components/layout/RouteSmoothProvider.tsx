'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, type ReactNode } from 'react';

const SCROLL_MAP_KEY = 'lgh_page_scroll_map_v1';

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
  const popNavigationRef = useRef(false);

  useEffect(() => {
    const onPopState = () => {
      popNavigationRef.current = true;
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    activeKeyRef.current = currentKey;
    let timer: ReturnType<typeof setTimeout> | null = null;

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

    if (popNavigationRef.current) {
      popNavigationRef.current = false;
      const savedY = readScrollMap()[currentKey];
      if (typeof savedY === 'number' && savedY > 0) {
        let attempts = 0;
        const restore = () => {
          window.scrollTo(0, savedY);
          attempts += 1;
          if (Math.abs(window.scrollY - savedY) > 16 && attempts < 12) {
            setTimeout(restore, 60);
          }
        };
        requestAnimationFrame(restore);
      }
    }

    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('click', persist, true);
      window.removeEventListener('pagehide', persist);
    };
  }, [currentKey]);

  return null;
}

export function RouteSmoothProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() || '/';

  return (
    <>
      <Suspense fallback={null}>
        <ScrollObserverInner />
      </Suspense>
      <div key={pathname} className="lgh-page-enter">
        {children}
      </div>
    </>
  );
}
