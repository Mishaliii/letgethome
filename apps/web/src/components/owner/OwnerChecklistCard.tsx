'use client';

import type { OwnerChecklistItem } from '@letgethome/types';
import { CheckCircle2, Circle } from 'lucide-react';
import Link from 'next/link';

export function OwnerChecklistCard({ items }: { items: OwnerChecklistItem[] }) {
  const doneCount = items.filter((i) => i.done).length;
  const pct = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;

  return (
    <section aria-label="Getting started checklist" className="rounded-xl border border-[var(--color-card-border)] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold text-[var(--color-ink)]">Getting started</h2>
          <p className="text-xs text-[var(--color-ink-muted)]">
            {doneCount} of {items.length} setup steps completed ({pct}%)
          </p>
        </div>
        <div className="h-2 w-36 overflow-hidden rounded-full bg-[var(--color-cream-page)]" aria-hidden="true">
          <div className="h-full bg-[var(--color-brand-orange)] transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <ul className="mt-4 space-y-2.5">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-divider)] px-3.5 py-2.5 text-sm"
          >
            <div className="flex items-center gap-2.5">
              {item.done ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              ) : (
                <Circle className="h-4 w-4 shrink-0 text-[var(--color-ink-muted)]" aria-hidden="true" />
              )}
              <span className={item.done ? 'font-medium text-[var(--color-ink-muted)] line-through' : 'font-semibold text-[var(--color-ink)]'}>
                {item.label}
              </span>
            </div>
            {!item.done && (
              <Link href={item.href} className="text-xs font-bold text-[var(--color-brand-orange)] hover:underline">
                {item.ctaLabel}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
