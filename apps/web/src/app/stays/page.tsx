import { Suspense } from 'react';
import { StaysSearchClient } from '../../components/stays/StaysSearchClient';

export default function StaysPage() {
  return (
    <Suspense fallback={<div className="lgh-container py-12 text-sm text-[var(--color-ink-muted)]">Loading stays...</div>}>
      <StaysSearchClient />
    </Suspense>
  );
}
