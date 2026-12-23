'use client';

import Link from 'next/link';
import { useSupport } from '../support/SupportContext';

const FOOTER_COLUMNS = [
  {
    title: 'POPULAR SEARCHES',
    links: ['Hourly stays in Kochi', 'Couple friendly stays', 'Stays with parking', 'Pool stays'],
  },
  {
    title: 'POPULAR AREAS',
    links: ['Marine Drive', 'Fort Kochi', 'Kovalam', 'Ashtamudi Lake'],
  },
  {
    title: 'TRENDING AREAS',
    links: ['Vazhuthacaud', 'Panangad', 'Varkala', 'Technopark area'],
  },
  {
    title: 'TRENDING SEARCHES',
    links: ['Daily stays near the beach', 'Business stays', 'Lake view rooms', 'Villas for groups'],
  },
];

export function Footer() {
  const { openCallbackModal } = useSupport();

  return (
    <footer className="border-t border-[var(--color-divider)] bg-[var(--color-footer-grey)] text-[var(--color-ink)]">
      <div className="lgh-container py-10">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title}>
              <h3 className="mb-3 text-xs font-bold tracking-wide text-[var(--color-ink)]">
                {col.title}
              </h3>
              <ul className="space-y-2">
                {col.links.map((label) => (
                  <li key={label}>
                    <Link
                      href="/#search-bar"
                      className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-brand-orange)]"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-[var(--color-input-border)] pt-6 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-6">
            <img
              src="/brand/logo.png"
              alt="Let Get Home"
              className="h-9 w-auto object-contain"
            />
            <div className="flex flex-wrap gap-4 text-sm text-[var(--color-ink-muted)]">
              <Link href="/#trust" className="hover:text-[var(--color-brand-orange)]">About us</Link>
              <button
                type="button"
                onClick={() => openCallbackModal({ source: 'FOOTER', topic: 'Footer callback request' })}
                className="text-left hover:text-[var(--color-brand-orange)]"
              >
                Request a callback
              </button>
              <Link href="/#owner-cta" className="hover:text-[var(--color-brand-orange)]">List your property</Link>
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm text-[var(--color-ink-muted)]">letgethome.com</p>
            <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">Sample photos for demo</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
