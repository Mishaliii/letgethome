'use client';

export function StaysEmptyCard({
  mode,
  onClearAll,
  onSwitchMode,
}: {
  mode: 'HOURLY' | 'DAILY';
  onClearAll: () => void;
  onSwitchMode: () => void;
}) {
  return (
    <div className="lgh-fade-in rounded-xl border border-[var(--color-card-border)] bg-[var(--color-cream-page)] p-8 text-center">
      <p className="text-sm font-medium text-[var(--color-ink)]">No stays matched those filters.</p>
      <p className="mt-1 text-xs text-[var(--color-ink-muted)]">Try clearing filters or switching Hourly / Daily mode.</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={onClearAll}
          className="lgh-interactive min-h-[40px] rounded-lg bg-[var(--color-brand-orange)] px-4 text-xs font-semibold text-white"
        >
          Clear all filters
        </button>
        <button
          type="button"
          onClick={onSwitchMode}
          className="lgh-interactive min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-4 text-xs font-semibold text-[var(--color-ink)]"
        >
          Switch to {mode === 'HOURLY' ? 'Daily' : 'Hourly'} stays
        </button>
      </div>
    </div>
  );
}
