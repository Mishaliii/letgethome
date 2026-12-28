'use client';

import { MapPin, Menu, UserRound, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '../../lib/auth-store';

const NAV_LINKS = [
  { href: '/stays', label: 'Stays' },
  { href: '/offers', label: 'Offers' },
  { href: '/collections', label: 'Collections' },
  { href: '/gift-cards', label: 'Gift cards' },
  { href: '/help', label: 'Help' },
];

export function Header() {
  const pathname = usePathname() || '/';
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signInHref, setSignInHref] = useState('/signin');
  const { user, signOut } = useAuth();

  useEffect(() => {
    if (pathname === '/' || pathname === '/signin') {
      setSignInHref('/signin');
      return;
    }
    const qs = typeof window !== 'undefined' ? window.location.search : '';
    setSignInHref(`/signin?redirect=${encodeURIComponent(`${pathname}${qs}`)}`);
  }, [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-divider)] bg-white">
      <div className="lgh-container flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex shrink-0 items-center" aria-label="Let Get Home">
          <img
            src="/brand/logo.png"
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
            href="/stays?q=Kochi"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--color-input-border)] px-3.5 py-2 text-sm font-medium text-[var(--color-ink)] hover:border-[var(--color-brand-orange)]"
          >
            <MapPin className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
            <span>Kochi</span>
          </Link>

          <Link
            href="/owner"
            className="hidden min-h-[44px] items-center px-2 text-sm font-medium text-[var(--color-ink)] hover:text-[var(--color-brand-orange)] xl:inline-flex"
          >
            List your property
          </Link>

          {user ? (
            <div className="hidden items-center gap-2 sm:inline-flex">
              <Link
                href="/bookings"
                className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--color-input-border)] px-3 py-2 text-sm font-medium text-[var(--color-ink)] hover:border-[var(--color-brand-orange)]"
              >
                My bookings
              </Link>
              <Link
                href={user.role === 'ADMIN' ? '/admin' : user.role === 'OWNER' ? '/owner' : '/account'}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--color-brand-orange)] px-3.5 py-2 text-sm font-semibold text-white hover:opacity-95"
              >
                <UserRound className="h-4 w-4" aria-hidden="true" />
                <span>{user.name.split(' ')[0] || 'Account'}</span>
              </Link>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--color-input-border)] px-3 py-2 text-sm font-medium text-[var(--color-ink)] hover:border-[var(--color-brand-orange)]"
              >
                Sign out
              </button>
            </div>
          ) : (
            <Link
              href={signInHref}
              className="hidden min-h-[44px] items-center rounded-lg bg-[var(--color-brand-orange)] px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-95 sm:inline-flex"
            >
              Sign in
            </Link>
          )}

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
            <Link
              href="/owner"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-lg px-2 text-sm font-medium text-[var(--color-ink)] hover:bg-[var(--color-cream-page)]"
            >
              List your property
            </Link>
            {user ? (
              <>
                <Link
                  href="/bookings"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center rounded-lg px-2 text-sm font-medium text-[var(--color-ink)] hover:bg-[var(--color-cream-page)]"
                >
                  My bookings
                </Link>
                <Link
                  href="/account"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center rounded-lg px-2 text-sm font-semibold text-[var(--color-brand-orange)] hover:bg-[var(--color-cream-page)]"
                >
                  Account &amp; Rewards
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void signOut();
                  }}
                  className="flex min-h-[44px] items-center rounded-lg px-2 text-left text-sm font-medium text-[var(--color-ink-muted)] hover:bg-[var(--color-cream-page)]"
                >
                  Sign out
                </button>
              </>
            ) : (
              <Link
                href={signInHref}
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-2 text-sm font-semibold text-[var(--color-brand-orange)] hover:bg-[var(--color-cream-page)]"
              >
                Sign in
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
