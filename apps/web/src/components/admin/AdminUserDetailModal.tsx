'use client';

import type { AdminUserDetailResponse, UserRole } from '@letgethome/types';
import { X } from 'lucide-react';
import { useEffect } from 'react';
import type { ConfirmActionConfig } from './ConfirmActionModal';

export function AdminUserDetailModal({
  detail,
  onClose,
  onConfirmAction,
  onToggleStatus,
  onRevokeSessions,
  onRoleChange,
}: {
  detail: AdminUserDetailResponse | null;
  onClose: () => void;
  onConfirmAction: (cfg: ConfirmActionConfig) => void;
  onToggleStatus: (userId: string, nextActive: boolean, reason?: string) => Promise<void>;
  onRevokeSessions: (userId: string, reason?: string) => Promise<void>;
  onRoleChange: (userId: string, nextRole: UserRole, reason?: string) => Promise<void>;
}) {
  useEffect(() => {
    if (!detail) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detail, onClose]);

  if (!detail) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-detail-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--color-card-border)] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase text-[var(--color-brand-orange)]">User account</p>
            <h2 id="user-detail-title" className="text-lg font-extrabold text-[var(--color-ink)]">
              {detail.name} ({detail.email})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close user details"
            className="rounded-lg p-1.5 text-[var(--color-ink-muted)] hover:bg-[var(--color-cream-page)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[var(--color-cream-page)] p-4 text-xs sm:grid-cols-3">
          <div>
            <dt className="text-[var(--color-ink-muted)]">Role</dt>
            <dd className="font-bold">{detail.role}</dd>
          </div>
          <div>
            <dt className="text-[var(--color-ink-muted)]">Status</dt>
            <dd className="font-bold">{detail.isActive ? 'Active' : 'Suspended'}</dd>
          </div>
          <div>
            <dt className="text-[var(--color-ink-muted)]">Phone</dt>
            <dd className="font-bold">{detail.phone || '—'}</dd>
          </div>
          <div>
            <dt className="text-[var(--color-ink-muted)]">Wallet balance</dt>
            <dd className="font-bold">₹{(detail.walletBalancePaise / 100).toFixed(0)}</dd>
          </div>
          <div>
            <dt className="text-[var(--color-ink-muted)]">Active sessions</dt>
            <dd className="font-bold">{detail.activeSessionCount}</dd>
          </div>
          <div>
            <dt className="text-[var(--color-ink-muted)]">Total bookings</dt>
            <dd className="font-bold">{detail.bookingsCount}</dd>
          </div>
        </dl>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              onConfirmAction({
                title: 'Force sign-out',
                description: `Revoke all active refresh sessions for ${detail.email}? They will need to sign in again.`,
                confirmLabel: 'Revoke sessions',
                requireReason: true,
                onConfirm: (reason) => onRevokeSessions(detail.id, reason),
              })
            }
            className="min-h-[36px] rounded-lg border border-amber-400 bg-amber-50 px-3 text-xs font-bold text-amber-900"
          >
            Force sign-out ({detail.activeSessionCount})
          </button>

          <button
            type="button"
            onClick={() =>
              onConfirmAction({
                title: detail.isActive ? 'Suspend user account' : 'Reactivate user account',
                description: detail.isActive
                  ? `Suspend ${detail.email} and revoke active sessions immediately?`
                  : `Restore access for ${detail.email}?`,
                confirmLabel: detail.isActive ? 'Suspend user' : 'Reactivate user',
                tone: detail.isActive ? 'danger' : 'primary',
                requireReason: true,
                onConfirm: (reason) => onToggleStatus(detail.id, !detail.isActive, reason),
              })
            }
            className={`min-h-[36px] rounded-lg border px-3 text-xs font-bold ${
              detail.isActive ? 'border-red-300 text-red-700' : 'border-emerald-600 text-emerald-700'
            }`}
          >
            {detail.isActive ? 'Suspend user' : 'Reactivate user'}
          </button>

          {(['GUEST', 'OWNER', 'ADMIN'] as UserRole[]).map(
            (r) =>
              r !== detail.role && (
                <button
                  key={r}
                  type="button"
                  onClick={() =>
                    onConfirmAction({
                      title: `Change role to ${r}`,
                      description: `Change ${detail.email} role from ${detail.role} to ${r} and revoke sessions?`,
                      confirmLabel: `Set ${r}`,
                      tone: 'danger',
                      requireReason: true,
                      onConfirm: (reason) => onRoleChange(detail.id, r, reason),
                    })
                  }
                  className="min-h-[36px] rounded-lg border border-[var(--color-input-border)] px-3 text-xs font-semibold"
                >
                  Make {r}
                </button>
              ),
          )}
        </div>

        <div className="mt-5 space-y-2">
          <h3 className="text-xs font-bold uppercase text-[var(--color-ink-muted)]">Recent bookings</h3>
          {detail.recentBookings.length === 0 ? (
            <p className="text-xs text-[var(--color-ink-muted)]">No bookings for this user yet.</p>
          ) : (
            detail.recentBookings.map((b) => (
              <div key={b.id} className="flex items-center justify-between rounded-lg bg-[var(--color-cream-page)] px-3 py-2 text-xs">
                <span><strong>{b.referenceCode}</strong> · {b.propertyName}</span>
                <span>{b.status} · ₹{Math.round(b.totalAmountPaise / 100)}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
