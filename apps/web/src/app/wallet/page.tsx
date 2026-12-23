'use client';

import type { WalletLedgerEntryResponse, WalletResponse } from '@letgethome/types';
import { ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AccountShell } from '../../components/account/AccountShell';
import { fetchWalletLedger } from '../../lib/account-api';
import { fetchWallet } from '../../lib/api-client';
import { useAuth } from '../../lib/auth-store';

function formatInr(paise: number) {
  return `₹${(paise / 100).toFixed(2)}`;
}

export default function WalletPage() {
  const { accessToken } = useAuth();
  const [wallet, setWallet] = useState<WalletResponse | null>(null);
  const [ledger, setLedger] = useState<WalletLedgerEntryResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadWallet = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [w, l] = await Promise.all([fetchWallet(accessToken), fetchWalletLedger(accessToken)]);
      setWallet(w);
      setLedger(l);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load wallet.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  return (
    <AccountShell title="Wallet" subtitle="Cashback, refunds, gift cards, and referral credits for your bookings.">
      <div className="space-y-6">
        {error && (
          <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => void loadWallet()} className="rounded bg-red-700 px-3 py-1.5 text-xs font-semibold text-white">
              Retry
            </button>
          </div>
        )}

        <div className="rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-6">
          <p className="text-xs font-bold uppercase text-[var(--color-brand-orange)]">Available credit balance</p>
          <p className="mt-1 text-3xl font-extrabold text-[var(--color-ink)]">
            {loading ? '...' : formatInr(wallet?.balancePaise ?? 0)}
          </p>
          <p className="mt-3 flex items-center gap-2 text-xs text-[var(--color-ink-muted)]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--color-brand-orange)]" aria-hidden="true" />
            <span>Credit-only wallet: holds stay refunds, tier cashback, referrals, and gift cards. Cash top-up and bank withdrawal are disabled.</span>
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--color-card-border)] bg-white">
          <div className="border-b border-[var(--color-divider)] px-5 py-3.5">
            <h2 className="text-base font-bold text-[var(--color-ink)]">Wallet ledger</h2>
          </div>
          {loading ? (
            <p className="p-5 text-sm text-[var(--color-ink-muted)]">Loading transactions...</p>
          ) : ledger.length === 0 ? (
            <p className="p-5 text-sm text-[var(--color-ink-muted)]">No wallet transactions yet.</p>
          ) : (
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead className="bg-[var(--color-cream-page)] text-xs font-bold uppercase text-[var(--color-ink-muted)]">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((row) => {
                  const isDebit = row.entryType.includes('DEBIT');
                  return (
                    <tr key={row.id} className="border-t border-[var(--color-divider)]">
                      <td className="px-4 py-3 text-xs text-[var(--color-ink-muted)]">
                        {new Date(row.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-semibold">{row.entryType}</td>
                      <td className="px-4 py-3 text-[var(--color-ink-muted)]">{row.description ?? '—'}</td>
                      <td className={`px-4 py-3 text-right font-bold ${isDebit ? 'text-red-700' : 'text-green-700'}`}>
                        {isDebit ? '-' : '+'}
                        {formatInr(Math.abs(row.amountPaise))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </AccountShell>
  );
}
