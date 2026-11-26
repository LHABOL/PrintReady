import type { Metadata } from 'next';
import { Logo } from '@/components/site/Logo';
import { ALLOW_INDEXING, SITE_URL } from '@/i18n/routes';

export const metadata: Metadata = {
  title: 'PrintReady — Todo lo que necesitas antes de imprimir · From digital to print',
  description: 'Herramientas gratuitas para preparar archivos de impresión. Free tools to prepare files for print.',
  robots: ALLOW_INDEXING ? { index: true, follow: true } : { index: false, follow: false },
  alternates: { canonical: SITE_URL + '/', languages: { es: SITE_URL + '/es', en: SITE_URL + '/en', 'x-default': SITE_URL + '/' } },
};

// Language chooser at "/". A tiny inline script sends the visitor to their
// browser language; without JavaScript the two links remain usable.
const redirect = `try{var l=(navigator.languages&&navigator.languages[0]||navigator.language||'es').toLowerCase();location.replace(l.indexOf('es')===0?'/es':'/en')}catch(e){}`;

export default function Root() {
  return (
    <main className="grid min-h-dvh place-items-center bg-surface-2 p-6">
      <script dangerouslySetInnerHTML={{ __html: redirect }} />
      <div className="w-full max-w-sm rounded-lg border border-line bg-white p-8 text-center shadow-card">
        <div className="flex justify-center"><Logo /></div>
        <h1 className="mt-6 text-lg font-semibold">Elige tu idioma · Choose your language</h1>
        <div className="mt-6 grid gap-3">
          <a href="/es" hrefLang="es" lang="es" className="rounded-md bg-brand px-4 py-3 font-medium text-white hover:bg-brand-dark">Español</a>
          <a href="/en" hrefLang="en" lang="en" className="rounded-md border border-control px-4 py-3 font-medium text-ink hover:bg-surface-2">English</a>
        </div>
      </div>
    </main>
  );
}
