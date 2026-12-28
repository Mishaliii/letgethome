import type { Metadata } from 'next';
import { ComingSoonPage } from '../../components/shared/ComingSoonPage';

export const metadata: Metadata = {
  title: 'Offers & Coupons',
  description: 'View active coupons and promotional discounts on Let Get Home.',
};

export default function OffersPage() {
  return (
    <ComingSoonPage
      title="Offers & Coupons"
      description="A dedicated offers and coupon directory is coming soon. Active coupons are shown on the home page."
    />
  );
}
