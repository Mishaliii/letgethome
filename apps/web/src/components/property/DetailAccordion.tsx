'use client';

import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';

interface DetailAccordionProps {
  id: string;
  title: string;
  subtitle?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
  tone?: 'white' | 'cream';
}

export function DetailAccordion({
  id,
  title,
  subtitle,
  open,
  onToggle,
  children,
  tone = 'white',
}: DetailAccordionProps) {
  const bg = tone === 'cream' ? 'bg-[var(--color-cream-page)]' : 'bg-white';

  return (
    <section
      id={id}
      className={`scroll-mt-36 rounded-2xl border border-[var(--color-card-border)] ${bg}`}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={onToggle}
        className="flex min-h-[56px] w-full items-center justify-between gap-4 px-5 py-4 text-left"
      >
        <div>
          <h2 className="text-xl font-bold text-[var(--color-ink)]">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">{subtitle}</p>}
        </div>
        <ChevronDown
          className={`h-5 w-5 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-[var(--color-brand-orange)]' : 'text-[var(--color-ink-muted)]'
          }`}
          aria-hidden="true"
        />
      </button>

      <div id={`${id}-panel`} className="lgh-accordion-panel" data-open={open ? 'true' : 'false'}>
        <div className="lgh-accordion-inner">
          <div className="border-t border-[var(--color-divider)] px-5 pb-5 pt-4">{children}</div>
        </div>
      </div>
    </section>
  );
}
