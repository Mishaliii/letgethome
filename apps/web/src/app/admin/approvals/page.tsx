'use client';

import type { AdminOwnerListItem, AdminPropertyListItem } from '@letgethome/types';
import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '../../../components/admin/AdminShell';
import {
  approveAdminOwner,
  approveAdminProperty,
  fetchAdminOwners,
  fetchAdminProperties,
  rejectAdminOwner,
  rejectAdminProperty,
  setAdminPropertyGooglePlace,
  setAdminPropertyStarClass,
  setAdminPropertyVerified,
  verifyAdminDocument,
} from '../../../lib/admin-api';
import { useAuth } from '../../../lib/auth-store';
import { openProtectedFile } from '../../../lib/protected-file';

export default function AdminApprovalsPage() {
  const { accessToken, user } = useAuth();
  const [owners, setOwners] = useState<AdminOwnerListItem[]>([]);
  const [properties, setProperties] = useState<AdminPropertyListItem[]>([]);
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [starDrafts, setStarDrafts] = useState<Record<string, string>>({});
  const [placeDrafts, setPlaceDrafts] = useState<Record<string, string>>({});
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
    <AdminShell title="Owners & property approvals" subtitle="Verify KYC documents, approve partners/stays, toggle Verified badges, and confirm star classes.">
      <div className="space-y-8">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}
        {msg && <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{msg}</div>}

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-[var(--color-ink)]">Partner owners ({owners.length})</h2>
          {owners.map((o) => (
            <article key={o.id} className="rounded-xl border border-[var(--color-card-border)] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-[var(--color-ink)]">{o.businessName}</h3>
                    <span className="rounded-full bg-[var(--color-cream-chip)] px-2.5 py-0.5 text-xs font-bold">{o.status}</span>
                  </div>
                  <p className="text-xs text-[var(--color-ink-muted)]">
                    {o.user.name} · {o.user.email} · {o._count.properties} properties
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {o.status !== 'APPROVED' && (
                    <button
                      type="button"
                      onClick={() => void runAction(`Approved owner ${o.businessName}.`, () => approveAdminOwner(o.id, accessToken!))}
                      className="min-h-[36px] rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white"
                    >
                      Approve owner
                    </button>
                  )}
                  <input
                    type="text"
                    placeholder="Reject reason"
                    value={rejectReasons[o.id] ?? ''}
                    onChange={(e) => setRejectReasons((p) => ({ ...p, [o.id]: e.target.value }))}
                    className="min-h-[36px] rounded-lg border border-[var(--color-input-border)] px-2.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void runAction(`Rejected owner ${o.businessName}.`, () =>
                        rejectAdminOwner(o.id, rejectReasons[o.id] || 'Incomplete verification', accessToken!),
                      )
                    }
                    className="min-h-[36px] rounded-lg border border-red-300 px-3 text-xs font-semibold text-red-700"
                  >
                    Suspend
                  </button>
                </div>
              </div>

              {o.documents.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--color-divider)] pt-2 text-xs">
                  {o.documents.map((doc) => (
                    <div key={doc.id} className="flex items-center gap-2 rounded-lg bg-[var(--color-cream-page)] px-2.5 py-1.5">
                      <span>{doc.docType} ({doc.status})</span>
                      {doc.storageKey.startsWith('docs/') && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!accessToken) return;
                            void openProtectedFile(`/api/v1/files/local/${doc.storageKey}`, accessToken).catch((err) =>
                              setError(err instanceof Error ? err.message : 'Unable to open document.'),
                            );
                          }}
                          className="font-bold text-[var(--color-brand-orange)] underline"
                        >
                          View
                        </button>
                      )}
                      {doc.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void runAction('Document verified.', () => verifyAdminDocument(doc.id, 'VERIFIED', accessToken!))}
                            className="font-bold text-emerald-700 underline"
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => void runAction('Document rejected.', () => verifyAdminDocument(doc.id, 'REJECTED', accessToken!))}
                            className="font-bold text-red-700 underline"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}
        </section>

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
                      {p.googlePlaceId && (
                        <span className="text-[11px] font-semibold text-[var(--color-ink-muted)]">
                          {p.googlePlaceIdConfirmed ? 'Confirmed' : 'Pending confirmation'}
                        </span>
                      )}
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
                        void runAction(`Rejected ${p.name} to DRAFT.`, () =>
                          rejectAdminProperty(p.id, rejectReasons[p.id] || 'Needs listing edits', accessToken!),
                        )
                      }
                      className="min-h-[36px] rounded-lg border border-red-300 px-3 text-xs font-semibold text-red-700"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      </div>
    </AdminShell>
  );
}
