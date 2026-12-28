export default function HomeLoading() {
  return (
    <div className="space-y-8 pb-12" aria-busy="true" aria-label="Loading stays">
      <div className="h-[460px] w-full animate-pulse bg-[var(--color-cream-page)]" />
      <div className="lgh-container grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <div key={n} className="h-20 animate-pulse rounded-xl bg-[var(--color-cream-page)]" />
        ))}
      </div>
      <div className="lgh-container grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <div key={n} className="h-80 animate-pulse rounded-[10px] bg-[var(--color-cream-page)]" />
        ))}
      </div>
    </div>
  );
}
