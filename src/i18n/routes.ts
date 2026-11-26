export const LOCALES = ['es', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'es';

export type ToolId = 'resize' | 'labels' | 'trim' | 'dpi' | 'pdf';
export type PageId = ToolId | 'tools' | 'pricing' | 'help' | 'privacy' | 'terms' | 'cookies' | 'accessibility';

/** Permanent, descriptive slugs per locale. Changing one breaks inbound links — add a redirect instead. */
export const SLUGS: Record<PageId, Record<Locale, string>> = {
  resize: { es: 'cambiar-tamano-imagen', en: 'resize-image-in-cm' },
  labels: { es: 'crear-hoja-etiquetas', en: 'sticker-sheet-maker' },
  trim: { es: 'quitar-bordes-imagen', en: 'remove-image-borders' },
  dpi: { es: 'calcular-resolucion-impresion', en: 'print-resolution-calculator' },
  pdf: { es: 'imagen-a-pdf-impresion', en: 'image-to-print-pdf' },
  tools: { es: 'herramientas', en: 'tools' },
  pricing: { es: 'precios', en: 'pricing' },
  help: { es: 'ayuda', en: 'help' },
  privacy: { es: 'privacidad', en: 'privacy' },
  terms: { es: 'terminos', en: 'terms' },
  cookies: { es: 'cookies', en: 'cookies' },
  accessibility: { es: 'accesibilidad', en: 'accessibility' },
};

export const TOOL_IDS: ToolId[] = ['resize', 'labels', 'trim', 'dpi', 'pdf'];

export function isLocale(x: string): x is Locale {
  return (LOCALES as readonly string[]).includes(x);
}

export function href(locale: Locale, page?: PageId): string {
  return page ? `/${locale}/${SLUGS[page][locale]}` : `/${locale}`;
}

export function pageFromSlug(locale: Locale, slug: string): PageId | null {
  for (const [id, s] of Object.entries(SLUGS) as [PageId, Record<Locale, string>][]) {
    if (s[locale] === slug) return id;
  }
  return null;
}

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://printready.example').replace(/\/$/, '');

/**
 * Search-engine indexing is OFF unless NEXT_PUBLIC_ALLOW_INDEXING=true at build time.
 * Keeps pre-launch deployments (Vercel, Cloudflare…) out of Google until launch day.
 */
export const ALLOW_INDEXING = process.env.NEXT_PUBLIC_ALLOW_INDEXING === 'true';
