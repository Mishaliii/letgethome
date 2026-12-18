import { ComingSoonPage } from '../../components/shared/ComingSoonPage';

export default async function StaysPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const activeFilters = Object.entries(params)
    .filter(([, v]) => typeof v === 'string' && v.trim() !== '')
    .map(([k, v]) => `${k}: ${v}`)
    .join(' · ');

  return (
    <ComingSoonPage
      title="Search & Stays"
      description="The full stays search results and property booking flow are arriving in the next slice."
      summary={activeFilters ? `Search filters: ${activeFilters}` : undefined}
    />
  );
}
