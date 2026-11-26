import type { Metadata } from 'next';
import { ALLOW_INDEXING, href, LOCALES, SITE_URL, type Locale, type PageId } from '@/i18n/routes';

export function pageMetadata(locale: Locale, page: PageId | null, title: string, description: string): Metadata {
  const languages: Record<string, string> = {};
  for (const l of LOCALES) languages[l === 'es' ? 'es' : 'en'] = SITE_URL + (page ? href(l, page) : href(l));
  languages['x-default'] = SITE_URL + (page ? href('es', page) : '/');
  const url = SITE_URL + (page ? href(locale, page) : href(locale));
  return {
    title,
    description,
    metadataBase: new URL(SITE_URL),
    robots: ALLOW_INDEXING ? { index: true, follow: true } : { index: false, follow: false },
    alternates: { canonical: url, languages },
    openGraph: {
      type: 'website',
      url,
      title,
      description,
      siteName: 'PrintReady',
      locale: locale === 'es' ? 'es_MX' : 'en_US',
      images: [{ url: `${SITE_URL}/og.png`, width: 1200, height: 630, alt: 'PrintReady' }],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export function JsonLd({ data }: { data: unknown }) {
  // JSON.stringify output is escaped for "<" so it cannot break out of the script tag.
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
