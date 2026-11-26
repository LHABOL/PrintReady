import es, { type Dict } from './es';
import en from './en';
import type { Locale } from './routes';

const DICTS: Record<Locale, Dict> = { es, en };

export function getDict(locale: Locale): Dict {
  return DICTS[locale];
}

export type { Dict };

const BCP47: Record<Locale, string> = { es: 'es-MX', en: 'en-US' };
export function intlLocale(locale: Locale) {
  return BCP47[locale];
}

export function fmtNumber(locale: Locale, n: number, maxDecimals = 2, minDecimals = 0): string {
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat(BCP47[locale], { maximumFractionDigits: maxDecimals, minimumFractionDigits: minDecimals }).format(n);
}
