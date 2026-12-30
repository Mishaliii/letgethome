import type { Metadata } from 'next';
import { Suspense } from 'react';
import { StaysSearchClient } from '../../components/stays/StaysSearchClient';
import StaysLoading from './loading';

export const metadata: Metadata = {
  title: 'Search Stays',
  description: 'Filter verified hourly and daily rooms, homestays, villas, and hotels across Kerala.',
};

export default function StaysPage() {
  return (
    <Suspense fallback={<StaysLoading />}>
      <StaysSearchClient />
    </Suspense>
  );
}
