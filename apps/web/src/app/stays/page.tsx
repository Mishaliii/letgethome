import type { Metadata } from 'next';
import { Suspense } from 'react';
import { StaysSearchClient } from '../../components/stays/StaysSearchClient';

export const metadata: Metadata = {
  title: 'Search Stays',
  description: 'Filter verified hourly and daily rooms, homestays, villas, and hotels across Kerala.',
};

export default function StaysPage() {
  return (
    <Suspense fallback={<div className="lgh-container py-12 text-sm text-[var(--color-ink-muted)]">Loading stays...</div>}>
      <StaysSearchClient />
    </Suspense>
  );
}
