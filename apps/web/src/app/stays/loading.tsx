export default function StaysLoading() {
  return (
    <div className="lgh-container py-8 space-y-6" aria-busy="true" aria-label="Loading search results">
      <div className="h-14 animate-pulse rounded-xl bg-[var(--color-cream-page)]" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <div className="h-96 animate-pulse rounded-xl bg-[var(--color-cream-page)] lg:col-span-1" />
        <div className="space-y-4 lg:col-span-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-52 animate-pulse rounded-[10px] bg-[var(--color-cream-page)]" />
          ))}
        </div>
      </div>
    </div>
  );
}
