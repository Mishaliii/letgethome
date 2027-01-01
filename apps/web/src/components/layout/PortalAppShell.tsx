'use client';

import type { LucideIcon } from 'lucide-react';
import { Lock } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLayoutEffect, useRef, type ReactNode } from 'react';

export interface PortalNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  locked?: boolean;
  lockReason?: string;
}

export function PortalContentSkeleton() {
  return (
    <div
      data-testid="portal-content-skeleton"
      aria-busy="true"
      aria-label="Loading panel content"
      className="space-y-4"
    >
      <div className="h-12 animate-pulse rounded-xl bg-[var(--color-cream-page)]" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <div key={n} className="h-24 animate-pulse rounded-xl bg-[var(--color-cream-page)]" />
        ))}
      </div>
      <div className="h-48 animate-pulse rounded-xl bg-[var(--color-cream-page)]" />
      <div className="h-48 animate-pulse rounded-xl bg-[var(--color-cream-page)]" />
    </div>
  );
}

export function PortalSessionExpiredPanel({ signInHref }: { signInHref: string }) {
  return (
    <div
      data-testid="session-expired-panel"
      role="alert"
      className="rounded-xl border border-amber-300 bg-[var(--color-offer-fill)] p-6 text-[var(--color-ink)]"
    >
      <h2 className="text-lg font-extrabold">Session expired, sign in again</h2>
      <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
        Your sign-in session is no longer active. Sign in again to continue where you left off.
      </p>
      <Link
        href={signInHref}
        className="mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-bold text-white"
      >
        Sign in again
      </Link>
    </div>
  );
}

export function PortalAppShell({
  headerBar,
  subtitle,
  bannerSlot,
  navLabel,
  navItems,
  isLoading = false,
  sessionExpired = false,
  signInHref = '/signin',
  forceFullContent,
  children,
}: {
  headerBar: ReactNode;
  subtitle?: string;
  bannerSlot?: ReactNode;
  navLabel: string;
  navItems: PortalNavItem[];
  isLoading?: boolean;
  sessionExpired?: boolean;
  signInHref?: string;
  forceFullContent?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname() || '/';
  const contentRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
  }, [pathname]);

  return (
    <section className="lg:h-[calc(100vh-65px)] lg:overflow-hidden">
      <div className="lgh-container py-5 lg:flex lg:h-full lg:flex-col lg:py-6">
        <div className="shrink-0">
          {headerBar}
          {subtitle && <p className="mb-3 text-sm text-[var(--color-ink-muted)]">{subtitle}</p>}
          {bannerSlot}
        </div>

        {forceFullContent ? (
          <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">{forceFullContent}</div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:min-h-0 lg:flex-1 lg:grid-cols-[240px_1fr]">
            <aside
              data-testid="portal-left-rail"
              aria-label={navLabel}
              className="lg:h-full lg:overflow-y-auto overscroll-y-contain"
            >
              <nav aria-label={navLabel} className="flex flex-row gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
                {navItems.map((tab) => {
                  const Icon = tab.icon;
                  const active =
                    pathname === tab.href ||
                    (tab.href !== '/admin' &&
                      tab.href !== '/owner' &&
                      tab.href !== '/account' &&
                      pathname.startsWith(`${tab.href}/`));
                  if (tab.locked) {
                    return (
                      <div
                        key={tab.href}
                        aria-disabled="true"
                        title={`${tab.label} is locked (${tab.lockReason ?? 'Locked'})`}
                        className="inline-flex min-h-[44px] shrink-0 cursor-not-allowed items-center justify-between gap-2 rounded-lg border border-dashed border-[var(--color-card-border)] bg-[var(--color-cream-page)]/60 px-3.5 text-sm font-medium text-[var(--color-ink-muted)]"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Icon className="h-4 w-4 shrink-0 opacity-60" aria-hidden="true" />
                          <span>{tab.label}</span>
                        </span>
                        {tab.lockReason && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            {tab.lockReason}
                          </span>
                        )}
                      </div>
                    );
                  }
                  return (
                    <Link
                      key={tab.href}
                      href={tab.href}
                      scroll={false}
                      className={`lgh-interactive inline-flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-xl border px-3.5 text-sm font-semibold transition-colors ${
                        active
                          ? 'border-[var(--color-brand-orange)] bg-[var(--color-cream-chip)] text-[var(--color-brand-orange)]'
                          : 'border-[var(--color-card-border)] bg-white text-[var(--color-ink)] hover:bg-[var(--color-cream-page)]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{tab.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </aside>

            <div
              ref={contentRef}
              data-testid="portal-content-scroll"
              className="min-w-0 lg:h-full lg:overflow-y-auto overscroll-y-contain lg:pr-1 lg:pb-6"
            >
              {isLoading ? (
                <PortalContentSkeleton />
              ) : sessionExpired ? (
                <PortalSessionExpiredPanel signInHref={signInHref} />
              ) : (
                children
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
