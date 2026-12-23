'use client';

import type { AdminUserListItem } from '@letgethome/types';
import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '../../../components/admin/AdminShell';
import { fetchAdminUsers, setAdminUserStatus } from '../../../lib/admin-api';
import { useAuth } from '../../../lib/auth-store';

export default function AdminUsersPage() {
  const { accessToken, user } = useAuth();
  const [users, setUsers] = useState<AdminUserListItem[]>([]);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!accessToken || user?.role !== 'ADMIN') return;
    try {
      setUsers(await fetchAdminUsers(accessToken));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users.');
    }
  }, [accessToken, user?.role]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function toggleStatus(u: AdminUserListItem) {
    if (!accessToken) return;
    setError('');
    setMsg('');
    try {
      await setAdminUserStatus(u.id, !u.isActive, accessToken);
      setMsg(`${u.email} ${!u.isActive ? 'activated' : 'suspended'}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update user status.');
    }
  }

  return (
    <AdminShell title="Users directory" subtitle="View guest, owner, and admin accounts and toggle access.">
      <div className="space-y-4">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}
        {msg && <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{msg}</div>}

        <div className="space-y-2.5">
          {users.map((u) => (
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
              {u.role !== 'ADMIN' && (
                <button
                  type="button"
                  onClick={() => void toggleStatus(u)}
                  className={`min-h-[36px] rounded-lg border px-3 font-semibold ${
                    u.isActive ? 'border-red-300 text-red-700' : 'border-emerald-600 text-emerald-700'
                  }`}
                >
                  {u.isActive ? 'Suspend' : 'Activate'}
                </button>
              )}
            </article>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
