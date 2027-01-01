'use client';

import type { AdminTeamMemberItem } from '@letgethome/types';
import { Check, Copy, Plus, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AdminEmailChangeCard } from '../../../components/admin/AdminEmailChangeCard';
import { AdminShell } from '../../../components/admin/AdminShell';
import { ConfirmActionModal, type ConfirmActionConfig } from '../../../components/admin/ConfirmActionModal';
import {
  createAdminTeamMember,
  fetchAdminTeam,
  setAdminTeamMemberStatus,
} from '../../../lib/admin-team-api';
import { useAuth } from '../../../lib/auth-store';

export default function AdminTeamPage() {
  const { accessToken, user } = useAuth();
  const [team, setTeam] = useState<AdminTeamMemberItem[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [createdCreds, setCreatedCreds] = useState<{ email: string; tempPassword: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmCfg, setConfirmCfg] = useState<ConfirmActionConfig | null>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadTeam = useCallback(async () => {
    if (!accessToken || user?.role !== 'ADMIN') return;
    try {
      setTeam(await fetchAdminTeam(accessToken));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin team.');
    }
  }, [accessToken, user?.role]);

  useEffect(() => {
    void loadTeam();
  }, [loadTeam]);

  async function handleCreateAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    setError('');
    setMsg('');
    setCreatedCreds(null);
    setCopied(false);

    if (name.trim().length < 2) {
      setError('Admin name must be at least 2 characters.');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }

    setBusy(true);
    try {
      const res = await createAdminTeamMember({ name: name.trim(), email: email.trim() }, accessToken);
      setCreatedCreds({ email: res.admin.email, tempPassword: res.temporaryPassword });
      setName('');
      setEmail('');
      setMsg(`Created admin ${res.admin.email}. Share the temporary password once; they must change it on first sign-in.`);
      await loadTeam();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create admin.');
    } finally {
      setBusy(false);
    }
  }

  async function copyTempPassword() {
    if (!createdCreds) return;
    try {
      await navigator.clipboard.writeText(createdCreds.tempPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Clipboard copy failed; select and copy the password manually.');
    }
  }

  return (
    <AdminShell title="Admin Team" subtitle="Manage operations admins, generate temporary onboarding credentials, and update your own login email.">
      <div className="space-y-6">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}
        {msg && <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{msg}</div>}

        {createdCreds && (
          <div
            data-testid="admin-temp-password-box"
            className="rounded-xl border border-[#E8B36A] bg-[var(--color-offer-fill)] p-4 text-xs text-[var(--color-ink)]"
          >
            <p className="text-sm font-extrabold">Temporary password for {createdCreds.email} (shown once)</p>
            <p className="mt-1 text-[var(--color-ink-muted)]">
              Copy and share this securely. It cannot be retrieved again, and the new admin will be prompted to set a new password on first sign-in.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code
                data-testid="admin-temp-password-value"
                className="rounded-lg border border-[var(--color-input-border)] bg-white px-3 py-2 font-mono text-sm font-bold"
              >
                {createdCreds.tempPassword}
              </code>
              <button
                type="button"
                onClick={() => void copyTempPassword()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--color-dark-panel)] px-3.5 text-xs font-bold text-white"
              >
                {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{copied ? 'Copied' : 'Copy password'}</span>
              </button>
            </div>
          </div>
        )}

        <section className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-5">
          <h2 className="text-base font-bold text-[var(--color-ink)]">Create new admin</h2>
          <form noValidate onSubmit={handleCreateAdmin} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="team-new-name" className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">
                Full name
              </label>
              <input
                id="team-new-name"
                name="team-new-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Priya Ops"
                className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="team-new-email" className="mb-1 block text-xs font-semibold text-[var(--color-ink)]">
                Admin email
              </label>
              <input
                id="team-new-email"
                name="team-new-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="priya.admin@letgethome.com"
                className="min-h-[40px] w-full rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--color-brand-orange)] px-4 text-xs font-bold text-white disabled:opacity-60"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{busy ? 'Creating...' : 'Create admin'}</span>
              </button>
            </div>
          </form>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-bold text-[var(--color-ink)]">Admin accounts ({team.length})</h2>
          {team.map((member) => {
            const isSelf = member.id === user?.id;
            return (
              <article
                key={member.id}
                data-testid={`admin-team-row-${member.email}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-card-border)] bg-white p-4 text-xs"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
                    <span className="text-sm font-bold text-[var(--color-ink)]">{member.name}</span>
                    {isSelf && (
                      <span className="rounded-full bg-[var(--color-cream-chip)] px-2 py-0.5 text-[10px] font-bold text-[var(--color-brand-orange)]">
                        You
                      </span>
                    )}
                    {member.isDemo && (
                      <span
                        data-testid="demo-admin-badge"
                        className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900"
                      >
                        Demo
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        member.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {member.isActive ? 'Active' : 'Deactivated'}
                    </span>
                    {member.mustChangePassword && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                        Must change password
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[var(--color-ink-muted)]">
                    {member.email} · Active sessions: {member.activeSessionCount} · Joined {member.createdAt.slice(0, 10)}
                  </p>
                </div>

                <div>
                  <button
                    type="button"
                    disabled={isSelf}
                    title={isSelf ? 'You cannot deactivate your own account' : undefined}
                    onClick={() =>
                      setConfirmCfg({
                        title: member.isActive ? `Deactivate ${member.email}` : `Reactivate ${member.email}`,
                        description: member.isActive
                          ? 'Deactivating revokes their active refresh sessions and blocks admin sign-in.'
                          : 'Restore admin panel access for this account.',
                        confirmLabel: member.isActive ? 'Deactivate' : 'Reactivate',
                        tone: member.isActive ? 'danger' : 'primary',
                        requireReason: member.isActive,
                        onConfirm: async (reason) => {
                          if (!accessToken) return;
                          await setAdminTeamMemberStatus(member.id, !member.isActive, reason, accessToken);
                          setMsg(`${member.email} ${member.isActive ? 'deactivated' : 'reactivated'}.`);
                          await loadTeam();
                        },
                      })
                    }
                    className={`min-h-[36px] rounded-lg border px-3 font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
                      member.isActive ? 'border-red-300 text-red-700' : 'border-emerald-600 text-emerald-700'
                    }`}
                  >
                    {member.isActive ? 'Deactivate' : 'Reactivate'}
                  </button>
                </div>
              </article>
            );
          })}
        </section>

        <AdminEmailChangeCard
          onSuccess={(m) => {
            setError('');
            setMsg(m);
            void loadTeam();
          }}
          onError={(err) => {
            setMsg('');
            setError(err);
          }}
        />
      </div>

      <ConfirmActionModal config={confirmCfg} onClose={() => setConfirmCfg(null)} />
    </AdminShell>
  );
}
