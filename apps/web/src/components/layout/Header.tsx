'use client';

import { MapPin, Menu, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

const NAV_LINKS = [
  { href: '/#featured', label: 'Stays' },
  { href: '/#search-bar', label: 'Hourly' },
  { href: '/#search-bar', label: 'Daily' },
  { href: '/#explore', label: 'Collections' },
  { href: '/#owner-cta', label: 'List your property' },
];

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-divider)] bg-white">
      <div className="lgh-container flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex shrink-0 items-center" aria-label="Let Get Home">
          <img
            src="/brand/logo.jpeg"
            alt="Let Get Home"
            className="h-10 w-auto object-contain"
          />
        </Link>

        <nav className="hidden items-center gap-7 lg:flex" aria-label="Primary navigation">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="text-sm font-medium text-[var(--color-ink)] transition-colors hover:text-[var(--color-brand-orange)]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <Link
            href="/#our-cities"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--color-input-border)] px-3.5 py-2 text-sm font-medium text-[var(--color-ink)] hover:border-[var(--color-brand-orange)]"
          >
            <MapPin className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
            <span>Kochi</span>
          </Link>

          <Link
            href="/#callback"
            className="hidden min-h-[44px] items-center rounded-lg bg-[var(--color-brand-orange)] px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-95 sm:inline-flex"
          >
            Sign in
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--color-input-border)] text-[var(--color-ink)] lg:hidden"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          className="border-t border-[var(--color-divider)] bg-white px-4 py-3 lg:hidden"
          aria-label="Mobile navigation"
        >
          <div className="flex flex-col gap-2">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-2 text-sm font-medium text-[var(--color-ink)] hover:bg-[var(--color-cream-page)]"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
