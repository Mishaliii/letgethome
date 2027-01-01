'use client';

import type { AdminUserDetailResponse, AdminUserListItem, UserRole } from '@letgethome/types';
import { Download } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '../../../components/admin/AdminShell';
import { AdminUserDetailModal } from '../../../components/admin/AdminUserDetailModal';
import { ConfirmActionModal, type ConfirmActionConfig } from '../../../components/admin/ConfirmActionModal';
import { setAdminUserStatus } from '../../../lib/admin-api';
import {
  fetchAdminUserDetail,
  fetchAdminUsersFiltered,
  revokeAdminUserSessions,
  setAdminUserRole,
} from '../../../lib/admin-control-api';
import { unlockAdminUserLogin } from '../../../lib/admin-team-api';
import { downloadCsvFile } from '../../../lib/admin-csv';
import { useAuth } from '../../../lib/auth-store';

export default function AdminUsersPage() {
  const { accessToken, user } = useAuth();
  const [users, setUsers] = useState<AdminUserListItem[]>([]);
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [detail, setDetail] = useState<AdminUserDetailResponse | null>(null);
  const [confirmCfg, setConfirmCfg] = useState<ConfirmActionConfig | null>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(
    async (filters?: { q?: string; role?: string; isActive?: string }) => {
      if (!accessToken || user?.role !== 'ADMIN') return;
      try {
        const list = await fetchAdminUsersFiltered(
          filters ?? { q, role: roleFilter, isActive: statusFilter },
          accessToken,
        );
        setUsers(list);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load users.');
      }
    },
    [accessToken, q, roleFilter, statusFilter, user?.role],
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function inspectUser(userId: string) {
    if (!accessToken) return;
    setError('');
    try {
      setDetail(await fetchAdminUserDetail(userId, accessToken));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load user details.');
    }
  }

  async function handleToggleStatus(targetId: string, nextActive: boolean, _reason?: string) {
    if (!accessToken) return;
    await setAdminUserStatus(targetId, nextActive, accessToken);
    setMsg(`User ${nextActive ? 'reactivated' : 'suspended and signed out'}.`);
    await loadData();
    if (detail?.id === targetId) {
      setDetail(await fetchAdminUserDetail(targetId, accessToken));
    }
  }

  async function handleRevokeSessions(targetId: string, reason?: string) {
    if (!accessToken) return;
    const res = await revokeAdminUserSessions(targetId, reason, accessToken);
    setMsg(`Signed out user (${res.revokedCount} session token(s) revoked).`);
    if (detail?.id === targetId) {
      setDetail(await fetchAdminUserDetail(targetId, accessToken));
    }
  }

  async function handleRoleChange(targetId: string, role: UserRole, reason?: string) {
    if (!accessToken) return;
    await setAdminUserRole(targetId, role, reason, accessToken);
    setMsg(`Updated user role to ${role}.`);
    await loadData();
    if (detail?.id === targetId) {
      setDetail(await fetchAdminUserDetail(targetId, accessToken));
    }
  }

  async function handleUnlockLogin(targetId: string) {
    if (!accessToken) return;
    setError('');
    setMsg('');
    try {
      const res = await unlockAdminUserLogin(targetId, accessToken);
      setMsg(`Sign-in lockout cleared for ${res.email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to clear sign-in lockout.');
    }
  }

  function exportCsv() {
    downloadCsvFile(
      'letgethome-users.csv',
      ['Name', 'Email', 'Phone', 'Role', 'Status', 'OwnerStatus', 'CreatedAt'],
      users.map((u) => [
        u.name,
        u.email,
        u.phone ?? '',
        u.role,
        u.isActive ? 'Active' : 'Suspended',
        u.ownerProfile?.status ?? '',
        u.createdAt,
      ]),
    );
  }

  return (
    <AdminShell title="Users directory" subtitle="Search guest, owner, and admin accounts, inspect details, or force sign-out.">
      <div className="space-y-4">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}
        {msg && <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{msg}</div>}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadData({ q, role: roleFilter, isActive: statusFilter });
          }}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-3"
        >
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, email or phone"
            className="min-h-[38px] flex-1 rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs"
          />
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="min-h-[38px] rounded-lg border border-[var(--color-input-border)] bg-white px-2.5 text-xs"
          >
            <option value="">All roles</option>
            <option value="GUEST">GUEST</option>
            <option value="OWNER">OWNER</option>
            <option value="ADMIN">ADMIN</option>
          </select>
          <select
            aria-label="Filter by account status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-[38px] rounded-lg border border-[var(--color-input-border)] bg-white px-2.5 text-xs"
          >
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Suspended</option>
          </select>
          <button type="submit" className="min-h-[38px] rounded-lg bg-[var(--color-dark-panel)] px-3.5 text-xs font-bold text-white">
            Filter
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>CSV</span>
          </button>
        </form>

        <div className="space-y-2.5">
          {users.length === 0 ? (
            <p className="rounded-xl border border-[var(--color-card-border)] bg-white p-5 text-sm text-[var(--color-ink-muted)]">
              No users matched your search filters.
            </p>
          ) : (
            users.map((u) => (
              <article key={u.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-card-border)] bg-white p-4 text-xs">
                <div>
                  <p className="font-bold text-[var(--color-ink)]">
                    {u.name} · {u.email}
                  </p>
                  <p className="text-[var(--color-ink-muted)]">
                    Role: {u.role} · Status: {u.isActive ? 'Active' : 'Suspended'}
                    {u.ownerProfile ? ` · Owner: ${u.ownerProfile.status}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void inspectUser(u.id)}
                    className="min-h-[36px] rounded-lg border border-[var(--color-input-border)] px-3 font-semibold"
                  >
                    View details
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleUnlockLogin(u.id)}
                    className="min-h-[36px] rounded-lg border border-amber-400 bg-amber-50 px-3 font-semibold text-amber-900"
                  >
                    Unlock sign-in
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmCfg({
                        title: u.isActive ? 'Suspend user account' : 'Reactivate user account',
                        description: u.isActive
                          ? `Suspend ${u.email} and revoke their active refresh tokens immediately?`
                          : `Reactivate access for ${u.email}?`,
                        confirmLabel: u.isActive ? 'Suspend' : 'Reactivate',
                        tone: u.isActive ? 'danger' : 'primary',
                        requireReason: u.isActive,
                        onConfirm: (reason) => handleToggleStatus(u.id, !u.isActive, reason),
                      })
                    }
                    className={`min-h-[36px] rounded-lg border px-3 font-semibold ${
                      u.isActive ? 'border-red-300 text-red-700' : 'border-emerald-600 text-emerald-700'
                    }`}
                  >
                    {u.isActive ? 'Suspend' : 'Activate'}
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </div>

      <AdminUserDetailModal
        detail={detail}
        onClose={() => setDetail(null)}
        onConfirmAction={(cfg) => setConfirmCfg(cfg)}
        onToggleStatus={handleToggleStatus}
        onRevokeSessions={handleRevokeSessions}
        onRoleChange={handleRoleChange}
      />

      <ConfirmActionModal config={confirmCfg} onClose={() => setConfirmCfg(null)} />
    </AdminShell>
  );
}
