'use client';

import type { AdminOwnerListItem, AdminPropertyListItem } from '@letgethome/types';
import { useCallback, useEffect, useState } from 'react';
import { AdminOwnerApprovalsSection } from '../../../components/admin/AdminOwnerApprovalsSection';
import { AdminShell } from '../../../components/admin/AdminShell';
import { ConfirmActionModal, type ConfirmActionConfig } from '../../../components/admin/ConfirmActionModal';
import {
  approveAdminProperty,
  fetchAdminOwners,
  fetchAdminProperties,
  setAdminPropertyGooglePlace,
  setAdminPropertyStarClass,
  setAdminPropertyVerified,
} from '../../../lib/admin-api';
import { requestAdminPropertyChanges } from '../../../lib/admin-control-api';
import { useAuth } from '../../../lib/auth-store';

export default function AdminApprovalsPage() {
  const { accessToken, user } = useAuth();
  const [owners, setOwners] = useState<AdminOwnerListItem[]>([]);
  const [properties, setProperties] = useState<AdminPropertyListItem[]>([]);
  const [starDrafts, setStarDrafts] = useState<Record<string, string>>({});
  const [placeDrafts, setPlaceDrafts] = useState<Record<string, string>>({});
  const [confirmCfg, setConfirmCfg] = useState<ConfirmActionConfig | null>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    if (!accessToken || user?.role !== 'ADMIN') return;
    setError('');
    try {
      const [oList, pList] = await Promise.all([
        fetchAdminOwners(accessToken),
        fetchAdminProperties(accessToken),
      ]);
      setOwners(oList);
      setProperties(pList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load approvals.');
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
    <AdminShell title="Owners & property approvals" subtitle="Verify KYC documents, request missing docs/edits, approve stays, and confirm star classes.">
      <div className="space-y-8">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}
        {msg && <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{msg}</div>}

        {accessToken && (
          <AdminOwnerApprovalsSection
            owners={owners}
            accessToken={accessToken}
            onAction={runAction}
            onConfirmAction={setConfirmCfg}
            onError={setError}
          />
        )}

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-[var(--color-ink)]">Properties &amp; star class ({properties.length})</h2>
          {properties.map((p) => {
            const starVal = starDrafts[p.id] ?? (p.starClass !== null ? String(p.starClass) : '3');
            return (
              <article key={p.id} className="rounded-xl border border-[var(--color-card-border)] bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[var(--color-brand-orange)]">{p.referenceCode}</span>
                      <span className="rounded-full bg-[var(--color-cream-chip)] px-2.5 py-0.5 text-xs font-bold">{p.status}</span>
                      {p.verified && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">Verified</span>}
                      {p.starClass !== null && (
                        <span className="text-xs font-semibold text-amber-700">
                          {p.starClass}★ ({p.starClassConfirmed ? 'Confirmed' : 'Pending confirmation'})
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 text-sm font-bold text-[var(--color-ink)]">{p.name}</h3>
                    <p className="text-xs text-[var(--color-ink-muted)]">
                      {p.area.name}, {p.city.name} · Owner: {p.owner.businessName} ({p.owner.status})
                    </p>
                    {p.rejectionReason && (
                      <p className="mt-1 text-xs font-semibold text-amber-800">Requested changes: {p.rejectionReason}</p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        aria-label={`Google Place ID for ${p.name}`}
                        placeholder="Google Place ID"
                        value={placeDrafts[p.id] ?? p.googlePlaceId ?? ''}
                        onChange={(e) => setPlaceDrafts((d) => ({ ...d, [p.id]: e.target.value }))}
                        className="min-h-[34px] w-56 rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const val = (placeDrafts[p.id] ?? p.googlePlaceId ?? '').trim() || null;
                          void runAction(
                            val ? `Confirmed Google Place ID for ${p.name}.` : `Cleared Google Place ID for ${p.name}.`,
                            () => setAdminPropertyGooglePlace(p.id, val, Boolean(val), accessToken!),
                          );
                        }}
                        className="min-h-[34px] rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs font-semibold hover:border-[var(--color-brand-orange)]"
                      >
                        {p.googlePlaceIdConfirmed ? 'Update Place ID' : 'Confirm Place ID'}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {p.status !== 'ACTIVE' && (
                      <button
                        type="button"
                        onClick={() => void runAction(`Approved property ${p.name}.`, () => approveAdminProperty(p.id, accessToken!))}
                        className="min-h-[36px] rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white"
                      >
                        Approve stay
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(`Updated verified badge on ${p.name}.`, () =>
                          setAdminPropertyVerified(p.id, !p.verified, accessToken!),
                        )
                      }
                      className="min-h-[36px] rounded-lg border border-[var(--color-input-border)] px-3 text-xs font-semibold"
                    >
                      {p.verified ? 'Unverify' : 'Mark verified'}
                    </button>
                    <select
                      aria-label={`Star class for ${p.name}`}
                      value={starVal}
                      onChange={(e) => setStarDrafts((d) => ({ ...d, [p.id]: e.target.value }))}
                      className="min-h-[36px] rounded-lg border border-[var(--color-input-border)] bg-white px-2 text-xs"
                    >
                      {[0, 1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={String(n)}>{n === 0 ? 'Unrated' : `${n}★`}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(`Confirmed star class for ${p.name}.`, () =>
                          setAdminPropertyStarClass(p.id, Number(starVal) || null, Number(starVal) > 0, accessToken!),
                        )
                      }
                      className="min-h-[36px] rounded-lg bg-[var(--color-brand-orange)] px-3 text-xs font-semibold text-white"
                    >
                      Confirm stars
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmCfg({
                          title: `Request changes (${p.name})`,
                          description: 'Returns listing to DRAFT and removes live search visibility until resubmitted.',
                          confirmLabel: 'Request changes',
                          requireReason: true,
                          reasonLabel: 'Required edits',
                          onConfirm: (reason) =>
                            runAction(`Requested changes on ${p.name}.`, () =>
                              requestAdminPropertyChanges(p.id, reason, accessToken!),
                            ),
                        })
                      }
                      className="min-h-[36px] rounded-lg border border-red-300 px-3 text-xs font-semibold text-red-700"
                    >
                      Request changes
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      </div>

      <ConfirmActionModal config={confirmCfg} onClose={() => setConfirmCfg(null)} />
    </AdminShell>
  );
}
