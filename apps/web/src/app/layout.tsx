import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import { Footer } from '../components/layout/Footer';
import { Header } from '../components/layout/Header';
import { RouteSmoothProvider } from '../components/layout/RouteSmoothProvider';
import { ToastProvider } from '../components/shared/ToastProvider';
import { CallbackModal } from '../components/support/CallbackModal';
import { ChatWidget } from '../components/support/ChatWidget';
import { SupportProvider } from '../components/support/SupportContext';
import { AuthProvider } from '../lib/auth-store';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
});

export const metadata: Metadata = {
  title: {
    default: 'Let Get Home — Hourly & Daily Stays in Kerala',
    template: '%s | Let Get Home',
  },
  description: 'Book verified rooms, homestays, villas, and hotels in Kerala by the hour or by the day.',
  icons: {
    icon: '/icon.png',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={jakarta.variable}>
      <body className="min-h-screen bg-white text-[var(--color-ink)] antialiased">
        <AuthProvider>
          <ToastProvider>
            <SupportProvider>
              <Header />
              <RouteSmoothProvider>{children}</RouteSmoothProvider>
              <Footer />
              <ChatWidget />
              <CallbackModal />
            </SupportProvider>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
