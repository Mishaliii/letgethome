import type { Metadata } from 'next';
import { ComingSoonPage } from '../../components/shared/ComingSoonPage';

export const metadata: Metadata = {
  title: 'Collections',
  description: 'Explore curated collections of hourly and daily stays across Kerala.',
};

export default function CollectionsPage() {
  return (
    <ComingSoonPage
      title="Collections"
      description="Curated stay collections across Kerala are coming soon."
    />
  );
}
