'use client';

import type { AdminPayoutListItem } from '@letgethome/types';
import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '../../../components/admin/AdminShell';
import { fetchAdminPayouts, markAdminPayoutPaid, runAdminPayoutBatch } from '../../../lib/admin-api';
import { useAuth } from '../../../lib/auth-store';

const SHOW_TODO = process.env.NEXT_PUBLIC_SHOW_TODO === 'true';

export default function AdminPayoutsPage() {
  const { accessToken, user } = useAuth();
  const [payouts, setPayouts] = useState<AdminPayoutListItem[]>([]);
  const [refDrafts, setRefDrafts] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!accessToken || user?.role !== 'ADMIN') return;
    try {
      setPayouts(await fetchAdminPayouts(accessToken));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load payouts.');
    }
  }, [accessToken, user?.role]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleRunBatch() {
    if (!accessToken) return;
    setError('');
    setMsg('');
    try {
      const created = await runAdminPayoutBatch(accessToken);
      setMsg(created.length > 0 ? `Created ${created.length} payout batch item(s).` : 'No owners had positive unsettled balances.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Batch run failed.');
    }
  }

  async function handleMarkPaid(id: string) {
    if (!accessToken) return;
    setError('');
    setMsg('');
    try {
      await markAdminPayoutPaid(id, refDrafts[id]?.trim() || `UTR-${Date.now()}`, accessToken);
      setMsg('Payout marked as PAID.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update payout.');
    }
  }

  return (
    <AdminShell title="Owner payout runs" subtitle="Batch unsettled owner ledger balances and record bank transfer references.">
      <div className="space-y-5">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}
        {msg && <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{msg}</div>}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-4">
          <p className="text-xs text-[var(--color-ink-muted)]">
            Sweeps positive net owner ledger balances into pending payout batches{SHOW_TODO ? ' (TODO-confirm min payout threshold)' : ''}.
          </p>
          <button type="button" onClick={() => void handleRunBatch()} className="min-h-[40px] rounded-lg bg-[var(--color-brand-orange)] px-4 text-xs font-bold text-white">
            Run payout batch
          </button>
        </div>

        <div className="space-y-3">
          {payouts.length === 0 ? (
            <p className="rounded-xl border border-[var(--color-card-border)] bg-white p-5 text-sm text-[var(--color-ink-muted)]">
              No payouts created yet.
            </p>
          ) : (
            payouts.map((p) => (
              <article key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-card-border)] bg-white p-4 text-xs">
                <div>
                  <p className="font-bold text-[var(--color-ink)]">
                    {p.owner.businessName} ({p.owner.user.email}) · ₹{(p.totalPaise / 100).toFixed(2)}
                  </p>
                  <p className="text-[var(--color-ink-muted)]">
                    Status: {p.status} {p.referenceNo ? `· Ref: ${p.referenceNo}` : ''}
                  </p>
                </div>
                {p.status === 'PENDING' && (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Bank UTR / Ref no"
                      value={refDrafts[p.id] ?? ''}
                      onChange={(e) => setRefDrafts((d) => ({ ...d, [p.id]: e.target.value }))}
                      className="min-h-[36px] rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void handleMarkPaid(p.id)}
                      className="min-h-[36px] rounded-lg bg-emerald-700 px-3 font-semibold text-white"
                    >
                      Mark paid
                    </button>
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      </div>
    </AdminShell>
  );
}
