import type { MetadataRoute } from 'next';
import { href, LOCALES, SITE_URL, SLUGS, type PageId } from '@/i18n/routes';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const pages: (PageId | null)[] = [null, ...(Object.keys(SLUGS) as PageId[])];
  return pages.flatMap((p) =>
    LOCALES.map((l) => ({
      url: SITE_URL + (p ? href(l, p) : href(l)),
      changeFrequency: 'monthly' as const,
      priority: p === null ? 1 : ['resize', 'labels', 'trim', 'dpi', 'pdf'].includes(p) ? 0.9 : 0.4,
      alternates: { languages: Object.fromEntries(LOCALES.map((x) => [x, SITE_URL + (p ? href(x, p) : href(x))])) },
    })),
  );
}
