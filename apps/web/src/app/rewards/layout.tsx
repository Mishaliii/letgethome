import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Rewards & Referrals',
  description: 'Track your loyalty tier progress, cashback perks, and referral invite rewards.',
};

export default function RewardsLayout({ children }: { children: ReactNode }) {
  return children;
}
