'use client';

import type { AdminPayoutListItem, AdminPayoutPreviewItem } from '@letgethome/types';
import { Download } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '../../../components/admin/AdminShell';
import { ConfirmActionModal, type ConfirmActionConfig } from '../../../components/admin/ConfirmActionModal';
import { fetchAdminPayouts, markAdminPayoutPaid, runAdminPayoutBatch } from '../../../lib/admin-api';
import { fetchAdminPayoutsPreview } from '../../../lib/admin-control-api';
import { downloadCsvFile } from '../../../lib/admin-csv';
import { useAuth } from '../../../lib/auth-store';

const SHOW_TODO = process.env.NEXT_PUBLIC_SHOW_TODO === 'true';

export default function AdminPayoutsPage() {
  const { accessToken, user } = useAuth();
  const [payouts, setPayouts] = useState<AdminPayoutListItem[]>([]);
  const [preview, setPreview] = useState<AdminPayoutPreviewItem[]>([]);
  const [refDrafts, setRefDrafts] = useState<Record<string, string>>({});
  const [confirmCfg, setConfirmCfg] = useState<ConfirmActionConfig | null>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!accessToken || user?.role !== 'ADMIN') return;
    try {
      const [list, prev] = await Promise.all([
        fetchAdminPayouts(accessToken),
        fetchAdminPayoutsPreview(accessToken),
      ]);
      setPayouts(list);
      setPreview(prev);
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
    const created = await runAdminPayoutBatch(accessToken);
    setMsg(created.length > 0 ? `Created ${created.length} payout batch item(s) from completed bookings.` : 'No owners had payable balances from completed bookings.');
    await loadData();
  }

  async function handleMarkPaid(id: string) {
    if (!accessToken) return;
    setError('');
    setMsg('');
    const ref = refDrafts[id]?.trim() || `UTR-${Date.now()}`;
    await markAdminPayoutPaid(id, ref, accessToken);
    setMsg(`Payout marked as PAID (Ref: ${ref}).`);
    await loadData();
  }

  function exportCsv() {
    downloadCsvFile(
      'letgethome-payouts.csv',
      ['PayoutId', 'BusinessName', 'OwnerEmail', 'AmountINR', 'Status', 'ReferenceNo', 'PaidAt', 'CreatedAt'],
      payouts.map((p) => [
        p.id,
        p.owner.businessName,
        p.owner.user.email,
        (p.totalPaise / 100).toFixed(2),
        p.status,
        p.referenceNo ?? '',
        p.paidAt ?? '',
        p.createdAt,
      ]),
    );
  }

  return (
    <AdminShell title="Owner payout runs" subtitle="Calculate payouts from completed stays, batch owner settlements, and export transfer records.">
      <div className="space-y-5">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}
        {msg && <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{msg}</div>}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-4">
          <p className="text-xs text-[var(--color-ink-muted)]">
            Includes unsettled net ledger entries from completed bookings only{SHOW_TODO ? ' (TODO-confirm min payout threshold)' : ''}.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--color-input-border)] bg-white px-3.5 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setConfirmCfg({
                  title: 'Run completed-stays payout batch',
                  description: `Create pending payout batch items for ${preview.length} owner(s) with payable completed bookings?`,
                  confirmLabel: 'Run payout batch',
                  tone: 'primary',
                  onConfirm: handleRunBatch,
                })
              }
              className="min-h-[40px] rounded-lg bg-[var(--color-brand-orange)] px-4 text-xs font-bold text-white"
            >
              Run payout batch
            </button>
          </div>
        </div>

        <section className="space-y-2 rounded-xl border border-[var(--color-card-border)] bg-white p-5">
          <h2 className="text-base font-bold text-[var(--color-ink)]">
            Ready for payout from completed bookings ({preview.length})
          </h2>
          {preview.length === 0 ? (
            <p className="text-xs text-[var(--color-ink-muted)]">All completed-booking owner earnings are already settled.</p>
          ) : (
            <div className="space-y-2">
              {preview.map((item) => (
                <div key={item.ownerId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--color-cream-page)] px-3 py-2 text-xs">
                  <span>
                    <strong>{item.businessName}</strong> ({item.ownerEmail}) · {item.completedBookingsCount} completed stay(s)
                  </span>
                  <span className="font-bold text-emerald-800">₹{(item.netPayablePaise / 100).toFixed(2)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="space-y-3">
          <h2 className="text-base font-bold text-[var(--color-ink)]">Payout batches ({payouts.length})</h2>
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
                      onClick={() =>
                        setConfirmCfg({
                          title: 'Mark payout as paid',
                          description: `Mark ₹${(p.totalPaise / 100).toFixed(2)} payout to ${p.owner.businessName} as PAID?`,
                          confirmLabel: 'Confirm paid',
                          tone: 'primary',
                          onConfirm: () => handleMarkPaid(p.id),
                        })
                      }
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

      <ConfirmActionModal config={confirmCfg} onClose={() => setConfirmCfg(null)} />
    </AdminShell>
  );
}
