'use client';

import type { AdminBannerItem, AdminCollectionItem, AdminCouponItem, AdminGiftCardItem } from '@letgethome/types';
import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '../../../components/admin/AdminShell';
import {
  createAdminBanner,
  createAdminCollection,
  createAdminCoupon,
  deleteAdminBanner,
  fetchAdminBanners,
  fetchAdminCollections,
  fetchAdminCoupons,
  fetchAdminGiftCards,
  fetchAdminSettings,
  toggleAdminCoupon,
  updateAdminCollection,
  updateAdminSettings,
  voidAdminGiftCard,
} from '../../../lib/admin-ops-api';
import { useAuth } from '../../../lib/auth-store';

export default function AdminMarketingPage() {
  const { accessToken, user } = useAuth();
  const [coupons, setCoupons] = useState<AdminCouponItem[]>([]);
  const [giftCards, setGiftCards] = useState<AdminGiftCardItem[]>([]);
  const [collections, setCollections] = useState<AdminCollectionItem[]>([]);
  const [banners, setBanners] = useState<AdminBannerItem[]>([]);
  const [rewardTiersJson, setRewardTiersJson] = useState('[]');

  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'PERCENT' | 'FLAT_PAISE'>('FLAT_PAISE');
  const [couponValue, setCouponValue] = useState('15000');
  const [colSlug, setColSlug] = useState('');
  const [colTitle, setColTitle] = useState('');
  const [banTitle, setBanTitle] = useState('');
  const [banUrl, setBanUrl] = useState('/stays');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    if (!accessToken || user?.role !== 'ADMIN') return;
    try {
      const [c, g, col, b, settings] = await Promise.all([
        fetchAdminCoupons(accessToken),
        fetchAdminGiftCards(accessToken),
        fetchAdminCollections(accessToken),
        fetchAdminBanners(accessToken),
        fetchAdminSettings(accessToken),
      ]);
      setCoupons(c);
      setGiftCards(g);
      setCollections(col);
      setBanners(b);
      const rt = settings.find((s) => s.key === 'reward_tiers');
      if (rt) setRewardTiersJson(JSON.stringify(rt.value, null, 2));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load marketing data.');
    }
  }, [accessToken, user?.role]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function runAction(label: string, fn: () => Promise<unknown>) {
    setError('');
    setMsg('');
    try {
      await fn();
      setMsg(label);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    }
  }

  return (
    <AdminShell title="Marketing & promotions" subtitle="Manage coupons (offers strip), reward tiers, gift cards, curated collections, and banners.">
      <div className="space-y-7">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}
        {msg && <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{msg}</div>}

        <section className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-white p-5">
          <h2 className="text-base font-bold">Coupons &amp; offers strip</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction('Coupon created.', () =>
                createAdminCoupon(
                  {
                    code: couponCode,
                    discountType: couponType,
                    value: Number(couponValue),
                    validFrom: new Date().toISOString(),
                    validTo: new Date(Date.now() + 60 * 86_400_000).toISOString(),
                  },
                  accessToken!,
                ),
              );
              setCouponCode('');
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
              <div key={c.id} className="flex items-center justify-between rounded-lg bg-[var(--color-cream-page)] px-3 py-2">
                <span><strong>{c.code}</strong> · {c.discountType} ({c.value}) · Used {c.usedCount}</span>
                <button type="button" onClick={() => void runAction('Coupon updated.', () => toggleAdminCoupon(c.id, !c.isActive, accessToken!))} className="font-bold text-[var(--color-brand-orange)] underline">
                  {c.isActive ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-white p-5">
          <h2 className="text-base font-bold">Reward tiers JSON</h2>
          <textarea rows={4} value={rewardTiersJson} onChange={(e) => setRewardTiersJson(e.target.value)} className="w-full rounded-lg border border-[var(--color-input-border)] p-2.5 font-mono text-xs" />
          <button
            type="button"
            onClick={() => void runAction('Reward tiers updated.', () => updateAdminSettings({ reward_tiers: JSON.parse(rewardTiersJson) }, accessToken!))}
            className="min-h-[38px] rounded-lg bg-[var(--color-dark-panel)] px-4 text-xs font-bold text-white"
          >
            Save reward tiers
          </button>
        </section>

        <section className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-white p-5">
          <h2 className="text-base font-bold">Gift cards ({giftCards.length})</h2>
          <div className="space-y-2 text-xs">
            {giftCards.map((g) => (
              <div key={g.id} className="flex items-center justify-between rounded-lg bg-[var(--color-cream-page)] px-3 py-2">
                <span><strong>{g.code}</strong> · ₹{(g.amountPaise / 100).toFixed(0)} · {g.recipientEmail} · {g.status}</span>
                {g.status === 'ACTIVE' && (
                  <button type="button" onClick={() => void runAction('Gift card voided.', () => voidAdminGiftCard(g.id, accessToken!))} className="font-bold text-red-700 underline">
                    Void
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3 rounded-xl border border-[var(--color-card-border)] bg-white p-5">
          <h2 className="text-base font-bold">Collections &amp; banners</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction('Collection created.', () => createAdminCollection({ slug: colSlug, title: colTitle }, accessToken!));
              setColSlug('');
              setColTitle('');
            }}
            className="grid grid-cols-1 gap-2 sm:grid-cols-3"
          >
            <input type="text" required value={colSlug} onChange={(e) => setColSlug(e.target.value)} placeholder="Collection slug" className="min-h-[38px] rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs" />
            <input type="text" required value={colTitle} onChange={(e) => setColTitle(e.target.value)} placeholder="Collection title" className="min-h-[38px] rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs" />
            <button type="submit" className="min-h-[38px] rounded-lg bg-[var(--color-brand-orange)] text-xs font-bold text-white">Add collection</button>
          </form>
          {collections.map((c) => (
            <div key={c.id} className="flex items-center justify-between rounded-lg bg-[var(--color-cream-page)] px-3 py-2 text-xs">
              <span><strong>{c.title}</strong> ({c.slug}) · {c.propertyIds.length} stays</span>
              <button type="button" onClick={() => void runAction('Collection toggled.', () => updateAdminCollection(c.id, { isActive: !c.isActive }, accessToken!))} className="font-bold text-[var(--color-brand-orange)] underline">
                {c.isActive ? 'Disable' : 'Enable'}
              </button>
            </div>
          ))}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction('Banner added.', () => createAdminBanner({ title: banTitle, imageKey: '/demo/hero-1.webp', targetUrl: banUrl }, accessToken!));
              setBanTitle('');
            }}
            className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-3"
          >
            <input type="text" required value={banTitle} onChange={(e) => setBanTitle(e.target.value)} placeholder="Banner title" className="min-h-[38px] rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs" />
            <input type="text" required value={banUrl} onChange={(e) => setBanUrl(e.target.value)} placeholder="Target URL" className="min-h-[38px] rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs" />
            <button type="submit" className="min-h-[38px] rounded-lg bg-[var(--color-dark-panel)] text-xs font-bold text-white">Add banner</button>
          </form>
          {banners.map((b) => (
            <div key={b.id} className="flex items-center justify-between rounded-lg bg-[var(--color-cream-page)] px-3 py-2 text-xs">
              <span><strong>{b.title}</strong> &rarr; {b.targetUrl}</span>
              <button type="button" onClick={() => void runAction('Banner removed.', () => deleteAdminBanner(b.id, accessToken!))} className="font-bold text-red-700 underline">
                Delete
              </button>
            </div>
          ))}
        </section>
      </div>
    </AdminShell>
  );
}
