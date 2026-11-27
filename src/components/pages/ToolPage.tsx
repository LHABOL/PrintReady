import Link from 'next/link';
import { ChevronRight, ShieldCheck } from 'lucide-react';
import { getDict } from '@/i18n';
import { href, SITE_URL, type Locale, type ToolId } from '@/i18n/routes';
import { TOOL_META } from '../site/catalog';
import { ToolCard } from '../site/ToolCard';
import { Faq } from './HomePage';
import { JsonLd } from '@/lib/seo';
import { ToolMount } from '../tools/ToolMount';

/** FAQ entries most relevant to each tool (indices into dict.faq). */
const TOOL_FAQ: Record<ToolId, number[]> = {
  resize: [1, 2, 3, 4, 0],
  labels: [1, 4, 5, 7, 6],
  trim: [5, 7, 3, 6],
  dpi: [0, 2, 4],
  pdf: [1, 5, 7, 6],
};

export function ToolPage({ locale, tool }: { locale: Locale; tool: ToolId }) {
  const t = getDict(locale);
  const meta = t.tools[tool];
  const Icon = TOOL_META[tool].icon;
  return (
    <>
      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: meta.name,
            description: meta.description,
            url: SITE_URL + href(locale, tool),
            applicationCategory: 'MultimediaApplication',
            operatingSystem: 'Any (web browser)',
            inLanguage: locale,
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'MXN' },
          },
          {
            '@context': 'https://schema.org',
            '@type': 'HowTo',
            name: meta.h1,
            inLanguage: locale,
            step: meta.steps.map((text, i) => ({ '@type': 'HowToStep', position: i + 1, text })),
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'PrintReady', item: SITE_URL + href(locale) },
              { '@type': 'ListItem', position: 2, name: t.nav.allTools, item: SITE_URL + href(locale, 'tools') },
              { '@type': 'ListItem', position: 3, name: meta.name, item: SITE_URL + href(locale, tool) },
            ],
          },
        ]}
      />
      <div className="border-b border-line bg-surface-2">
        <div className="container-page py-6 sm:py-8">
          <nav aria-label="Breadcrumb" className="mb-3 text-xs text-muted">
            <ol className="flex flex-wrap items-center gap-1">
              <li><Link href={href(locale)} className="hover:text-ink">PrintReady</Link></li>
              <li aria-hidden><ChevronRight className="size-3" /></li>
              <li><Link href={href(locale, 'tools')} className="hover:text-ink">{t.nav.allTools}</Link></li>
              <li aria-hidden><ChevronRight className="size-3" /></li>
              <li aria-current="page" className="text-ink">{meta.name}</li>
            </ol>
          </nav>
          <div className="flex items-start gap-4">
            <span className="hidden size-11 shrink-0 items-center justify-center rounded-lg bg-white text-brand ring-1 ring-line sm:flex">
              <Icon aria-hidden className="size-6" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{meta.h1}</h1>
              <p className="mt-1.5 max-w-3xl text-muted">{meta.lead}</p>
              {tool !== 'dpi' && (
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-success">
                  <ShieldCheck aria-hidden className="size-3.5" />
                  {t.common.localProcessing}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="container-page py-6 sm:py-8">
        <ToolMount tool={tool} locale={locale} />
      </div>

      <section className="container-page mt-16" aria-labelledby="howto-h">
        <h2 id="howto-h" className="text-lg font-semibold text-ink">
          {t.toolShell.howTitle}
        </h2>
        <ol className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {meta.steps.map((s, i) => (
            <li key={i} className="rounded-lg border border-line bg-white p-4 text-sm leading-relaxed text-ink">
              <span aria-hidden className="mb-2 flex size-7 items-center justify-center rounded-full bg-brand-light text-sm font-semibold text-brand-dark">{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
      </section>

      <section className="container-page mt-16" aria-labelledby="related-h">
        <h2 id="related-h" className="text-lg font-semibold text-ink">
          {t.common.related}
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TOOL_META[tool].related.map((id) => (
            <ToolCard key={id} href={href(locale, id)} icon={TOOL_META[id].icon} name={t.tools[id].name} description={t.tools[id].short} />
          ))}
        </div>
      </section>

      <section className="container-page mt-16" aria-labelledby="tfaq-h">
        <div className="max-w-3xl">
          <h2 id="tfaq-h" className="text-lg font-semibold text-ink">
            {t.home.faqTitle}
          </h2>
          <Faq items={TOOL_FAQ[tool].map((i) => t.faq[i])} />
        </div>
      </section>
    </>
  );
}
