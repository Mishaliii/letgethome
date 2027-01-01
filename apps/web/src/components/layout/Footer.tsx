'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isPortalAppRoute } from '../../lib/portal-routes';
import { useSupport } from '../support/SupportContext';

const FOOTER_COLUMNS = [
  {
    title: 'POPULAR SEARCHES',
    links: [
      { label: 'Hourly stays in Kochi', href: '/stays?q=Kochi&type=HOURLY' },
      { label: 'Couple friendly stays', href: '/collections' },
      { label: 'Stays with parking', href: '/stays?amenities=parking' },
      { label: 'Pool stays', href: '/stays?amenities=pool' },
    ],
  },
  {
    title: 'POPULAR AREAS',
    links: [
      { label: 'Marine Drive', href: '/stays?q=Marine+Drive' },
      { label: 'Fort Kochi', href: '/stays?q=Fort+Kochi' },
      { label: 'Kovalam', href: '/stays?q=Kovalam' },
      { label: 'Ashtamudi Lake', href: '/stays?q=Ashtamudi' },
    ],
  },
  {
    title: 'TRENDING AREAS',
    links: [
      { label: 'Vazhuthacaud', href: '/stays?q=Trivandrum' },
      { label: 'Panangad', href: '/stays?q=Kochi' },
      { label: 'Varkala', href: '/stays?q=Trivandrum' },
      { label: 'Technopark area', href: '/stays?q=Trivandrum' },
    ],
  },
  {
    title: 'TRENDING SEARCHES',
    links: [
      { label: 'Daily stays near the beach', href: '/stays?type=DAILY' },
      { label: 'Business stays', href: '/stays?type=HOURLY' },
      { label: 'Lake view rooms', href: '/stays?q=Kollam' },
      { label: 'Villas for groups', href: '/stays?propertyType=VILLA' },
    ],
  },
];

export function Footer() {
  const pathname = usePathname() || '/';
  const { openCallbackModal } = useSupport();

  if (isPortalAppRoute(pathname)) {
    return null;
  }

  return (
    <footer className="border-t border-[var(--color-divider)] bg-[var(--color-footer-grey)] text-[var(--color-ink)]">
      <div className="lgh-container pt-10 pb-24">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title}>
              <h3 className="mb-3 text-xs font-bold tracking-wide text-[var(--color-ink)]">
                {col.title}
              </h3>
              <ul className="space-y-2">
                {col.links.map((item) => (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-brand-orange)]"
                    >
                      {item.label}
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
              <Link href="/owner" className="hover:text-[var(--color-brand-orange)]">List your property</Link>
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
