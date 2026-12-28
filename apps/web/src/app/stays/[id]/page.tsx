import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PropertyDetailClient } from '../../../components/property/PropertyDetailClient';
import { fetchServerPropertyBundle } from '../../../lib/server-api';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const bundle = await fetchServerPropertyBundle(id);
  const prop = bundle?.property;
  if (!prop) {
    return {
      title: 'Stay Details',
      description: 'View rooms, hourly and daily prices, amenities, and guest reviews on Let Get Home.',
    };
  }
  return {
    title: `${prop.name} — ${prop.city.name}`,
    description: prop.description || `Book ${prop.name} in ${prop.area.name}, ${prop.city.name} by the hour or day.`,
  };
}

export default async function PropertyDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ssr?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const initialBundle = sp?.ssr === '0' ? null : await fetchServerPropertyBundle(id);

  return (
    <Suspense fallback={<div className="lgh-container py-12 text-sm text-[var(--color-ink-muted)]">Loading stay...</div>}>
      <PropertyDetailClient propertyId={id} initialBundle={initialBundle} />
    </Suspense>
  );
}
