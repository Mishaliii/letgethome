import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Saved Stays',
  description: 'View your shortlisted homestays, villas, apartments, and hourly rooms.',
};

export default function WishlistLayout({ children }: { children: ReactNode }) {
  return children;
}
