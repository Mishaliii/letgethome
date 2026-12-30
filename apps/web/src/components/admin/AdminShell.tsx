'use client';

import {
  Activity,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Megaphone,
  Settings,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { notFound, usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useAuth } from '../../lib/auth-store';
import { ForceChangePasswordForm } from '../auth/ForceChangePasswordForm';
import { AdminIdleGuard } from './AdminIdleGuard';

const ADMIN_TABS = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/approvals', label: 'Approvals', icon: CheckCircle2 },
  { href: '/admin/bookings', label: 'Bookings', icon: CalendarCheck },
  { href: '/admin/payouts', label: 'Payouts', icon: CreditCard },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/marketing', label: 'Marketing', icon: Megaphone },
  { href: '/admin/support', label: 'Support', icon: LifeBuoy },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
  { href: '/admin/system', label: 'System Status', icon: Activity },
];

export function AdminShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { user, authReady, signOut } = useAuth();

  if (!authReady) {
    return null;
  }

  if (!user || user.role !== 'ADMIN') {
    notFound();
  }

  return (
    <section className="lgh-container py-8 sm:py-10">
      <AdminIdleGuard />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] px-5 py-4">
        <div className="flex items-center gap-3">
          <img src="/brand/logo.png" alt="Let Get Home" className="h-9 w-auto object-contain" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-brand-orange)]">
              Operations Admin Panel
            </p>
            <h1 className="text-xl font-extrabold text-[var(--color-ink)] sm:text-2xl">{title}</h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-white px-3.5 py-1 text-xs font-bold text-[var(--color-ink)]">
            Admin: {user.name} ({user.email})
          </span>
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs font-semibold text-[var(--color-ink)] hover:border-[var(--color-brand-orange)]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {subtitle && <p className="mb-5 text-sm text-[var(--color-ink-muted)]">{subtitle}</p>}

      {user.mustChangePassword ? (
        <div className="mx-auto max-w-md rounded-2xl border border-[var(--color-card-border)] bg-white p-6 sm:p-8">
          <ForceChangePasswordForm />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
          <aside className="lg:sticky lg:top-20 lg:col-span-1 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto overscroll-y-contain">
            <nav aria-label="Admin navigation" className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
              {ADMIN_TABS.map((t) => {
                const Icon = t.icon;
                const active = pathname === t.href;
                return (
                  <Link
                    key={t.href}
                    href={t.href}
                    className={`lgh-interactive flex min-h-[42px] shrink-0 items-center gap-2.5 rounded-xl border px-3.5 text-sm font-semibold ${
                      active
                        ? 'border-[var(--color-brand-orange)] bg-[var(--color-cream-page)] text-[var(--color-brand-orange)]'
                        : 'border-[var(--color-card-border)] bg-white text-[var(--color-ink)] hover:bg-[var(--color-cream-page)]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>
          <div className="lg:col-span-3">{children}</div>
        </div>
      )}
    </section>
  );
}
