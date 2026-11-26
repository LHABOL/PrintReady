'use client';
import Link from 'next/link';
import { useId, useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { getDict } from '@/i18n';
import { href, TOOL_IDS, type Locale, type ToolId } from '@/i18n/routes';
import { TOOL_META } from './catalog';

function norm(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

/** Scores every tool against the query using its name, description and synonym list. */
export function searchTools(locale: Locale, q: string): ToolId[] {
  const t = getDict(locale);
  const words = norm(q).split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return [];
  const scored = TOOL_IDS.map((id) => {
    const tool = t.tools[id];
    const hay = norm([tool.name, tool.short, ...tool.keywords].join(' '));
    const kws = tool.keywords.map(norm);
    let score = 0;
    for (const w of words) {
      if (kws.some((k) => k === w)) score += 3;
      else if (kws.some((k) => k.startsWith(w) || k.includes(w))) score += 2;
      else if (hay.includes(w)) score += 1;
      else if (w.length > 4 && hay.includes(w.slice(0, -2))) score += 0.5; // crude stemming: etiquetas→etiquet
    }
    return { id, score };
  });
  return scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score).map((s) => s.id);
}

export function ToolSearch({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const [q, setQ] = useState('');
  const id = useId();
  const results = useMemo(() => searchTools(locale, q), [locale, q]);
  const active = q.trim().length > 1;

  return (
    <div className="mx-auto max-w-2xl">
      <label htmlFor={id} className="mb-2 block text-center text-lg font-semibold text-ink">
        {t.home.searchLabel}
      </label>
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" />
        <input
          id={id}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t.home.searchPlaceholder}
          aria-describedby={`${id}-status`}
          autoComplete="off"
          className="h-14 w-full rounded-lg border border-control bg-white pl-12 pr-4 text-base text-ink shadow-card placeholder:text-muted focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15"
        />
      </div>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {t.home.suggestions.map((s) => (
          <button key={s} type="button" onClick={() => setQ(s)} className="rounded-full border border-line bg-white px-3 py-1 text-sm text-muted hover:border-brand hover:text-brand">
            {s}
          </button>
        ))}
      </div>
      <p id={`${id}-status`} className="sr-only" aria-live="polite">
        {active ? (results.length ? t.home.searchResults(results.length) : t.home.searchEmpty) : ''}
      </p>
      {active && (
        <div className="mt-4 rounded-lg border border-line bg-white shadow-card">
          {results.length ? (
            <ul className="divide-y divide-line">
              {results.map((rid) => {
                const Icon = TOOL_META[rid].icon;
                return (
                  <li key={rid}>
                    <Link href={href(locale, rid)} className="flex items-center gap-3 px-4 py-3 hover:bg-brand-light">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-brand-light text-brand">
                        <Icon aria-hidden className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-ink">{t.tools[rid].name}</span>
                        <span className="block truncate text-sm text-muted">{t.tools[rid].short}</span>
                      </span>
                      <ArrowRight aria-hidden className="size-4 text-muted" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-4 py-4 text-sm text-muted">{t.home.searchEmpty}</p>
          )}
        </div>
      )}
    </div>
  );
}
