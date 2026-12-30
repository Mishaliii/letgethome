'use client';

import type { AdminSystemStatusResponse } from '@letgethome/types';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AdminShell } from '../../../components/admin/AdminShell';
import { fetchAdminSystemStatus } from '../../../lib/admin-control-api';
import { useAuth } from '../../../lib/auth-store';

export default function AdminSystemStatusPage() {
  const { accessToken, user } = useAuth();
  const [status, setStatus] = useState<AdminSystemStatusResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!accessToken || user?.role !== 'ADMIN') return;
    fetchAdminSystemStatus(accessToken)
      .then(setStatus)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load system status.'));
  }, [accessToken, user?.role]);

  return (
    <AdminShell title="System status" subtitle="Runtime security settings, email configuration, and file upload readiness.">
      <div className="space-y-5">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
            {error}
          </div>
        )}

        {status && !status.adminRequireOtp && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border-2 border-red-600 bg-red-50 p-5 text-red-900"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
            <div>
              <p className="text-sm font-extrabold text-red-800">
                SECURITY WARNING: ADMIN_REQUIRE_OTP is disabled (false)
              </p>
              <p className="mt-1 text-xs text-red-800">
                Admin accounts can sign in with password alone without a second-factor OTP. Set{' '}
                <code>ADMIN_REQUIRE_OTP=true</code> in production or configure <code>ADMIN_OTP_EMAIL</code>.
              </p>
            </div>
          </div>
        )}

        {status && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className={`rounded-xl border p-5 ${status.adminRequireOtp ? 'border-emerald-200 bg-white' : 'border-red-500 bg-red-50'}`}>
              <p className="text-xs font-semibold uppercase text-[var(--color-ink-muted)]">Admin login 2FA (ADMIN_REQUIRE_OTP)</p>
              <p className={`mt-1 flex items-center gap-1.5 text-base font-extrabold ${status.adminRequireOtp ? 'text-emerald-700' : 'text-red-700'}`}>
                {status.adminRequireOtp ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Required (true)</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    <span>Disabled (false)</span>
                  </>
                )}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-5">
              <p className="text-xs font-semibold uppercase text-[var(--color-ink-muted)]">Admin OTP override inbox</p>
              <p className="mt-1 text-base font-extrabold text-[var(--color-ink)]">
                {status.adminOtpEmailConfigured ? 'ADMIN_OTP_EMAIL configured' : 'Uses admin login email'}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-5">
              <p className="text-xs font-semibold uppercase text-[var(--color-ink-muted)]">Active mail provider</p>
              <p className="mt-1 text-base font-extrabold uppercase text-[var(--color-ink)]">
                {status.mailProvider}
              </p>
              <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                Admin alerts: {status.adminAlertEmailConfigured ? 'Configured' : 'Skipped (ADMIN_ALERT_EMAIL empty)'}
              </p>
            </div>

            <div className={`rounded-xl border p-5 ${status.storageWritable ? 'border-[var(--color-card-border)] bg-white' : 'border-amber-400 bg-amber-50'}`}>
              <p className="text-xs font-semibold uppercase text-[var(--color-ink-muted)]">Storage provider ({status.storageProvider})</p>
              <p className="mt-1 text-base font-extrabold text-[var(--color-ink)]">
                {status.storageWritable ? 'Ready & writable' : 'Not configured / read-only'}
              </p>
              <p className="mt-1 text-xs text-[var(--color-ink-muted)]">Environment: {status.nodeEnv}</p>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
