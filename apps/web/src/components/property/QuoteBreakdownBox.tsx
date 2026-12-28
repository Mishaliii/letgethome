import type { QuoteResponse } from '@letgethome/types';

export function QuoteBreakdownBox({
  quote,
  quoteLoading,
  quoteError,
  initialTariffPaise,
}: {
  quote: QuoteResponse | null;
  quoteLoading: boolean;
  quoteError: string;
  initialTariffPaise?: number | null;
}) {
  return (
    <div className="mt-3 min-h-[112px] rounded-xl bg-[var(--color-cream-page)] p-3 text-xs">
      {quoteLoading && !quote ? (
        <div className="space-y-2">
          {typeof initialTariffPaise === 'number' && initialTariffPaise > 0 && (
            <div className="flex justify-between font-semibold text-[var(--color-ink)]">
              <span className="text-[var(--color-ink-muted)]">Starting room tariff</span>
              <span>₹{(initialTariffPaise / 100).toFixed(2)}</span>
            </div>
          )}
          <p className="text-[var(--color-ink-muted)]">Calculating live GST &amp; final total...</p>
        </div>
      ) : quoteError ? (
        <p className="text-red-600">{quoteError}</p>
      ) : quote ? (
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-[var(--color-ink-muted)]">Base fare</span>
            <span>₹{(quote.baseAmountPaise / 100).toFixed(2)}</span>
          </div>
          {quote.discountPaise > 0 && (
            <div className="flex justify-between text-green-700">
              <span>Coupon discount</span>
              <span>-₹{(quote.discountPaise / 100).toFixed(2)}</span>
            </div>
          )}
          {quote.walletUsedPaise > 0 && (
            <div className="flex justify-between text-green-700">
              <span>Wallet credit</span>
              <span>-₹{(quote.walletUsedPaise / 100).toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-[var(--color-ink-muted)]">
              GST ({quote.gstRateBps / 100}%{process.env.NEXT_PUBLIC_SHOW_TODO === 'true' ? ' TODO-confirm' : ''})
            </span>
            <span>₹{(quote.gstPaise / 100).toFixed(2)}</span>
          </div>
          <div className="flex justify-between border-t border-[var(--color-divider)] pt-1.5 text-sm font-extrabold text-[var(--color-ink)]">
            <span>Total</span>
            <span>₹{(quote.totalAmountPaise / 100).toFixed(2)}</span>
          </div>
        </div>
      ) : (
        <p className="text-[var(--color-ink-muted)]">Select a room and slot to see live pricing.</p>
      )}
    </div>
  );
}
