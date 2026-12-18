import Link from 'next/link';

interface ComingSoonPageProps {
  title: string;
  description: string;
  summary?: string;
}

export function ComingSoonPage({ title, description, summary }: ComingSoonPageProps) {
  return (
    <section className="lgh-container py-16">
      <div className="mx-auto max-w-2xl rounded-2xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-8 text-center">
        <span className="inline-block rounded-full bg-[var(--color-cream-chip)] px-3 py-1 text-xs font-bold uppercase tracking-wide text-[var(--color-brand-orange)]">
          Coming soon
        </span>
        <h1 className="mt-4 text-3xl font-extrabold text-[var(--color-ink)]">{title}</h1>
        <p className="mt-3 text-sm text-[var(--color-ink-muted)] sm:text-base">{description}</p>
        {summary && (
          <p className="mt-4 rounded-lg border border-[var(--color-card-border)] bg-white px-4 py-3 text-xs text-[var(--color-ink)]">
            {summary}
          </p>
        )}
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--color-brand-orange)] px-5 text-sm font-semibold text-white hover:opacity-95"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </section>
  );
}
