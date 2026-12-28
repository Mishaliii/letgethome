import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Gift Cards',
  description: 'Buy digital stay gift cards or redeem a gift card code into your Let Get Home wallet.',
};

export default function GiftCardsLayout({ children }: { children: ReactNode }) {
  return children;
}
