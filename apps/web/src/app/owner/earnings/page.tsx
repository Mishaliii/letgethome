'use client';

import type { OwnerLedgerResponse } from '@letgethome/types';
import { Download } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { OwnerShell } from '../../../components/owner/OwnerShell';
import { useAuth } from '../../../lib/auth-store';
import { fetchOwnerLedger } from '../../../lib/owner-api';

const SHOW_TODO = process.env.NEXT_PUBLIC_SHOW_TODO === 'true';

function formatInr(paise: number) {
  return `₹${(paise / 100).toFixed(2)}`;
}

function csvCell(val: string | number | null | undefined): string {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export default function OwnerEarningsPage() {
  const { accessToken, user } = useAuth();
  const [ledger, setLedger] = useState<OwnerLedgerResponse | null>(null);
  const [error, setError] = useState('');

  const loadLedger = useCallback(async () => {
    if (!accessToken || user?.ownerStatus !== 'APPROVED') return;
    setError('');
    try {
      setLedger(await fetchOwnerLedger(accessToken));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load earnings ledger.');
    }
  }, [accessToken, user?.ownerStatus]);

  useEffect(() => {
    void loadLedger();
  }, [loadLedger]);

  function downloadCsv() {
    if (!ledger) return;
    const header = ['Date', 'Type', 'Booking Ref', 'Description', 'Amount (INR)'].join(',');
    const rows = ledger.entries.map((e) =>
      [
        csvCell(e.createdAt),
        csvCell(e.entryType),
        csvCell(e.bookingRef ?? ''),
        csvCell(e.description),
        csvCell((e.amountPaise / 100).toFixed(2)),
      ].join(','),
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `owner-statement-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <OwnerShell title="Earnings & payout statements" subtitle="Append-only booking ledger, commission deductions, and downloadable CSV statements.">
      <div className="space-y-6">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-6">
          <div>
            <p className="text-xs font-bold uppercase text-[var(--color-brand-orange)]">Net owner balance</p>
            <p className="mt-1 text-3xl font-extrabold text-[var(--color-ink)]">
              {formatInr(ledger?.netBalancePaise ?? 0)}
            </p>
            {SHOW_TODO && (
              <p className="mt-1 text-[11px] text-[var(--color-ink-muted)]">
                TODO-confirm: Minimum payout threshold &amp; TDS invoice rules pending lead sign-off.
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={!ledger || ledger.entries.length === 0}
            onClick={downloadCsv}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--color-dark-panel)] px-5 text-sm font-semibold text-white disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download CSV statement</span>
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--color-card-border)] bg-white">
          <div className="border-b border-[var(--color-divider)] px-5 py-3.5">
            <h2 className="text-base font-bold">Ledger statement</h2>
          </div>
          {!ledger || ledger.entries.length === 0 ? (
            <p className="p-5 text-sm text-[var(--color-ink-muted)]">No ledger entries recorded yet.</p>
          ) : (
            <table className="w-full min-w-[580px] text-left text-sm">
              <thead className="bg-[var(--color-cream-page)] text-xs font-bold uppercase text-[var(--color-ink-muted)]">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Booking Ref</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {ledger.entries.map((e) => (
                  <tr key={e.id} className="border-t border-[var(--color-divider)]">
                    <td className="px-4 py-3 text-xs text-[var(--color-ink-muted)]">{new Date(e.createdAt).toLocaleString()}</td>
                    <td className="px-4 py-3 text-xs font-bold">{e.entryType}</td>
                    <td className="px-4 py-3 text-xs">{e.bookingRef ?? '—'}</td>
                    <td className="px-4 py-3 text-xs text-[var(--color-ink-muted)]">{e.description}</td>
                    <td className={`px-4 py-3 text-right font-bold ${e.amountPaise >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                      {e.amountPaise >= 0 ? '+' : ''}{formatInr(e.amountPaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-5">
          <h2 className="text-base font-bold">Payout runs</h2>
          {!ledger || ledger.payouts.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--color-ink-muted)]">No payout batches processed yet.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {ledger.payouts.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-divider)] px-4 py-3 text-sm">
                  <span>{p.referenceNo || p.id.slice(0, 8)} · {new Date(p.createdAt).toLocaleDateString()}</span>
                  <span className="font-bold">{formatInr(p.totalPaise)} ({p.status})</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </OwnerShell>
  );
}
