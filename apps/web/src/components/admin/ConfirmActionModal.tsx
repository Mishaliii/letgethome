'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export interface ConfirmActionConfig {
  title: string;
  description: string;
  confirmLabel?: string;
  tone?: 'danger' | 'primary';
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  onConfirm: (reason: string) => Promise<void> | void;
}

export function ConfirmActionModal({
  config,
  onClose,
}: {
  config: ConfirmActionConfig | null;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!config) return;
    setReason('');
    setErr('');
    setBusy(false);
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [config, busy, onClose]);

  if (!config) return null;

  async function handleConfirm() {
    if (!config) return;
    const trimmed = reason.trim();
    if (config.requireReason && trimmed.length < 3) {
      setErr('Please enter at least 3 characters for the reason.');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      await config.onConfirm(trimmed);
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Action failed.');
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-action-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--color-card-border)] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-cream-chip)] text-[var(--color-brand-orange)]">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 id="confirm-action-title" className="text-base font-extrabold text-[var(--color-ink)]">
              {config.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close confirmation dialog"
            className="rounded-lg p-1 text-[var(--color-ink-muted)] hover:bg-[var(--color-cream-page)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-3 text-sm text-[var(--color-ink-muted)]">{config.description}</p>

        {config.requireReason && (
          <div className="mt-4">
            <label htmlFor="confirm-action-reason" className="block text-xs font-bold text-[var(--color-ink)]">
              {config.reasonLabel ?? 'Reason (required for audit log)'}
            </label>
            <textarea
              id="confirm-action-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={config.reasonPlaceholder ?? 'Explain why this action is being taken...'}
              className="mt-1.5 w-full rounded-xl border border-[var(--color-input-border)] px-3 py-2 text-xs text-[var(--color-ink)]"
            />
          </div>
        )}

        {err && (
          <p className="mt-2 text-xs font-semibold text-red-700" role="alert">
            {err}
          </p>
        )}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onClose}
            disabled={busy}
            className="min-h-[38px] rounded-xl border border-[var(--color-input-border)] px-4 text-xs font-semibold text-[var(--color-ink)]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleConfirm()}
            className={`min-h-[38px] rounded-xl px-4 text-xs font-bold text-white disabled:opacity-60 ${
              config.tone === 'primary' ? 'bg-[var(--color-brand-orange)]' : 'bg-red-700 hover:bg-red-800'
            }`}
          >
            {busy ? 'Working...' : (config.confirmLabel ?? 'Confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}
