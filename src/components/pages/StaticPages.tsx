import Link from 'next/link';
import { Check, Info } from 'lucide-react';
import { getDict } from '@/i18n';
import { href, TOOL_IDS, type Locale } from '@/i18n/routes';
import { TOOL_META } from '../site/catalog';
import { ToolCard } from '../site/ToolCard';
import { Alert, Badge, ButtonLink } from '../ui/primitives';
import { Faq } from './HomePage';

function PageHeader({ h1, lead }: { h1: string; lead: string }) {
  return (
    <div className="border-b border-line bg-surface-2">
      <div className="container-page py-10">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">{h1}</h1>
        <p className="mt-2 max-w-2xl text-muted">{lead}</p>
      </div>
    </div>
  );
}

export function ToolsIndexPage({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const cats = ['dimensions', 'preparation', 'print', 'pdf'] as const;
  return (
    <>
      <PageHeader h1={t.toolsPage.h1} lead={t.toolsPage.lead} />
      <div className="container-page space-y-12 py-10">
        {cats.map((c) => {
          const ids = TOOL_IDS.filter((id) => TOOL_META[id].category === c);
          if (!ids.length) return null;
          return (
            <section key={c} aria-labelledby={`cat-${c}`}>
              <h2 id={`cat-${c}`} className="mb-4 text-lg font-semibold text-ink">
                {t.categories[c]}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {ids.map((id) => (
                  <ToolCard key={id} href={href(locale, id)} icon={TOOL_META[id].icon} name={t.tools[id].name} description={t.tools[id].short} badge={t.common.free} />
                ))}
              </div>
            </section>
          );
        })}
        <section aria-labelledby="roadmap-h" className="rounded-lg border border-dashed border-control/60 p-6">
          <div className="flex items-center gap-2">
            <h2 id="roadmap-h" className="text-lg font-semibold text-ink">
              {t.toolsPage.roadmapTitle}
            </h2>
            <Badge tone="neutral">{t.common.soon}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted">{t.toolsPage.roadmapLead}</p>
          <ul className="mt-4 grid gap-2 text-sm text-muted sm:grid-cols-2 lg:grid-cols-3">
            {t.toolsPage.roadmap.map((r) => (
              <li key={r} className="flex items-center gap-2">
                <span aria-hidden className="size-1.5 rounded-full bg-control" />
                {r}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

export function PricingPage({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const p = t.pricing;
  const plans = [
    { key: 'free' as const, plan: p.plans.free, available: true },
    { key: 'pro' as const, plan: p.plans.pro, available: false },
    { key: 'business' as const, plan: p.plans.business, available: false },
  ];
  return (
    <>
      <PageHeader h1={p.h1} lead={p.lead} />
      <div className="container-page py-10">
        <Alert tone="info" className="mb-8 max-w-3xl">
          {p.notice}
        </Alert>
        <div className="grid gap-5 lg:grid-cols-3">
          {plans.map(({ key, plan, available }) => (
            <section key={key} aria-labelledby={`plan-${key}`} className={available ? 'rounded-lg border-2 border-brand bg-white p-6' : 'rounded-lg border border-line bg-white p-6'}>
              <div className="flex items-center justify-between">
                <h2 id={`plan-${key}`} className="text-lg font-semibold text-ink">
                  {plan.name}
                </h2>
                <Badge tone={available ? 'brand' : 'neutral'}>{available ? p.current : p.notYet}</Badge>
              </div>
              <p className="mt-1 text-sm text-muted">{plan.tagline}</p>
              <p className="mt-5 flex items-baseline gap-1">
                <span className="text-4xl font-semibold tracking-tight text-ink tabular">{plan.price}</span>
                <span className="text-sm text-muted">
                  {p.mxn}
                  {p.perMonth}
                </span>
              </p>
              <ul className="mt-6 space-y-2.5 text-sm">
                {plan.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <Check aria-hidden className={available ? 'mt-0.5 size-4 shrink-0 text-brand' : 'mt-0.5 size-4 shrink-0 text-control'} />
                    <span className={available ? 'text-ink' : 'text-muted'}>{f}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-8">
                {available ? (
                  <ButtonLink href={href(locale, 'tools')} className="w-full">
                    {t.home.ctaPrimary}
                  </ButtonLink>
                ) : (
                  <p className="flex h-10 items-center justify-center gap-2 rounded-md border border-dashed border-control/60 text-sm text-muted">
                    <Info aria-hidden className="size-4" />
                    {p.notYet}
                  </p>
                )}
              </div>
            </section>
          ))}
        </div>
        <p className="mt-6 text-xs text-muted">{p.provisional}</p>
        <div className="mt-14 max-w-3xl">
          <h2 className="text-lg font-semibold text-ink">{p.faqTitle}</h2>
          <Faq items={p.faq} />
        </div>
      </div>
    </>
  );
}

export function HelpPage({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const g = t.glossary;
  const terms: [string, string][] = [
    ['DPI', g.dpi],
    [locale === 'es' ? 'Sangrado' : 'Bleed', g.bleed],
    [t.common.aspect, g.aspect],
    [locale === 'es' ? 'Área segura' : 'Safe area', g.safe],
  ];
  return (
    <>
      <PageHeader h1={t.help.h1} lead={t.help.lead} />
      <div className="container-page grid gap-12 py-10 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-12">
          <section aria-labelledby="print-h">
            <h2 id="print-h" className="text-lg font-semibold text-ink">
              {t.help.printing}
            </h2>
            <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink marker:font-semibold marker:text-brand">
              {t.help.printingSteps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </section>
          <section aria-labelledby="hfaq-h">
            <h2 id="hfaq-h" className="text-lg font-semibold text-ink">
              {t.home.faqTitle}
            </h2>
            <Faq items={t.faq} />
          </section>
        </div>
        <aside className="space-y-8">
          <section aria-labelledby="gl-h" className="rounded-lg border border-line p-5">
            <h2 id="gl-h" className="font-semibold text-ink">
              {t.help.glossaryTitle}
            </h2>
            <dl className="mt-3 space-y-3 text-sm">
              {terms.map(([k, v]) => (
                <div key={k}>
                  <dt className="font-medium text-ink">{k}</dt>
                  <dd className="text-muted">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="rounded-lg border border-line p-5">
            <h2 className="font-semibold text-ink">{t.help.contactTitle}</h2>
            <p className="mt-2 text-sm text-muted">{t.help.contactText}</p>
          </section>
        </aside>
      </div>
    </>
  );
}

export function LegalPage({ locale, doc }: { locale: Locale; doc: 'privacy' | 'terms' | 'cookies' | 'accessibility' }) {
  const t = getDict(locale);
  const d = t.legal[doc];
  return (
    <div className="container-page max-w-3xl py-12">
      <h1 className="text-3xl font-semibold tracking-tight text-ink">{d.h1}</h1>
      <p className="mt-2 text-sm text-muted">{t.legal.updated}</p>
      <Alert tone="warning" className="mt-6">
        {t.legal.draft}
      </Alert>
      <div className="mt-8 space-y-8">
        {d.body.map(([h, p]) => (
          <section key={h}>
            <h2 className="text-lg font-semibold text-ink">{h}</h2>
            <p className="mt-2 leading-relaxed text-ink/90">{p}</p>
          </section>
        ))}
      </div>
      <p className="mt-12 text-sm">
        <Link href={href(locale)} className="text-brand hover:underline">
          ← PrintReady
        </Link>
      </p>
    </div>
  );
}
