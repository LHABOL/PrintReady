import type { Metadata } from 'next';
import '@/styles/globals.css';
import { Logo } from '@/components/site/Logo';

export const metadata: Metadata = { title: '404 — PrintReady', robots: { index: false, follow: false } };

// Bilingual 404 served for any unknown URL (out/404.html in the static export).
export default function GlobalNotFound() {
  return (
    <html lang="es">
      <body className="min-h-dvh bg-surface-2 antialiased">
        <main className="grid min-h-dvh place-items-center p-6">
          <div className="w-full max-w-lg rounded-lg border border-line bg-white p-8 text-center shadow-card">
            <a href="/" className="inline-flex" aria-label="PrintReady">
              <Logo />
            </a>
            <p className="mt-8 text-sm font-semibold text-brand">404</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">Página no encontrada</h1>
            <p className="mt-2 text-muted">La página no existe o cambió de dirección.</p>
            <p lang="en" className="mt-4 text-sm text-muted">Page not found — it does not exist or has moved.</p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <a href="/es" hrefLang="es" className="rounded-md bg-brand px-4 py-3 text-sm font-medium text-white hover:bg-brand-dark">Ir al inicio</a>
              <a href="/en" hrefLang="en" lang="en" className="rounded-md border border-control px-4 py-3 text-sm font-medium text-ink hover:bg-surface-2">Go to home</a>
            </div>
            <p className="mt-6 text-sm">
              <a href="/es/herramientas" className="text-brand hover:underline">Ver todas las herramientas</a>
              <span className="text-muted"> · </span>
              <a href="/en/tools" lang="en" className="text-brand hover:underline">All tools</a>
            </p>
          </div>
        </main>
      </body>
    </html>
  );
}
