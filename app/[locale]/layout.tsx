import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import '@/styles/globals.css';
import { Header } from '@/components/site/Header';
import { Footer } from '@/components/site/Footer';
import { ServiceWorker } from '@/components/site/ServiceWorker';
import { isLocale, LOCALES } from '@/i18n/routes';

export const dynamicParams = false;
export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export const metadata: Metadata = {
  applicationName: 'PrintReady',
  icons: { icon: '/favicon.svg', apple: '/icon-192.png' },
  manifest: '/manifest.webmanifest',
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { themeColor: '#176B57', width: 'device-width', initialScale: 1 };

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <html lang={locale === 'es' ? 'es' : 'en'}>
      <body className="min-h-dvh antialiased">
        <Header locale={locale} />
        <main id="main" tabIndex={-1} className="outline-none">
          {children}
        </main>
        <Footer locale={locale} />
        <ServiceWorker />
      </body>
    </html>
  );
}
