'use client';

import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { useDialogFocusTrap } from '../support/dialog-focus';

export function FilterDrawer({
  open,
  onClose,
  totalCount,
  children,
}: {
  open: boolean;
  onClose: () => void;
  totalCount?: number;
  children: ReactNode;
}) {
  const drawerRef = useRef<HTMLDivElement>(null);
  useDialogFocusTrap(open, drawerRef, onClose);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex lg:hidden">
      <div
        className="lgh-fade-in fixed inset-0 bg-black/45"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Filter stays"
        tabIndex={-1}
        className="lgh-page-enter relative z-10 flex h-full w-[min(90vw,360px)] flex-col bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--color-divider)] px-4 py-3">
          <h2 className="text-base font-extrabold text-[var(--color-ink)]">Filter stays</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters drawer"
            className="lgh-interactive inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[var(--color-input-border)] text-[var(--color-ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-y-contain p-4">{children}</div>

        <div className="border-t border-[var(--color-divider)] bg-white p-4">
          <button
            type="button"
            onClick={onClose}
            className="lgh-interactive min-h-[44px] w-full rounded-lg bg-[var(--color-brand-orange)] text-sm font-bold text-white"
          >
            {typeof totalCount === 'number' ? `Show ${totalCount} stays` : 'Show stays'}
          </button>
        </div>
      </div>
    </div>
  );
}
