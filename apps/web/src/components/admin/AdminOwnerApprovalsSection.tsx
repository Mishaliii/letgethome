'use client';

import type { AdminOwnerListItem } from '@letgethome/types';
import { approveAdminOwner, rejectAdminOwner, verifyAdminDocument } from '../../lib/admin-api';
import { requestAdminOwnerDocuments } from '../../lib/admin-control-api';
import { openProtectedFile } from '../../lib/protected-file';
import type { ConfirmActionConfig } from './ConfirmActionModal';

export function AdminOwnerApprovalsSection({
  owners,
  accessToken,
  onAction,
  onConfirmAction,
  onError,
}: {
  owners: AdminOwnerListItem[];
  accessToken: string;
  onAction: (label: string, fn: () => Promise<unknown>) => Promise<void>;
  onConfirmAction: (cfg: ConfirmActionConfig) => void;
  onError: (msg: string) => void;
}) {
  return (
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
              {o.rejectionReason && (
                <p className="mt-1 text-xs font-semibold text-amber-800">Note: {o.rejectionReason}</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {o.status !== 'APPROVED' && (
                <button
                  type="button"
                  onClick={() => void onAction(`Approved owner ${o.businessName}.`, () => approveAdminOwner(o.id, accessToken))}
                  className="min-h-[36px] rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white"
                >
                  Approve owner
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onConfirmAction({
                    title: `Request more documents (${o.businessName})`,
                    description: 'Send a notification to the owner explaining which KYC documents are required.',
                    confirmLabel: 'Request documents',
                    tone: 'primary',
                    requireReason: true,
                    reasonLabel: 'Documents needed (required)',
                    reasonPlaceholder: 'e.g. Please upload clear PAN card and GST certificate.',
                    onConfirm: (reason) =>
                      onAction(`Requested more documents from ${o.businessName}.`, () =>
                        requestAdminOwnerDocuments(o.id, { reason }, accessToken),
                      ),
                  })
                }
                className="min-h-[36px] rounded-lg border border-amber-400 bg-amber-50 px-3 text-xs font-semibold text-amber-900"
              >
                Request docs
              </button>
              <button
                type="button"
                onClick={() =>
                  onConfirmAction({
                    title: `Reject / Suspend ${o.businessName}`,
                    description: 'Suspending this owner blocks new listings until re-approved.',
                    confirmLabel: 'Reject owner',
                    requireReason: true,
                    onConfirm: (reason) =>
                      onAction(`Rejected owner ${o.businessName}.`, () =>
                        rejectAdminOwner(o.id, reason, accessToken),
                      ),
                  })
                }
                className="min-h-[36px] rounded-lg border border-red-300 px-3 text-xs font-semibold text-red-700"
              >
                Reject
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
                        void openProtectedFile(`/api/v1/files/local/${doc.storageKey}`, accessToken).catch((err) =>
                          onError(err instanceof Error ? err.message : 'Unable to open document.'),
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
                        onClick={() => void onAction('Document verified.', () => verifyAdminDocument(doc.id, 'VERIFIED', accessToken))}
                        className="font-bold text-emerald-700 underline"
                      >
                        Verify
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onConfirmAction({
                            title: 'Reject KYC document',
                            description: `Mark ${doc.docType} document as REJECTED?`,
                            confirmLabel: 'Reject document',
                            onConfirm: () => onAction('Document rejected.', () => verifyAdminDocument(doc.id, 'REJECTED', accessToken)),
                          })
                        }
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
  );
}
