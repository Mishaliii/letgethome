'use client';

import { AlertTriangle, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') {
      console.error('[AppError]', error);
    }
  }, [error]);

  return (
    <section className="lgh-container py-16 text-center sm:py-24">
      <div className="mx-auto max-w-md rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-[var(--color-brand-orange)] shadow-xs">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-extrabold text-[var(--color-ink)]">Something went wrong</h1>
        <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
          We hit an unexpected issue loading this page. Please try again or return to the home page.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="lgh-interactive inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Retry</span>
          </button>
          <Link
            href="/"
            className="lgh-interactive inline-flex min-h-[44px] items-center rounded-lg border border-[var(--color-input-border)] bg-white px-5 text-sm font-semibold text-[var(--color-ink)]"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </section>
  );
}
