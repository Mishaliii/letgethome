'use client';

import type { OwnerDocumentItem, OwnerPropertySummary } from '@letgethome/types';
import { Upload } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { OwnerShell } from '../../../components/owner/OwnerShell';
import { useAuth } from '../../../lib/auth-store';
import {
  createOwnerDocument,
  fetchOwnerDocuments,
  fetchOwnerProperties,
  uploadOwnerFile,
} from '../../../lib/owner-api';
import { openProtectedFile } from '../../../lib/protected-file';

const SHOW_TODO = process.env.NEXT_PUBLIC_SHOW_TODO === 'true';

export default function OwnerDocumentsPage() {
  const { accessToken, user } = useAuth();
  const [docs, setDocs] = useState<OwnerDocumentItem[]>([]);
  const [properties, setProperties] = useState<OwnerPropertySummary[]>([]);
  const [docType, setDocType] = useState('BUSINESS_ID');
  const [propertyId, setPropertyId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadDocs = useCallback(async () => {
    if (!accessToken || user?.role !== 'OWNER') return;
    try {
      setDocs(await fetchOwnerDocuments(accessToken));
      if (user.ownerStatus === 'APPROVED') {
        setProperties(await fetchOwnerProperties(accessToken));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load documents.');
    }
  }, [accessToken, user?.ownerStatus, user?.role]);

  useEffect(() => {
    void loadDocs();
  }, [loadDocs]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken || !file) return;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const uploaded = await uploadOwnerFile(file, 'docs', accessToken);
      await createOwnerDocument(
        { docType, storageKey: uploaded.storageKey, ...(propertyId ? { propertyId } : {}) },
        accessToken,
      );
      setFile(null);
      setMsg('Document uploaded and queued for admin verification.');
      await loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload document.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <OwnerShell
      allowPending
      title="KYC & property documents"
      subtitle="Upload business ID, trade licence, or ownership proof for verification."
    >
      <div className="space-y-6">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}
        {msg && <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{msg}</div>}

        <form onSubmit={handleUpload} className="space-y-4 rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select value={docType} onChange={(e) => setDocType(e.target.value)} aria-label="Document type" className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm">
              <option value="BUSINESS_ID">Business / Owner ID</option>
              <option value="PROPERTY_DEED">Ownership / Lease proof</option>
              <option value="LOCAL_PERMIT">Local Tourism / Homestay Permit</option>
              <option value="GST_CERT">GST Certificate</option>
            </select>

            <select value={propertyId} onChange={(e) => setPropertyId(e.target.value)} aria-label="Property optional" className="min-h-[44px] rounded-lg border border-[var(--color-input-border)] bg-white px-3 text-sm">
              <option value="">Owner KYC (all properties)</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[var(--color-brand-orange)] bg-white p-4 text-sm">
            <Upload className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
            <span>{file ? file.name : 'Choose PDF, JPEG, PNG, or WebP document (max 5 MB)'}</span>
            <input
              type="file"
              required
              accept="application/pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="sr-only"
            />
          </label>
          {SHOW_TODO && (
            <p className="text-[11px] text-[var(--color-ink-muted)]">
              TODO-confirm: Exact mandatory KYC document types pending legal sign-off.
            </p>
          )}
          <button type="submit" disabled={busy || !file} className="min-h-[44px] rounded-lg bg-[var(--color-brand-orange)] px-6 text-sm font-semibold text-white disabled:opacity-60">
            {busy ? 'Uploading...' : 'Upload document'}
          </button>
        </form>

        <div className="rounded-xl border border-[var(--color-card-border)] bg-white p-5">
          <h2 className="text-base font-bold">Uploaded documents</h2>
          {docs.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--color-ink-muted)]">No documents uploaded yet.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {docs.map((d) => (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-divider)] px-4 py-3 text-sm">
                  <div>
                    <p className="font-bold">{d.docType}{d.propertyName ? ` · ${d.propertyName}` : ''}</p>
                    <button
                      type="button"
                      onClick={() => {
                        if (!accessToken) return;
                        void openProtectedFile(d.url, accessToken).catch((err) =>
                          setError(err instanceof Error ? err.message : 'Unable to open document.'),
                        );
                      }}
                      className="text-xs text-[var(--color-brand-orange)] underline"
                    >
                      View file
                    </button>
                  </div>
                  <span className="rounded-full bg-[var(--color-cream-chip)] px-3 py-1 text-xs font-bold">{d.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </OwnerShell>
  );
}
