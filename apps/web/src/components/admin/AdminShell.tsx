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
  ShieldCheck,
  Users,
} from 'lucide-react';
import { notFound, usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useAuth } from '../../lib/auth-store';
import { ForceChangePasswordForm } from '../auth/ForceChangePasswordForm';
import { PortalAppShell } from '../layout/PortalAppShell';
import { AdminIdleGuard } from './AdminIdleGuard';

const ADMIN_TABS = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/approvals', label: 'Approvals', icon: CheckCircle2 },
  { href: '/admin/bookings', label: 'Bookings', icon: CalendarCheck },
  { href: '/admin/payouts', label: 'Payouts', icon: CreditCard },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/team', label: 'Admin Team', icon: ShieldCheck },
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
  const pathname = usePathname() || '/admin';
  const { user, authReady, sessionExpired, signOut } = useAuth();

  if (authReady && !sessionExpired && (!user || user.role !== 'ADMIN')) {
    notFound();
  }

  const headerBar = (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] px-5 py-3.5">
      <div className="flex items-center gap-3">
        <img src="/brand/logo.png" alt="Let Get Home" className="h-9 w-auto object-contain" />
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-brand-orange)]">
            Operations Admin Panel
          </p>
          <h1 className="text-xl font-extrabold text-[var(--color-ink)] sm:text-2xl">{title}</h1>
        </div>
      </div>
      {user && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-white px-3.5 py-1 text-xs font-bold text-[var(--color-ink)]">
            Admin: {user.name} ({user.email})
            {user.isDemo && (
              <span
                data-testid="demo-admin-badge"
                className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-900"
              >
                Demo
              </span>
            )}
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
      )}
    </div>
  );

  return (
    <>
      {user?.role === 'ADMIN' && <AdminIdleGuard />}
      <PortalAppShell
        headerBar={headerBar}
        subtitle={subtitle}
        navLabel="Admin navigation"
        navItems={ADMIN_TABS}
        isLoading={!authReady}
        sessionExpired={sessionExpired}
        signInHref={`/signin?role=admin&redirect=${encodeURIComponent(pathname)}`}
        forceFullContent={
          user?.mustChangePassword ? (
            <div className="mx-auto max-w-md rounded-2xl border border-[var(--color-card-border)] bg-white p-6 sm:p-8">
              <ForceChangePasswordForm />
            </div>
          ) : undefined
        }
      >
        {children}
      </PortalAppShell>
    </>
  );
}
