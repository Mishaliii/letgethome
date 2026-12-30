'use client';

import type { AdminAuditLogItem } from '@letgethome/types';
import { useState } from 'react';

export function AdminAuditLogSection({
  logs,
  onFilter,
}: {
  logs: AdminAuditLogItem[];
  onFilter: (filters: { q?: string; entityType?: string; action?: string; from?: string; to?: string }) => void;
}) {
  const [q, setQ] = useState('');
  const [entityType, setEntityType] = useState('');
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  return (
    <section className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-white p-5">
      <h2 className="text-base font-bold text-[var(--color-ink)]">Audit log ({logs.length})</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onFilter({ q, entityType, action, from, to });
        }}
        className="grid grid-cols-1 gap-2 sm:grid-cols-6"
      >
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search actor, entity ID"
          className="min-h-[36px] rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs sm:col-span-2"
        />
        <input
          type="text"
          value={action}
          onChange={(e) => setAction(e.target.value)}
          placeholder="Action filter"
          className="min-h-[36px] rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs"
        />
        <select
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          className="min-h-[36px] rounded-lg border border-[var(--color-input-border)] bg-white px-2 text-xs"
        >
          <option value="">All entities</option>
          <option value="User">User</option>
          <option value="OwnerProfile">OwnerProfile</option>
          <option value="Property">Property</option>
          <option value="Booking">Booking</option>
          <option value="Payout">Payout</option>
          <option value="Coupon">Coupon</option>
          <option value="AdminSetting">AdminSetting</option>
          <option value="Collection">Collection</option>
        </select>
        <input
          type="date"
          aria-label="Audit from date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="min-h-[36px] rounded-lg border border-[var(--color-input-border)] px-2 text-xs"
        />
        <div className="flex gap-1.5">
          <input
            type="date"
            aria-label="Audit to date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="min-h-[36px] w-full rounded-lg border border-[var(--color-input-border)] px-2 text-xs"
          />
          <button type="submit" className="min-h-[36px] shrink-0 rounded-lg bg-[var(--color-dark-panel)] px-3 text-xs font-bold text-white">
            Filter
          </button>
        </div>
      </form>

      <div className="space-y-2">
        {logs.length === 0 ? (
          <p className="text-xs text-[var(--color-ink-muted)]">No audit entries matched the filters.</p>
        ) : (
          logs.slice(0, 50).map((l) => (
            <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--color-cream-page)] px-3 py-2 text-xs">
              <div>
                <strong>{l.action}</strong> · {l.entityType} ({l.entityId.slice(0, 8)}) · {l.actor?.email ?? 'system'}
                {l.metadata && typeof l.metadata.reason === 'string' && (
                  <span className="ml-2 text-[var(--color-ink-muted)]">· Reason: {l.metadata.reason}</span>
                )}
              </div>
              <span className="text-[11px] text-[var(--color-ink-muted)]">
                {new Date(l.createdAt).toLocaleString('en-IN')}
              </span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
