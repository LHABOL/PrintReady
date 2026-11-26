'use client';
import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { CheckCircle2, FileImage, RotateCcw } from 'lucide-react';
import { fmtNumber, getDict, intlLocale, type Dict } from '@/i18n';
import { href, type Locale, type ToolId } from '@/i18n/routes';
import type { LoadedImage } from '@/lib/image';
import { formatBytes } from '@/lib/image';
import { aspectLabel } from '@/lib/resize';
import { DPI_PRESETS, MAX_DPI, MIN_DPI } from '@/lib/quality';
import type { PhysicalUnit, Unit } from '@/lib/units';
import { fromMm, pxToMm, unitPrecision } from '@/lib/units';
import { Button, InfoTip, NumberField, Select, StatList, cx } from '../ui/primitives';

export function numMsgs(t: Dict) {
  return { required: t.errors.required, positive: t.errors.positive, nonNegative: t.errors.nonNegative, integer: t.errors.integer, range: t.errors.range };
}

export function fmtLen(locale: Locale, mm: number, unit: Unit, dpi = 300): string {
  if (unit === 'px') return `${Math.round((mm / 25.4) * dpi)} px`;
  return `${fmtNumber(locale, fromMm(mm, unit), unitPrecision(unit))} ${unit}`;
}

/** DPI select with presets and a custom value. */
export function DpiPicker({ locale, value, onChange, label, hideInfo }: { locale: Locale; value: number; onChange: (v: number) => void; label?: string; hideInfo?: boolean }) {
  const t = getDict(locale);
  const isPreset = DPI_PRESETS.includes(value);
  const [custom, setCustom] = useState(!isPreset);
  const sel = custom ? 'custom' : String(value);
  return (
    <div className="space-y-2">
      <Select
        label={
          <>
            {label ?? t.common.resolution} (DPI)
            {!hideInfo && <InfoTip term="DPI" text={t.glossary.dpi} aria={t.common.infoAbout('DPI')} />}
          </>
        }
        value={sel}
        onChange={(v) => {
          if (v === 'custom') setCustom(true);
          else {
            setCustom(false);
            onChange(Number(v));
          }
        }}
        options={[...DPI_PRESETS.map((d) => ({ value: String(d), label: `${d} DPI${d === 300 ? ' ★' : ''}` })), { value: 'custom', label: t.common.dpiCustom }]}
      />
      {custom && (
        <NumberField label={`${t.common.dpiCustom} (DPI)`} hideLabel value={value} onChange={onChange} unit="DPI" min={MIN_DPI} max={MAX_DPI} integer messages={numMsgs(t)} />
      )}
    </div>
  );
}

export function UnitSelect({ locale, value, onChange, allowPx = true, className }: { locale: Locale; value: Unit; onChange: (u: Unit) => void; allowPx?: boolean; className?: string }) {
  const t = getDict(locale);
  const units: Unit[] = allowPx ? ['cm', 'mm', 'in', 'px'] : ['cm', 'mm', 'in'];
  return <Select className={className} label={t.common.unit} value={value} onChange={onChange} options={units.map((u) => ({ value: u, label: t.common.units[u] }))} />;
}

export function PhysUnitSelect(props: { locale: Locale; value: PhysicalUnit; onChange: (u: PhysicalUnit) => void; className?: string }) {
  return <UnitSelect {...props} allowPx={false} onChange={(u) => props.onChange(u as PhysicalUnit)} />;
}

export function FileInfo({ locale, img, unit, actions }: { locale: Locale; img: LoadedImage; unit: Unit; actions?: ReactNode }) {
  const t = getDict(locale);
  const dpi = img.sourceDpi;
  const physUnit = unit === 'px' ? 'cm' : unit;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-surface-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img.url} alt="" className="max-h-full max-w-full object-contain" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-ink" title={img.name}>
            {img.name}
          </p>
          <p className="text-xs text-muted">
            {img.format.toUpperCase()} · {formatBytes(img.size, intlLocale(locale))}
          </p>
        </div>
        {actions}
      </div>
      <StatList
        items={[
          { label: t.common.pixels, value: `${img.width} × ${img.height}` },
          { label: t.common.aspect, value: aspectLabel(img.width, img.height) },
          { label: t.common.transparency, value: img.hasTransparency ? t.common.yes : t.common.no },
          {
            label: t.common.sourceDpi,
            value: dpi ? `${fmtNumber(locale, dpi, 0)} DPI` : t.common.unknown,
          },
          ...(dpi
            ? [{ label: t.common.physical, value: `${fmtNumber(locale, fromMm(pxToMm(img.width, dpi), physUnit), 2)} × ${fmtNumber(locale, fromMm(pxToMm(img.height, dpi), physUnit), 2)} ${physUnit}` }]
            : []),
        ]}
      />
    </div>
  );
}

export function ChangeFileButton({ locale, onClick }: { locale: Locale; onClick: () => void }) {
  const t = getDict(locale);
  return (
    <Button variant="ghost" size="sm" onClick={onClick} aria-label={t.common.changeFile} title={t.common.changeFile}>
      <RotateCcw aria-hidden className="size-4" />
      <span className="hidden sm:inline">{t.common.changeFile}</span>
    </Button>
  );
}

export function ResultCard({ locale, title, items, warnings, children }: { locale: Locale; title: string; items: { label: ReactNode; value: ReactNode }[]; warnings?: ReactNode; children?: ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
        <FileImage aria-hidden className="size-4 text-brand" />
        {title}
      </h3>
      <StatList items={items} />
      {warnings}
      {children}
    </div>
  );
}

export function DoneBanner({ locale, message, onAnother, next }: { locale: Locale; message: string; onAnother?: () => void; next?: { tool: ToolId; label: string; onClick?: () => void }[] }) {
  const t = getDict(locale);
  return (
    <div className="rounded-md border border-success/30 bg-success-bg p-3" role="status">
      <p className="flex items-start gap-2 text-sm font-medium text-success">
        <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0" />
        {message}
      </p>
      <p className="mt-2 text-xs text-ink/80">{t.common.printTip}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {onAnother && (
          <Button variant="secondary" size="sm" onClick={onAnother}>
            {t.common.another}
          </Button>
        )}
        {next?.map((n) =>
          n.onClick ? (
            <Button key={n.tool} variant="ghost" size="sm" onClick={n.onClick} className="text-brand">
              {n.label} →
            </Button>
          ) : (
            <Link key={n.tool} href={href(locale, n.tool)} className={cx('inline-flex h-8 items-center px-2.5 text-sm font-medium text-brand hover:underline')}>
              {n.label} →
            </Link>
          ),
        )}
      </div>
    </div>
  );
}

/** Two-column workspace: controls on the left, preview on the right; stacks on mobile. */
export function Workspace({ controls, preview, aside }: { controls: ReactNode; preview: ReactNode; aside?: ReactNode }) {
  return (
    <div className="grid gap-5 lg:grid-cols-[22rem_minmax(0,1fr)] xl:grid-cols-[23rem_minmax(0,1fr)]">
      <div className="space-y-4">{controls}</div>
      <div className="min-w-0 space-y-4">
        <div className="lg:sticky lg:top-20 lg:space-y-4">
          {preview}
          {aside}
        </div>
      </div>
    </div>
  );
}
