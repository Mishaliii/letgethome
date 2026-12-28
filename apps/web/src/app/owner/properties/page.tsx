'use client';

import type { CatalogMetaResponse, OwnerPropertySummary } from '@letgethome/types';
import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { OwnerShell } from '../../../components/owner/OwnerShell';
import { PropertyEditorForm } from '../../../components/owner/PropertyEditorForm';
import { ApiError } from '../../../lib/api-client';
import { useAuth } from '../../../lib/auth-store';
import {
  fetchCatalogMeta,
  fetchOwnerProperties,
  submitOwnerProperty,
} from '../../../lib/owner-api';

export default function OwnerPropertiesPage() {
  const { accessToken, user } = useAuth();
  const [properties, setProperties] = useState<OwnerPropertySummary[]>([]);
  const [meta, setMeta] = useState<CatalogMetaResponse | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<OwnerPropertySummary | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    if (!accessToken || user?.ownerStatus !== 'APPROVED') return;
    setError('');
    try {
      const [props, catalogMeta] = await Promise.all([
        fetchOwnerProperties(accessToken),
        fetchCatalogMeta(),
      ]);
      setProperties(props);
      setMeta(catalogMeta);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load properties.');
    }
  }, [accessToken, user?.ownerStatus]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleSubmitReview(propertyId: string) {
    if (!accessToken) return;
    setBusyId(propertyId);
    setError('');
    setFieldErrors({});
    try {
      await submitOwnerProperty(propertyId, accessToken);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit property for review.');
      if (err instanceof ApiError && err.fieldErrors) {
        setFieldErrors(err.fieldErrors);
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <OwnerShell title="My properties" subtitle="Create listings, upload photos, and submit stays for admin approval.">
      <div className="space-y-5">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
            <p className="font-semibold">{error}</p>
            {Object.keys(fieldErrors).length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
                {Object.entries(fieldErrors).map(([field, msg]) => (
                  <li key={field}>
                    <strong className="capitalize">{field}:</strong> {msg}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add property</span>
          </button>
        </div>

        {showForm && meta && accessToken && (
          <PropertyEditorForm
            meta={meta}
            editing={editing}
            accessToken={accessToken}
            onCancel={() => {
              setShowForm(false);
              setEditing(null);
            }}
            onSaved={async () => {
              setShowForm(false);
              setEditing(null);
              await loadData();
            }}
          />
        )}

        {properties.length === 0 ? (
          <p className="rounded-xl border border-[var(--color-card-border)] bg-white p-6 text-sm text-[var(--color-ink-muted)]">
            No properties yet. Click Add property to create your first listing.
          </p>
        ) : (
          <div className="space-y-4">
            {properties.map((p) => {
              const cover = p.photos[0]?.url;
              return (
                <article
                  key={p.id}
                  className="flex flex-col gap-4 rounded-xl border border-[var(--color-card-border)] bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-4">
                    <div className="h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-[#EFE6D8] to-[#D6C3A8]">
                      {cover && <img src={cover} alt={p.name} className="h-full w-full object-cover" />}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[var(--color-brand-orange)]">{p.referenceCode}</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            p.status === 'DRAFT' && p.rejectionReason
                              ? 'bg-red-100 text-red-800'
                              : p.status === 'ACTIVE'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-[var(--color-cream-chip)] text-[var(--color-ink)]'
                          }`}
                        >
                          {p.status === 'DRAFT' && p.rejectionReason ? 'REJECTED' : p.status}
                        </span>
                      </div>
                      <h2 className="text-base font-bold text-[var(--color-ink)]">{p.name}</h2>
                      <p className="text-xs text-[var(--color-ink-muted)]">
                        {p.area?.name}, {p.city?.name} · {p.photos.length} photos · {p.rooms.length} rooms
                      </p>
                      {p.rejectionReason && (
                        <p className="mt-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-800">
                          Admin feedback: {p.rejectionReason}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(p);
                        setShowForm(true);
                      }}
                      className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] px-4 text-xs font-semibold text-[var(--color-ink)]"
                    >
                      {p.status === 'DRAFT' && p.rejectionReason ? 'Edit & fix' : 'Edit'}
                    </button>
                    {p.status === 'DRAFT' && (
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => void handleSubmitReview(p.id)}
                        className="min-h-[40px] rounded-lg bg-[var(--color-dark-panel)] px-4 text-xs font-semibold text-white disabled:opacity-60"
                      >
                        {busyId === p.id
                          ? 'Submitting...'
                          : p.rejectionReason
                            ? 'Resubmit for approval'
                            : 'Submit for approval'}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </OwnerShell>
  );
}
