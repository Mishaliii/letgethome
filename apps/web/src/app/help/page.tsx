import type { Metadata } from 'next';
import { ComingSoonPage } from '../../components/shared/ComingSoonPage';

export const metadata: Metadata = {
  title: 'Help & FAQs',
  description: 'Find answers about hourly and daily bookings, cancellations, and guest support.',
};

export default function HelpPage() {
  return (
    <ComingSoonPage
      title="Help & FAQs"
      description="The full Help centre and chat assistant are coming soon. You can request a callback from the home page."
    />
  );
}
