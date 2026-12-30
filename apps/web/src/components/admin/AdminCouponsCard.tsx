'use client';

import type { AdminCouponItem, RatePlanType } from '@letgethome/types';
import { useState } from 'react';
import { updateAdminCouponFull } from '../../lib/admin-control-api';
import { createAdminCoupon } from '../../lib/admin-ops-api';
import type { ConfirmActionConfig } from './ConfirmActionModal';

export function AdminCouponsCard({
  coupons,
  accessToken,
  onAction,
  onConfirmAction,
}: {
  coupons: AdminCouponItem[];
  accessToken: string;
  onAction: (label: string, fn: () => Promise<unknown>) => Promise<void>;
  onConfirmAction: (cfg: ConfirmActionConfig) => void;
}) {
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'PERCENT' | 'FLAT_PAISE'>('FLAT_PAISE');
  const [couponValue, setCouponValue] = useState('15000');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [editType, setEditType] = useState<'PERCENT' | 'FLAT_PAISE'>('FLAT_PAISE');
  const [editMinPaise, setEditMinPaise] = useState('0');
  const [editMaxDiscountPaise, setEditMaxDiscountPaise] = useState('');
  const [editApplicableType, setEditApplicableType] = useState<string>('');
  const [editValidTo, setEditValidTo] = useState('');

  function startEdit(c: AdminCouponItem) {
    setEditingId(c.id);
    setEditType(c.discountType);
    setEditValue(String(c.value));
    setEditMinPaise(String(c.minBookingPaise ?? 0));
    setEditMaxDiscountPaise(c.maxDiscountPaise !== null ? String(c.maxDiscountPaise) : '');
    setEditApplicableType(c.applicableType ?? '');
    setEditValidTo(c.validTo.slice(0, 10));
  }

  return (
    <section className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-white p-5">
      <h2 className="text-base font-bold">Coupons &amp; offers strip ({coupons.length})</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runCreate();
        }}
        className="grid grid-cols-1 gap-2 sm:grid-cols-4"
      >
        <input type="text" required value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} placeholder="Code (e.g. KERALA10)" className="min-h-[38px] rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs" />
        <select value={couponType} onChange={(e) => setCouponType(e.target.value as 'PERCENT' | 'FLAT_PAISE')} className="min-h-[38px] rounded-lg border border-[var(--color-input-border)] bg-white px-2 text-xs">
          <option value="FLAT_PAISE">Flat paise</option>
          <option value="PERCENT">Percent</option>
        </select>
        <input type="number" min={1} required value={couponValue} onChange={(e) => setCouponValue(e.target.value)} placeholder="Value" className="min-h-[38px] rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs" />
        <button type="submit" className="min-h-[38px] rounded-lg bg-[var(--color-brand-orange)] text-xs font-bold text-white">Add coupon</button>
      </form>

      <div className="space-y-2 text-xs">
        {coupons.map((c) => (
          <div key={c.id} className="space-y-2 rounded-lg bg-[var(--color-cream-page)] px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>{c.code}</strong> · {c.discountType} ({c.value}) · Min ₹{Math.round((c.minBookingPaise ?? 0) / 100)}
                {c.applicableType ? ` · ${c.applicableType}` : ''} · Used {c.usedCount} · {c.isActive ? 'Active' : 'Disabled'}
              </span>
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => (editingId === c.id ? setEditingId(null) : startEdit(c))} className="font-bold text-[var(--color-ink)] underline">
                  {editingId === c.id ? 'Close' : 'Edit'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (c.isActive) {
                      onConfirmAction({
                        title: `Disable coupon ${c.code}`,
                        description: 'Guests will no longer be able to apply this coupon code at checkout.',
                        confirmLabel: 'Disable coupon',
                        onConfirm: () => onAction('Coupon disabled.', () => updateAdminCouponFull(c.id, { isActive: false }, accessToken)),
                      });
                    } else {
                      void onAction('Coupon enabled.', () => updateAdminCouponFull(c.id, { isActive: true }, accessToken));
                    }
                  }}
                  className="font-bold text-[var(--color-brand-orange)] underline"
                >
                  {c.isActive ? 'Disable' : 'Enable'}
                </button>
              </div>
            </div>

            {editingId === c.id && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void onAction('Coupon updated.', async () => {
                    await updateAdminCouponFull(
                      c.id,
                      {
                        discountType: editType,
                        value: Number(editValue),
                        minBookingPaise: Number(editMinPaise) || 0,
                        maxDiscountPaise: editMaxDiscountPaise ? Number(editMaxDiscountPaise) : null,
                        applicableType: (editApplicableType || null) as RatePlanType | null,
                        ...(editValidTo ? { validTo: new Date(`${editValidTo}T23:59:59Z`).toISOString() } : {}),
                      },
                      accessToken,
                    );
                    setEditingId(null);
                  });
                }}
                className="grid grid-cols-2 gap-2 rounded-lg border border-[var(--color-card-border)] bg-white p-3 sm:grid-cols-6"
              >
                <select value={editType} onChange={(e) => setEditType(e.target.value as 'PERCENT' | 'FLAT_PAISE')} className="min-h-[34px] rounded border px-2 text-xs">
                  <option value="FLAT_PAISE">FLAT_PAISE</option>
                  <option value="PERCENT">PERCENT</option>
                </select>
                <input type="number" min={1} required value={editValue} onChange={(e) => setEditValue(e.target.value)} placeholder="Value" className="min-h-[34px] rounded border px-2 text-xs" />
                <input type="number" min={0} value={editMinPaise} onChange={(e) => setEditMinPaise(e.target.value)} placeholder="Min paise" className="min-h-[34px] rounded border px-2 text-xs" />
                <input type="number" min={0} value={editMaxDiscountPaise} onChange={(e) => setEditMaxDiscountPaise(e.target.value)} placeholder="Max disc paise" className="min-h-[34px] rounded border px-2 text-xs" />
                <select value={editApplicableType} onChange={(e) => setEditApplicableType(e.target.value)} className="min-h-[34px] rounded border px-2 text-xs">
                  <option value="">All stays</option>
                  <option value="HOURLY">HOURLY</option>
                  <option value="DAILY">DAILY</option>
                </select>
                <div className="flex gap-1.5">
                  <input type="date" value={editValidTo} onChange={(e) => setEditValidTo(e.target.value)} className="min-h-[34px] w-full rounded border px-2 text-xs" />
                  <button type="submit" className="min-h-[34px] shrink-0 rounded bg-[var(--color-dark-panel)] px-3 font-bold text-white">Save</button>
                </div>
              </form>
            )}
          </div>
        ))}
      </div>
    </section>
  );

  function runCreate() {
    return onAction('Coupon created.', async () => {
      await createAdminCoupon(
        {
          code: couponCode,
          discountType: couponType,
          value: Number(couponValue),
          validFrom: new Date().toISOString(),
          validTo: new Date(Date.now() + 60 * 86_400_000).toISOString(),
        },
        accessToken,
      );
      setCouponCode('');
    });
  }
}
