'use client';

import type { AdminOwnerListItem } from '@letgethome/types';
import {
  approveAdminOwner,
  reinstateAdminOwner,
  rejectAdminOwner,
  reopenAdminOwner,
  suspendAdminOwner,
  verifyAdminDocument,
} from '../../lib/admin-api';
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
        <article
          key={o.id}
          data-testid={`admin-owner-row-${o.id}`}
          data-owner-status={o.status}
          className="rounded-xl border border-[var(--color-card-border)] bg-white p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[var(--color-ink)]">{o.businessName}</h3>
                <span className="rounded-full bg-[var(--color-cream-chip)] px-2.5 py-0.5 text-xs font-bold">
                  {o.status}
                </span>
              </div>
              <p className="text-xs text-[var(--color-ink-muted)]">
                {o.user.name} · {o.user.email} · {o._count.properties} properties
              </p>
              {o.rejectionReason && (
                <p className="mt-1 text-xs font-semibold text-amber-800">Note: {o.rejectionReason}</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {o.status === 'PENDING' && (
                <>
                  <button
                    type="button"
                    onClick={() => void onAction(`Approved owner ${o.businessName}.`, () => approveAdminOwner(o.id, accessToken))}
                    className="min-h-[36px] rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white"
                  >
                    Approve owner
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onConfirmAction({
                        title: `Request more documents (${o.businessName})`,
                        description: 'Ask the owner for missing or clearer KYC documents.',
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
                        title: `Reject ${o.businessName}`,
                        description: 'Reject this pending application with a reason. Reopen review is required before approval.',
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
                </>
              )}

              {o.status === 'APPROVED' && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onConfirmAction({
                        title: `Request more documents (${o.businessName})`,
                        description: 'Ask this approved owner for updated KYC or tax documents.',
                        confirmLabel: 'Request documents',
                        tone: 'primary',
                        requireReason: true,
                        reasonLabel: 'Documents needed (required)',
                        reasonPlaceholder: 'e.g. Please upload renewed trade license.',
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
                        title: `Suspend ${o.businessName}`,
                        description: 'Suspending this owner disables creating or managing properties until reinstated.',
                        confirmLabel: 'Suspend owner',
                        requireReason: true,
                        onConfirm: (reason) =>
                          onAction(`Suspended owner ${o.businessName}.`, () =>
                            suspendAdminOwner(o.id, reason, accessToken),
                          ),
                      })
                    }
                    className="min-h-[36px] rounded-lg border border-red-300 px-3 text-xs font-semibold text-red-700"
                  >
                    Suspend
                  </button>
                </>
              )}

              {o.status === 'REJECTED' && (
                <button
                  type="button"
                  onClick={() =>
                    onConfirmAction({
                      title: `Reopen review (${o.businessName})`,
                      description: 'Return this rejected owner to PENDING review with a required reason.',
                      confirmLabel: 'Reopen review',
                      tone: 'primary',
                      requireReason: true,
                      reasonLabel: 'Reopen reason (required)',
                      reasonPlaceholder: 'e.g. Owner shared revised KYC details via support.',
                      onConfirm: (reason) =>
                        onAction(`Reopened review for ${o.businessName}.`, () =>
                          reopenAdminOwner(o.id, reason, accessToken),
                        ),
                    })
                  }
                  className="min-h-[36px] rounded-lg border border-amber-500 bg-amber-50 px-3 text-xs font-semibold text-amber-900"
                >
                  Reopen review
                </button>
              )}

              {o.status === 'SUSPENDED' && (
                <button
                  type="button"
                  onClick={() =>
                    onConfirmAction({
                      title: `Reinstate ${o.businessName}`,
                      description: 'Restore this suspended owner back to APPROVED status.',
                      confirmLabel: 'Reinstate owner',
                      tone: 'primary',
                      requireReason: false,
                      reasonLabel: 'Reinstate note (optional)',
                      onConfirm: (reason) =>
                        onAction(`Reinstated owner ${o.businessName}.`, () =>
                          reinstateAdminOwner(o.id, reason, accessToken),
                        ),
                    })
                  }
                  className="min-h-[36px] rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white"
                >
                  Reinstate
                </button>
              )}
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
