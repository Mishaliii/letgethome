'use client';

import type { AdminPaymentLedgerItem } from '@letgethome/types';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { downloadCsvFile } from '../../lib/admin-csv';

export function AdminPaymentsLedgerSection({
  items,
  onFilterChange,
}: {
  items: AdminPaymentLedgerItem[];
  onFilterChange: (filters: { kind: 'ALL' | 'PAYMENT' | 'REFUND'; q: string }) => void;
}) {
  const [kind, setKind] = useState<'ALL' | 'PAYMENT' | 'REFUND'>('ALL');
  const [q, setQ] = useState('');

  function handleExport() {
    downloadCsvFile(
      'letgethome-payments-ledger.csv',
      ['Kind', 'BookingRef', 'Property', 'GuestEmail', 'Provider', 'ProviderRef', 'AmountINR', 'Status', 'Reason', 'CreatedAt'],
      items.map((i) => [
        i.kind,
        i.bookingReferenceCode ?? '',
        i.propertyName ?? '',
        i.guestEmail ?? '',
        i.provider,
        i.providerRefId ?? '',
        (i.amountPaise / 100).toFixed(2),
        i.status,
        i.reason ?? '',
        i.createdAt,
      ]),
    );
  }

  return (
    <section className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-[var(--color-ink)]">
          Payments &amp; refunds ledger ({items.length})
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              onFilterChange({ kind, q: e.target.value });
            }}
            placeholder="Search ref, email, payment ID"
            className="min-h-[36px] rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs"
          />
          <select
            value={kind}
            onChange={(e) => {
              const next = e.target.value as 'ALL' | 'PAYMENT' | 'REFUND';
              setKind(next);
              onFilterChange({ kind: next, q });
            }}
            className="min-h-[36px] rounded-lg border border-[var(--color-input-border)] bg-white px-2.5 text-xs"
          >
            <option value="ALL">All entries</option>
            <option value="PAYMENT">Payments only</option>
            <option value="REFUND">Refunds only</option>
          </select>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--color-input-border)] px-3 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-[var(--color-ink-muted)]">No payment or refund transactions matched.</p>
      ) : (
        <div className="space-y-2">
          {items.slice(0, 40).map((item) => (
            <div key={`${item.kind}-${item.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--color-cream-page)] px-3 py-2 text-xs">
              <div>
                <span className={`mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold ${item.kind === 'REFUND' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-800'}`}>
                  {item.kind}
                </span>
                <strong>{item.bookingReferenceCode ?? 'GiftCard'}</strong> · {item.propertyName ?? 'Platform'} · {item.guestEmail ?? '—'}
                {item.reason && <span className="ml-2 text-[var(--color-ink-muted)]">({item.reason})</span>}
              </div>
              <div className="font-bold">
                {item.amountPaise < 0 ? `-₹${Math.round(Math.abs(item.amountPaise) / 100)}` : `₹${Math.round(item.amountPaise / 100)}`} · {item.provider} · {item.status}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
