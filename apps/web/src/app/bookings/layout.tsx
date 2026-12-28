import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'My Bookings',
  description: 'View upcoming, past, and cancelled hourly or daily stays, download invoices, or leave reviews.',
};

export default function BookingsLayout({ children }: { children: ReactNode }) {
  return children;
}
