'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Globe, Menu, X } from 'lucide-react';
import { getDict } from '@/i18n';
import { href, LOCALES, pageFromSlug, TOOL_IDS, type Locale, type PageId } from '@/i18n/routes';
import { TOOL_META } from './catalog';
import { buttonClass, cx } from '../ui/primitives';
import { Logo } from './Logo';

function useAltHref(locale: Locale) {
  const path = usePathname() ?? '';
  const slug = path.split('/')[2];
  const page: PageId | null = slug ? pageFromSlug(locale, slug) : null;
  return (l: Locale) => (page ? href(l, page) : href(l));
}

export function Header({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const [open, setOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const path = usePathname();
  const alt = useAltHref(locale);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
    setToolsOpen(false);
  }, [path]);

  useEffect(() => {
    if (!toolsOpen) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menuRef.current?.contains(e.target as Node)) setToolsOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [toolsOpen]);

  const groups: { key: 'image' | 'print' | 'pdf'; label: string }[] = [
    { key: 'image', label: t.nav.imageTools },
    { key: 'print', label: t.nav.printTools },
    { key: 'pdf', label: t.nav.pdfTools },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:shadow-pop">
        {t.common.skip}
      </a>
      <div className="container-page flex h-16 items-center gap-6">
        <Link href={href(locale)} className="shrink-0 rounded" aria-label="PrintReady">
          <Logo />
        </Link>

        <nav aria-label={t.nav.primary} className="hidden flex-1 items-center gap-1 md:flex">
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              aria-expanded={toolsOpen}
              aria-controls="tools-menu"
              onClick={() => setToolsOpen((o) => !o)}
              className="inline-flex h-9 items-center gap-1 rounded-md px-3 text-sm font-medium text-ink hover:bg-surface-2"
            >
              {t.nav.tools}
              <ChevronDown aria-hidden className={cx('size-4 text-muted transition-transform', toolsOpen && 'rotate-180')} />
            </button>
            {toolsOpen && (
              <div id="tools-menu" className="absolute left-0 top-11 w-[36rem] rounded-lg border border-line bg-white p-4 shadow-pop">
                <div className="grid grid-cols-3 gap-4">
                  {groups.map((g) => (
                    <div key={g.key}>
                      <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-muted">{g.label}</p>
                      <ul className="space-y-0.5">
                        {TOOL_IDS.filter((id) => TOOL_META[id].nav === g.key).map((id) => {
                          const Icon = TOOL_META[id].icon;
                          return (
                            <li key={id}>
                              <Link href={href(locale, id)} className="flex items-start gap-2 rounded-md px-2 py-1.5 text-sm text-ink hover:bg-brand-light">
                                <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-brand" />
                                {t.tools[id].name}
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
                <div className="mt-3 border-t border-line pt-3">
                  <Link href={href(locale, 'tools')} className="px-2 text-sm font-medium text-brand hover:underline">
                    {t.nav.allTools} →
                  </Link>
                </div>
              </div>
            )}
          </div>
          <NavLink href={href(locale, 'tools')}>{t.nav.allTools}</NavLink>
          <NavLink href={href(locale, 'pricing')}>{t.nav.pricing}</NavLink>
          <NavLink href={href(locale, 'help')}>{t.nav.help}</NavLink>
        </nav>

        <div className="ml-auto hidden items-center gap-2 md:flex">
          <LangSwitch locale={locale} alt={alt} label={t.common.language} />
          <Link href={href(locale, 'pricing')} className={buttonClass('secondary', 'sm')}>
            {t.nav.premium}
          </Link>
        </div>

        <button
          type="button"
          className="ml-auto inline-flex size-10 items-center justify-center rounded-md text-ink hover:bg-surface-2 md:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? t.common.close : t.common.menu}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
        </button>
      </div>

      {open && (
        <nav id="mobile-nav" aria-label={t.nav.primary} className="border-t border-line bg-white md:hidden">
          <div className="container-page space-y-4 py-4">
            {groups.map((g) => (
              <div key={g.key}>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{g.label}</p>
                <ul>
                  {TOOL_IDS.filter((id) => TOOL_META[id].nav === g.key).map((id) => (
                    <li key={id}>
                      <Link href={href(locale, id)} className="block rounded-md py-2.5 text-base text-ink">
                        {t.tools[id].name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div className="flex flex-col border-t border-line pt-3">
              <Link href={href(locale, 'tools')} className="py-2.5 text-base text-ink">{t.nav.allTools}</Link>
              <Link href={href(locale, 'pricing')} className="py-2.5 text-base text-ink">{t.nav.pricing}</Link>
              <Link href={href(locale, 'help')} className="py-2.5 text-base text-ink">{t.nav.help}</Link>
            </div>
            <LangSwitch locale={locale} alt={alt} label={t.common.language} />
          </div>
        </nav>
      )}
    </header>
  );
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const path = usePathname();
  const active = path === href;
  return (
    <Link href={href} aria-current={active ? 'page' : undefined} className={cx('inline-flex h-9 items-center rounded-md px-3 text-sm font-medium hover:bg-surface-2', active ? 'text-brand' : 'text-ink')}>
      {children}
    </Link>
  );
}

function LangSwitch({ locale, alt, label }: { locale: Locale; alt: (l: Locale) => string; label: string }) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label={label}>
      <Globe aria-hidden className="size-4 text-muted" />
      {LOCALES.map((l) => (
        <Link
          key={l}
          href={alt(l)}
          hrefLang={l}
          lang={l}
          aria-current={l === locale ? 'true' : undefined}
          className={cx('rounded px-1.5 py-1 text-sm font-medium uppercase', l === locale ? 'bg-brand-light text-brand-dark' : 'text-muted hover:text-ink')}
        >
          {l}
        </Link>
      ))}
    </div>
  );
}
