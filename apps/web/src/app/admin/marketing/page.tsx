'use client';

import type {
  AdminBannerItem,
  AdminCollectionItem,
  AdminCouponItem,
  AdminFeaturedPropertyItem,
  AdminGiftCardItem,
} from '@letgethome/types';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AdminCouponsCard } from '../../../components/admin/AdminCouponsCard';
import { AdminFeaturedOrderCard } from '../../../components/admin/AdminFeaturedOrderCard';
import { AdminShell } from '../../../components/admin/AdminShell';
import { ConfirmActionModal, type ConfirmActionConfig } from '../../../components/admin/ConfirmActionModal';
import {
  fetchAdminFeaturedProperties,
  setAdminCollectionItems,
} from '../../../lib/admin-control-api';
import {
  createAdminBanner,
  createAdminCollection,
  deleteAdminBanner,
  fetchAdminBanners,
  fetchAdminCollections,
  fetchAdminCoupons,
  fetchAdminGiftCards,
  fetchAdminSettings,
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
  const [featured, setFeatured] = useState<AdminFeaturedPropertyItem[]>([]);
  const [rewardTiersJson, setRewardTiersJson] = useState('[]');
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [selectedPropIds, setSelectedPropIds] = useState<string[]>([]);

  const [colSlug, setColSlug] = useState('');
  const [colTitle, setColTitle] = useState('');
  const [banTitle, setBanTitle] = useState('');
  const [banUrl, setBanUrl] = useState('/stays');
  const [confirmCfg, setConfirmCfg] = useState<ConfirmActionConfig | null>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    if (!accessToken || user?.role !== 'ADMIN') return;
    try {
      const [c, g, col, b, fList, settings] = await Promise.all([
        fetchAdminCoupons(accessToken),
        fetchAdminGiftCards(accessToken),
        fetchAdminCollections(accessToken),
        fetchAdminBanners(accessToken),
        fetchAdminFeaturedProperties(accessToken),
        fetchAdminSettings(accessToken),
      ]);
      setCoupons(c);
      setGiftCards(g);
      setCollections(col);
      setBanners(b);
      setFeatured(fList);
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

  async function moveCollection(idx: number, delta: -1 | 1) {
    if (!accessToken) return;
    const swapIdx = idx + delta;
    if (swapIdx < 0 || swapIdx >= collections.length) return;
    const current = collections[idx];
    const target = collections[swapIdx];
    await runAction('Collections reordered.', async () => {
      await updateAdminCollection(current.id, { sortOrder: swapIdx + 1 } as never, accessToken);
      await updateAdminCollection(target.id, { sortOrder: idx + 1 } as never, accessToken);
    });
  }

  return (
    <AdminShell title="Marketing, collections & featured" subtitle="Manage coupons, reward tiers, gift cards, featured stays order, collections, and banners.">
      <div className="space-y-7">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}
        {msg && <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{msg}</div>}

        {accessToken && (
          <AdminCouponsCard
            coupons={coupons}
            accessToken={accessToken}
            onAction={runAction}
            onConfirmAction={setConfirmCfg}
          />
        )}

        {accessToken && (
          <AdminFeaturedOrderCard
            items={featured}
            accessToken={accessToken}
            onSaved={(label, next) => {
              setMsg(label);
              setFeatured(next);
            }}
          />
        )}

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
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmCfg({
                        title: `Void gift card ${g.code}`,
                        description: `Cancel gift card worth ₹${(g.amountPaise / 100).toFixed(0)} for ${g.recipientEmail}?`,
                        confirmLabel: 'Void card',
                        onConfirm: () => runAction('Gift card voided.', () => voidAdminGiftCard(g.id, accessToken!)),
                      })
                    }
                    className="font-bold text-red-700 underline"
                  >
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

          {collections.map((c, idx) => (
            <div key={c.id} className="space-y-2 rounded-lg bg-[var(--color-cream-page)] px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span><strong>{c.title}</strong> ({c.slug}) · Order {c.sortOrder} · {c.propertyIds.length} stays</span>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" aria-label={`Move ${c.title} up`} disabled={idx === 0} onClick={() => void moveCollection(idx, -1)} className="rounded border bg-white p-1 disabled:opacity-40"><ArrowUp className="h-3.5 w-3.5" aria-hidden="true" /></button>
                  <button type="button" aria-label={`Move ${c.title} down`} disabled={idx === collections.length - 1} onClick={() => void moveCollection(idx, 1)} className="rounded border bg-white p-1 disabled:opacity-40"><ArrowDown className="h-3.5 w-3.5" aria-hidden="true" /></button>
                  <button
                    type="button"
                    onClick={() => {
                      if (editingColId === c.id) {
                        setEditingColId(null);
                      } else {
                        setEditingColId(c.id);
                        setSelectedPropIds(c.propertyIds);
                      }
                    }}
                    className="font-bold text-[var(--color-ink)] underline"
                  >
                    {editingColId === c.id ? 'Close stays' : 'Edit stays'}
                  </button>
                  <button type="button" onClick={() => void runAction('Collection toggled.', () => updateAdminCollection(c.id, { isActive: !c.isActive }, accessToken!))} className="font-bold text-[var(--color-brand-orange)] underline">
                    {c.isActive ? 'Disable' : 'Enable'}
                  </button>
                </div>
              </div>
              {editingColId === c.id && (
                <div className="space-y-2 rounded border bg-white p-3">
                  <p className="font-semibold text-[var(--color-ink-muted)]">Select stays in {c.title}:</p>
                  <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                    {featured.map((p) => {
                      const checked = selectedPropIds.includes(p.id);
                      return (
                        <label key={p.id} className="flex items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedPropIds((prev) =>
                                e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id),
                              )
                            }
                          />
                          <span>{p.name} ({p.cityName})</span>
                        </label>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void runAction('Collection stays updated.', async () => {
                        await setAdminCollectionItems(c.id, selectedPropIds, accessToken!);
                        setEditingColId(null);
                      })
                    }
                    className="min-h-[34px] rounded bg-[var(--color-dark-panel)] px-3 text-xs font-bold text-white"
                  >
                    Save collection stays
                  </button>
                </div>
              )}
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
            <input type="text" required value={banTitle} onChange={(e) => setBanTitle(e.target.value)} placeholder="Banner title" className="min-h-[38px] rounded-lg border px-2.5 text-xs" />
            <input type="text" required value={banUrl} onChange={(e) => setBanUrl(e.target.value)} placeholder="Target URL" className="min-h-[38px] rounded-lg border px-2.5 text-xs" />
            <button type="submit" className="min-h-[38px] rounded-lg bg-[var(--color-dark-panel)] text-xs font-bold text-white">Add banner</button>
          </form>
          {banners.map((b) => (
            <div key={b.id} className="flex items-center justify-between rounded-lg bg-[var(--color-cream-page)] px-3 py-2 text-xs">
              <span><strong>{b.title}</strong> &rarr; {b.targetUrl}</span>
              <button
                type="button"
                onClick={() =>
                  setConfirmCfg({
                    title: 'Remove promotional banner',
                    description: `Soft-delete banner "${b.title}" so it stops displaying?`,
                    confirmLabel: 'Remove banner',
                    onConfirm: () => runAction('Banner removed.', () => deleteAdminBanner(b.id, accessToken!)),
                  })
                }
                className="font-bold text-red-700 underline"
              >
                Remove
              </button>
            </div>
          ))}
        </section>
      </div>

      <ConfirmActionModal config={confirmCfg} onClose={() => setConfirmCfg(null)} />
    </AdminShell>
  );
}
