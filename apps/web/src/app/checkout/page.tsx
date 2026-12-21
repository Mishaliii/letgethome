import { Suspense } from 'react';
import { CheckoutClient } from '../../components/checkout/CheckoutClient';

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="lgh-container py-12 text-sm text-[var(--color-ink-muted)]">Loading checkout...</div>}>
      <CheckoutClient />
    </Suspense>
  );
}
