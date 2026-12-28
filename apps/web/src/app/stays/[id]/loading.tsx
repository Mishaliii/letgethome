export default function StayDetailLoading() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 space-y-6" aria-busy="true" aria-label="Loading stay details">
      <div className="h-5 w-64 animate-pulse rounded bg-[var(--color-cream-page)]" />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
        <div className="h-72 animate-pulse rounded-xl bg-[var(--color-cream-page)] sm:col-span-2 sm:h-96" />
        <div className="hidden gap-2 sm:col-span-2 sm:grid sm:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-[188px] animate-pulse rounded-xl bg-[var(--color-cream-page)]" />
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="h-24 animate-pulse rounded-xl bg-[var(--color-cream-page)]" />
          <div className="h-64 animate-pulse rounded-xl bg-[var(--color-cream-page)]" />
        </div>
        <div className="h-[460px] animate-pulse rounded-2xl bg-[var(--color-cream-page)] lg:col-span-1" />
      </div>
    </div>
  );
}
