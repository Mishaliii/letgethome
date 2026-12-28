import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Sign In',
  description: 'Sign in or create an account as a User or Property Partner on Let Get Home.',
};

export default function SignInLayout({ children }: { children: ReactNode }) {
  return children;
}
