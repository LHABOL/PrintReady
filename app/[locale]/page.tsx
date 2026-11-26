import type { Metadata } from 'next';
import { HomePage } from '@/components/pages/HomePage';
import { getDict } from '@/i18n';
import { isLocale, type Locale } from '@/i18n/routes';
import { pageMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const l = (isLocale(locale) ? locale : 'es') as Locale;
  const t = getDict(l);
  return pageMetadata(l, null, t.meta.homeTitle, t.meta.homeDescription);
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return <HomePage locale={locale as Locale} />;
}
