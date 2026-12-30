'use client';

import type { AdminFeaturedPropertyItem } from '@letgethome/types';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { updateAdminFeaturedOrder } from '../../lib/admin-control-api';

export function AdminFeaturedOrderCard({
  items,
  accessToken,
  onSaved,
}: {
  items: AdminFeaturedPropertyItem[];
  accessToken: string;
  onSaved: (label: string, next: AdminFeaturedPropertyItem[]) => void;
}) {
  const [rows, setRows] = useState<AdminFeaturedPropertyItem[]>(items);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setRows(items);
  }, [items]);

  function moveRow(index: number, delta: -1 | 1) {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= rows.length) return;
    const copy = [...rows];
    const [picked] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, picked);
    setRows(copy.map((item, i) => ({ ...item, featuredOrder: i + 1 })));
  }

  async function saveOrder() {
    setSaving(true);
    try {
      const payload = rows.map((r, i) => ({
        propertyId: r.id,
        featuredOrder: r.featuredOrder ?? i + 1,
      }));
      const updated = await updateAdminFeaturedOrder(payload, accessToken);
      onSaved('Featured stays order saved.', updated);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[var(--color-ink)]">Featured stays order ({rows.length})</h2>
          <p className="text-xs text-[var(--color-ink-muted)]">Lower rank appears first on Home and Featured search.</p>
        </div>
        <button
          type="button"
          disabled={saving || rows.length === 0}
          onClick={() => void saveOrder()}
          className="min-h-[36px] rounded-lg bg-[var(--color-brand-orange)] px-3 text-xs font-bold text-white disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save featured order'}
        </button>
      </div>

      <div className="space-y-2">
        {rows.map((p, idx) => (
          <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--color-cream-page)] px-3 py-2 text-xs">
            <div>
              <span className="mr-2 font-bold text-[var(--color-brand-orange)]">#{p.featuredOrder ?? idx + 1}</span>
              <strong>{p.name}</strong> ({p.referenceCode}) · {p.cityName}, {p.areaName}
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                aria-label={`Featured rank for ${p.name}`}
                value={p.featuredOrder ?? ''}
                placeholder="Auto"
                onChange={(e) => {
                  const raw = e.target.value;
                  const val = raw ? Math.max(1, Number(raw)) : null;
                  setRows((prev) => prev.map((x) => (x.id === p.id ? { ...x, featuredOrder: val } : x)));
                }}
                className="min-h-[32px] w-16 rounded border border-[var(--color-input-border)] bg-white px-2 text-xs"
              />
              <button
                type="button"
                aria-label={`Move ${p.name} up`}
                onClick={() => moveRow(idx, -1)}
                disabled={idx === 0}
                className="rounded border bg-white p-1.5 disabled:opacity-40"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Move ${p.name} down`}
                onClick={() => moveRow(idx, 1)}
                disabled={idx === rows.length - 1}
                className="rounded border bg-white p-1.5 disabled:opacity-40"
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
