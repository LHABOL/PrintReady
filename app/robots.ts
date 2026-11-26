import type { MetadataRoute } from 'next';
import { ALLOW_INDEXING, SITE_URL } from '@/i18n/routes';
export const dynamic = 'force-static';
export default function robots(): MetadataRoute.Robots {
  // Pre-launch: block all crawlers. Set NEXT_PUBLIC_ALLOW_INDEXING=true to open the site to search engines.
  if (!ALLOW_INDEXING) return { rules: [{ userAgent: '*', disallow: '/' }] };
  return { rules: [{ userAgent: '*', allow: '/' }], sitemap: `${SITE_URL}/sitemap.xml` };
}
