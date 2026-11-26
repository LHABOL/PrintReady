import Link from 'next/link';
import { getDict } from '@/i18n';
import { href, LOCALES, TOOL_IDS, type Locale } from '@/i18n/routes';
import { Logo } from './Logo';

export function Footer({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const col = 'space-y-2 text-sm';
  const link = 'text-muted hover:text-ink hover:underline';
  return (
    <footer className="mt-24 border-t border-line bg-surface-2">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-muted">{t.footer.tagline}</p>
          <p className="mt-3 max-w-xs text-xs text-muted">{t.footer.about}</p>
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold text-ink">{t.footer.tools}</h2>
          <ul className={col}>
            {TOOL_IDS.map((id) => (
              <li key={id}>
                <Link className={link} href={href(locale, id)}>
                  {t.tools[id].name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold text-ink">{t.footer.company}</h2>
          <ul className={col}>
            <li><Link className={link} href={href(locale, 'pricing')}>{t.nav.pricing}</Link></li>
            <li><Link className={link} href={href(locale, 'help')}>{t.nav.help}</Link></li>
            <li><span className="text-muted">{t.footer.contact}</span></li>
          </ul>
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold text-ink">{t.footer.legal}</h2>
          <ul className={col}>
            <li><Link className={link} href={href(locale, 'privacy')}>{t.legal.privacy.h1}</Link></li>
            <li><Link className={link} href={href(locale, 'terms')}>{t.legal.terms.h1}</Link></li>
            <li><Link className={link} href={href(locale, 'cookies')}>{t.legal.cookies.h1}</Link></li>
            <li><Link className={link} href={href(locale, 'accessibility')}>{t.legal.accessibility.h1}</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {t.footer.rights}</p>
          <p className="flex gap-3">
            {LOCALES.map((l) => (
              <Link key={l} href={href(l)} hrefLang={l} lang={l} className="hover:text-ink">
                {l === 'es' ? 'Español' : 'English'}
              </Link>
            ))}
          </p>
        </div>
      </div>
    </footer>
  );
}
