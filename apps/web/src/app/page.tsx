import { HomePageClient } from '../components/home/HomePageClient';
import { fetchServerHomeData } from '../lib/server-api';

export const dynamic = 'force-dynamic';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ ssr?: string }>;
}) {
  const sp = await searchParams;
  const initialData =
    sp?.ssr === '0'
      ? { ok: false, stays: [], coupons: [], collections: [] }
      : await fetchServerHomeData();

  return <HomePageClient initialData={initialData} />;
}
