import { Clock, FileCheck2, Leaf, Lock, Ruler, Scale, Store, Palette, Printer, ShoppingBag, GraduationCap, User, Upload, SlidersHorizontal, Download, ShieldCheck, LayoutGrid, ChevronDown } from 'lucide-react';
import { getDict } from '@/i18n';
import { href, type Locale } from '@/i18n/routes';
import { HeroDemo } from '../site/HeroDemo';
import { ToolSearch } from '../site/ToolSearch';
import { ToolCard } from '../site/ToolCard';
import { POPULAR, TOOL_META } from '../site/catalog';
import { ButtonLink } from '../ui/primitives';
import { JsonLd } from '@/lib/seo';

const BENEFIT_ICONS = [Ruler, Scale, Clock, FileCheck2, Leaf, Lock];
const SEGMENT_ICONS = [Store, Palette, Printer, ShoppingBag, GraduationCap, User];
const STEP_ICONS = [Upload, SlidersHorizontal, Download];

export function HomePage({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: t.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
        }}
      />
      {/* Hero */}
      <section className="border-b border-line bg-gradient-to-b from-brand-50 to-white">
        <div className="container-page grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <p className="text-sm font-semibold text-brand">{t.home.eyebrow}</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight text-ink sm:text-5xl lg:text-[3.4rem] lg:leading-[1.05]">{t.home.h1}</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">{t.home.lead}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="#herramientas" size="lg">
                {t.home.ctaPrimary}
              </ButtonLink>
              <ButtonLink href={href(locale, 'resize')} variant="secondary" size="lg">
                {t.home.ctaSecondary}
              </ButtonLink>
            </div>
            <p className="mt-6 inline-flex items-center gap-2 text-sm text-success">
              <ShieldCheck aria-hidden className="size-4" />
              <span className="font-medium">{t.common.localProcessing}</span>
            </p>
          </div>
          <div className="rounded-xl border border-line bg-white p-4 shadow-card sm:p-6">
            <HeroDemo locale={locale} />
          </div>
        </div>
      </section>

      {/* Search */}
      <section className="container-page py-14" aria-label={t.home.searchLabel}>
        <ToolSearch locale={locale} />
      </section>

      {/* Popular tools */}
      <section id="herramientas" className="container-page scroll-mt-20 py-6" aria-labelledby="popular-h">
        <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 id="popular-h" className="text-2xl font-semibold tracking-tight text-ink">
              {t.home.popularTitle}
            </h2>
            <p className="mt-1 text-muted">{t.home.popularLead}</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {POPULAR.map((id) => (
            <ToolCard key={id} href={href(locale, id)} icon={TOOL_META[id].icon} name={t.tools[id].name} description={t.tools[id].short} badge={t.common.free} />
          ))}
          <ToolCard href={href(locale, 'pdf') + '?layout=grid'} icon={LayoutGrid} name={t.home.multiCard.name} description={t.home.multiCard.short} badge={t.common.free} />
        </div>
      </section>

      {/* How it works */}
      <section className="container-page py-20" aria-labelledby="how-h">
        <h2 id="how-h" className="text-2xl font-semibold tracking-tight text-ink">
          {t.home.howTitle}
        </h2>
        <ol className="mt-8 grid gap-6 md:grid-cols-3">
          {t.home.how.map((s, i) => {
            const Icon = STEP_ICONS[i];
            return (
              <li key={i} className="relative rounded-lg border border-line bg-white p-6">
                <div className="flex items-center gap-3">
                  <span className="flex size-8 items-center justify-center rounded-full bg-brand text-sm font-semibold text-white">{i + 1}</span>
                  <Icon aria-hidden className="size-5 text-brand" />
                </div>
                <h3 className="mt-4 font-semibold text-ink">{s.t}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{s.d}</p>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Benefits */}
      <section className="border-y border-line bg-surface-2 py-20" aria-labelledby="ben-h">
        <div className="container-page">
          <h2 id="ben-h" className="max-w-xl text-2xl font-semibold tracking-tight text-ink">
            {t.home.benefitsTitle}
          </h2>
          <div className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {t.home.benefits.map((b, i) => {
              const Icon = BENEFIT_ICONS[i];
              return (
                <div key={i}>
                  <Icon aria-hidden className="size-6 text-brand" strokeWidth={1.75} />
                  <h3 className="mt-3 font-semibold text-ink">{b.t}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{b.d}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Segments */}
      <section className="container-page py-20" aria-labelledby="seg-h">
        <h2 id="seg-h" className="text-2xl font-semibold tracking-tight text-ink">
          {t.home.segmentsTitle}
        </h2>
        <ul className="mt-8 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {t.home.segments.map((s, i) => {
            const Icon = SEGMENT_ICONS[i];
            return (
              <li key={i} className="flex gap-4 bg-white p-6">
                <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-brand" />
                <div>
                  <h3 className="font-semibold text-ink">{s.t}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{s.d}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* FAQ */}
      <section className="container-page py-6" aria-labelledby="faq-h">
        <div className="mx-auto max-w-3xl">
          <h2 id="faq-h" className="text-2xl font-semibold tracking-tight text-ink">
            {t.home.faqTitle}
          </h2>
          <Faq items={t.faq} />
        </div>
      </section>
    </>
  );
}

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="mt-6 divide-y divide-line rounded-lg border border-line">
      {items.map((f, i) => (
        <details key={i} className="group">
          <summary className="flex items-center justify-between gap-4 px-5 py-4 text-left font-medium text-ink hover:bg-surface-2">
            <h3 className="text-base">{f.q}</h3>
            <ChevronDown aria-hidden className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
          </summary>
          <p className="px-5 pb-5 text-sm leading-relaxed text-muted">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
