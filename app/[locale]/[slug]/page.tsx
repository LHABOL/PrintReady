import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getDict } from '@/i18n';
import { isLocale, LOCALES, pageFromSlug, SLUGS, TOOL_IDS, type Locale, type PageId, type ToolId } from '@/i18n/routes';
import { pageMetadata } from '@/lib/seo';
import { ToolPage } from '@/components/pages/ToolPage';
import { ToolsIndexPage, PricingPage, HelpPage, LegalPage } from '@/components/pages/StaticPages';

export const dynamicParams = false;
export function generateStaticParams() {
  return LOCALES.flatMap((locale) => Object.values(SLUGS).map((s) => ({ locale, slug: s[locale] })));
}

function resolve(locale: string, slug: string): { l: Locale; page: PageId } | null {
  if (!isLocale(locale)) return null;
  const page = pageFromSlug(locale, slug);
  return page ? { l: locale, page } : null;
}

function titles(l: Locale, page: PageId): { title: string; description: string } {
  const t = getDict(l);
  if ((TOOL_IDS as string[]).includes(page)) {
    const tool = t.tools[page as ToolId];
    return { title: tool.title, description: tool.description };
  }
  switch (page) {
    case 'tools': return { title: t.toolsPage.title, description: t.toolsPage.description };
    case 'pricing': return { title: t.pricing.title, description: t.pricing.description };
    case 'help': return { title: t.help.title, description: t.help.description };
    default: {
      const doc = t.legal[page as 'privacy' | 'terms' | 'cookies' | 'accessibility'];
      return { title: doc.title, description: doc.body[0][1].slice(0, 155) };
    }
  }
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const r = resolve(locale, slug);
  if (!r) return {};
  const { title, description } = titles(r.l, r.page);
  return pageMetadata(r.l, r.page, title, description);
}

export default async function Page({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const r = resolve(locale, slug);
  if (!r) notFound();
  const { l, page } = r;
  if ((TOOL_IDS as string[]).includes(page)) return <ToolPage locale={l} tool={page as ToolId} />;
  switch (page) {
    case 'tools': return <ToolsIndexPage locale={l} />;
    case 'pricing': return <PricingPage locale={l} />;
    case 'help': return <HelpPage locale={l} />;
    default: return <LegalPage locale={l} doc={page as 'privacy' | 'terms' | 'cookies' | 'accessibility'} />;
  }
}
