import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Wallet',
  description: 'Check your Let Get Home wallet credit balance from cashback, refunds, and gift cards.',
};

export default function WalletLayout({ children }: { children: ReactNode }) {
  return children;
}
