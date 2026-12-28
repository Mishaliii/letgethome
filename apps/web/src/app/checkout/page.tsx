import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CheckoutClient } from '../../components/checkout/CheckoutClient';

export const metadata: Metadata = {
  title: 'Checkout',
  description: 'Review your stay quote, apply coupons or wallet credit, and confirm your booking.',
};

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="lgh-container py-12 text-sm text-[var(--color-ink-muted)]">Loading checkout...</div>}>
      <CheckoutClient />
    </Suspense>
  );
}
