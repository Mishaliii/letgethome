import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'My Account',
  description: 'Manage your profile details, saved referrals, and account password.',
};

export default function AccountLayout({ children }: { children: ReactNode }) {
  return children;
}
