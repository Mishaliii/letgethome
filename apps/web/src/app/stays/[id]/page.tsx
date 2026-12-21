import { Suspense } from 'react';
import { PropertyDetailClient } from '../../../components/property/PropertyDetailClient';

export default async function PropertyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="lgh-container py-12 text-sm text-[var(--color-ink-muted)]">Loading stay...</div>}>
      <PropertyDetailClient propertyId={id} />
    </Suspense>
  );
}
