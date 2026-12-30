export default function AccountLoading() {
  return (
    <div className="lgh-container py-8" aria-busy="true" aria-label="Loading account page">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <div className="h-72 animate-pulse rounded-xl bg-[var(--color-cream-page)] lg:col-span-1" />
        <div className="space-y-4 lg:col-span-3">
          <div className="h-12 animate-pulse rounded-xl bg-[var(--color-cream-page)]" />
          <div className="h-44 animate-pulse rounded-xl bg-[var(--color-cream-page)]" />
          <div className="h-44 animate-pulse rounded-xl bg-[var(--color-cream-page)]" />
        </div>
      </div>
    </div>
  );
}
