'use client';

import { useEffect, useRef, useState } from 'react';

const DETAIL_TABS = [
  { id: 'rooms', label: 'Rooms' },
  { id: 'things-to-do', label: 'Things to do' },
  { id: 'host', label: 'Host' },
  { id: 'facilities', label: 'Facilities' },
  { id: 'reviews', label: 'Reviews' },
  { id: 'location', label: 'Location' },
  { id: 'policies', label: 'Policies' },
] as const;

export function DetailStickyTabs({ onSelectTab }: { onSelectTab?: (id: string) => void }) {
  const [activeId, setActiveId] = useState<string>('rooms');
  const lockUntilRef = useRef<number>(0);

  useEffect(() => {
    function handleScroll() {
      if (Date.now() < lockUntilRef.current) return;
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
      if (atBottom) {
        for (let i = DETAIL_TABS.length - 1; i >= 0; i -= 1) {
          if (document.getElementById(DETAIL_TABS[i].id)) {
            setActiveId(DETAIL_TABS[i].id);
            return;
          }
        }
      }
      const offset = 200;
      let current: string = DETAIL_TABS[0].id;
      for (const tab of DETAIL_TABS) {
        const el = document.getElementById(tab.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= offset) {
          current = tab.id;
        }
      }
      setActiveId(current);
    }

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  function jumpTo(id: string) {
    lockUntilRef.current = Date.now() + 750;
    setActiveId(id);
    onSelectTab?.(id);
    requestAnimationFrame(() => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  return (
    <div className="sticky top-[64px] z-20 -mx-4 border-y border-[var(--color-card-border)] bg-white/95 px-4 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
      <div className="flex items-center justify-between gap-2">
        <nav aria-label="Property sections" className="flex flex-1 items-center gap-1 overflow-x-auto py-1">
          {DETAIL_TABS.map((tab) => {
            const isActive = activeId === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => jumpTo(tab.id)}
                aria-current={isActive ? 'location' : undefined}
                className={`min-h-[42px] shrink-0 border-b-2 px-3 text-xs font-bold transition-colors ${
                  isActive
                    ? 'border-[var(--color-brand-orange)] text-[var(--color-brand-orange)]'
                    : 'border-transparent text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
        <button
          type="button"
          onClick={() => jumpTo('rooms')}
          className="hidden min-h-[36px] shrink-0 rounded-lg bg-[var(--color-brand-orange)] px-3.5 text-xs font-bold text-white hover:opacity-95 sm:inline-flex sm:items-center"
        >
          View rooms
        </button>
      </div>
    </div>
  );
}
