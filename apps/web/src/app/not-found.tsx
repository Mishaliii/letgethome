import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <section className="lgh-container py-16 text-center sm:py-24">
      <div className="mx-auto max-w-md rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-8">
        <p className="text-xs font-bold uppercase tracking-widest text-[var(--color-brand-orange)]">
          404
        </p>
        <h1 className="mt-2 text-2xl font-extrabold text-[var(--color-ink)]">Page not found</h1>
        <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
          The page you are looking for does not exist or may have moved.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white"
          >
            Back to Home
          </Link>
          <Link
            href="/stays"
            className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--color-input-border)] bg-white px-5 text-sm font-semibold text-[var(--color-ink)]"
          >
            Browse stays
          </Link>
        </div>
      </div>
    </section>
  );
}
