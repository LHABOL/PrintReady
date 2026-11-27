'use client';
import { useEffect, useId, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Info, XCircle, ChevronDown, HelpCircle } from 'lucide-react';
import { parseDecimal } from '@/lib/units';

export function cx(...c: unknown[]) {
  return c.filter((x) => typeof x === "string" && x).join(' ');
}

/* --------------------------------- Button --------------------------------- */
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';
const VARIANT: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-dark disabled:bg-control',
  secondary: 'bg-white text-ink border border-control hover:bg-surface-2 hover:border-ink/60 disabled:text-muted',
  ghost: 'text-ink hover:bg-surface-2 disabled:text-muted',
  danger: 'bg-white text-danger border border-danger/50 hover:bg-danger-bg',
};
const SIZE: Record<Size, string> = {
  sm: 'h-8 px-2.5 text-sm gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-5 text-base gap-2',
};
export function buttonClass(variant: Variant = 'primary', size: Size = 'md', extra?: string) {
  return cx(
    'inline-flex items-center justify-center rounded-md font-medium whitespace-nowrap transition-colors select-none disabled:cursor-not-allowed',
    VARIANT[variant],
    SIZE[size],
    extra,
  );
}
export function Button({ variant = 'primary', size = 'md', className, type = 'button', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button type={type} className={buttonClass(variant, size, className)} {...rest} />;
}
export function ButtonLink({ href, variant = 'primary', size = 'md', className, children }: { href: string; variant?: Variant; size?: Size; className?: string; children: ReactNode }) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  );
}

/* ---------------------------------- Field --------------------------------- */
export function Label({ htmlFor, children, className }: { htmlFor?: string; children: ReactNode; className?: string }) {
  return (
    <label htmlFor={htmlFor} className={cx('block text-sm font-medium text-ink', className)}>
      {children}
    </label>
  );
}

const inputBase =
  'h-10 w-full rounded-md border border-control bg-white px-3 text-sm text-ink tabular placeholder:text-muted/80 hover:border-ink/60 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/20 disabled:bg-surface-2 disabled:text-muted';

export interface NumberFieldProps {
  label: ReactNode;
  value: number;
  onChange: (v: number) => void;
  unit?: string;
  min?: number;
  max?: number;
  /** Allow 0 when min is 0 (default: positive only). */
  allowZero?: boolean;
  integer?: boolean;
  decimals?: number;
  hint?: ReactNode;
  disabled?: boolean;
  messages: { required: string; positive: string; nonNegative: string; integer: string; range: (a: string, b: string) => string };
  className?: string;
  id?: string;
  hideLabel?: boolean;
  format?: (n: number) => string;
}

/**
 * Decimal text input. Accepts "," or "." as decimal separator, validates as
 * the user types, and only reports valid numbers upward.
 */
export function NumberField(p: NumberFieldProps) {
  const autoId = useId();
  const id = p.id ?? autoId;
  const display = (n: number) => (p.format ? p.format(n) : String(p.decimals !== undefined ? Number(n.toFixed(p.decimals)) : n));
  const [text, setText] = useState(() => display(p.value));
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);

  // Sync from outside when not editing (e.g. linked width/height, unit change).
  useEffect(() => {
    if (!focused) {
      setText(display(p.value));
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.value, p.decimals, focused]);

  const validate = (s: string): { v?: number; err?: string } => {
    const m = p.messages;
    if (s.trim() === '') return { err: m.required };
    const v = parseDecimal(s);
    if (Number.isNaN(v)) return { err: p.allowZero ? m.nonNegative : m.positive };
    if (p.integer && !Number.isInteger(v)) return { err: m.integer };
    if (p.allowZero ? v < 0 : v <= 0) return { err: p.allowZero ? m.nonNegative : m.positive };
    if ((p.min !== undefined && v < p.min) || (p.max !== undefined && v > p.max)) {
      const f = (n: number) => String(Number(n.toFixed(p.integer ? 0 : (p.decimals ?? 2))));
      return { err: m.range(f(p.min ?? 0), p.max !== undefined ? f(p.max) : '∞') };
    }
    return { v };
  };

  const errId = `${id}-err`;
  const hintId = `${id}-hint`;
  return (
    <div className={p.className}>
      <Label htmlFor={id} className={p.hideLabel ? 'sr-only' : 'mb-1.5'}>
        {p.label}
      </Label>
      <div className="relative">
        <input
          id={id}
          type="text"
          inputMode={p.integer ? 'numeric' : 'decimal'}
          autoComplete="off"
          spellCheck={false}
          disabled={p.disabled}
          className={cx(inputBase, p.unit && 'pr-11')}
          value={text}
          aria-invalid={error ? true : undefined}
          aria-describedby={cx(error && errId, p.hint && hintId) || undefined}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            // What is shown must be what is used: invalid text reverts to the last valid value.
            const r = validate(text);
            setText(display(r.v !== undefined ? r.v : p.value));
            setError(null);
          }}
          onChange={(e) => {
            const s = e.target.value;
            setText(s);
            const r = validate(s);
            setError(r.err ?? null);
            if (r.v !== undefined) p.onChange(r.v);
          }}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
            e.preventDefault();
            const cur = parseDecimal(text);
            if (Number.isNaN(cur)) return;
            const step = p.integer ? 1 : e.shiftKey ? 1 : p.decimals && p.decimals > 1 ? 0.1 : 1;
            let v = cur + (e.key === 'ArrowUp' ? step : -step);
            v = Number(v.toFixed(6));
            const r = validate(String(v));
            if (r.v !== undefined) {
              setText(display(r.v));
              setError(null);
              p.onChange(r.v);
            }
          }}
        />
        {p.unit && (
          <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted">
            {p.unit}
          </span>
        )}
      </div>
      {p.hint && !error && (
        <p id={hintId} className="mt-1 text-xs text-muted">
          {p.hint}
        </p>
      )}
      {error && (
        <p id={errId} className="mt-1 text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function Select<T extends string>({
  label, value, onChange, options, hint, className, hideLabel,
}: {
  label: ReactNode;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  hint?: ReactNode;
  className?: string;
  hideLabel?: boolean;
}) {
  const id = useId();
  return (
    <div className={className}>
      <Label htmlFor={id} className={hideLabel ? 'sr-only' : 'mb-1.5'}>
        {label}
      </Label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value as T)}
          aria-describedby={hint ? `${id}-h` : undefined}
          className={cx(inputBase, 'appearance-none pr-9')}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      </div>
      {hint && (
        <p id={`${id}-h`} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function TextField({ label, value, onChange, suffix, className }: { label: ReactNode; value: string; onChange: (v: string) => void; suffix?: string; className?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <Label htmlFor={id} className="mb-1.5">
        {label}
      </Label>
      <div className="flex">
        <input id={id} className={cx(inputBase, suffix && 'rounded-r-none')} value={value} onChange={(e) => onChange(e.target.value)} maxLength={80} />
        {suffix && <span className="flex items-center rounded-r-md border border-l-0 border-control bg-surface-2 px-3 text-sm text-muted">{suffix}</span>}
      </div>
    </div>
  );
}

/* ------------------------------ Segmented ------------------------------ */
export function Segmented<T extends string>({
  label, value, onChange, options, className, columns,
}: {
  label: ReactNode;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; description?: ReactNode; tone?: 'warn' }[];
  className?: string;
  columns?: 1 | 2 | 3 | 4;
}) {
  const name = useId();
  const grid = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-2 sm:grid-cols-4' }[columns ?? 2];
  return (
    <fieldset className={className}>
      <legend className="mb-1.5 text-sm font-medium text-ink">{label}</legend>
      <div className={cx('grid gap-1.5', grid)}>
        {options.map((o) => {
          const checked = o.value === value;
          return (
            <label
              key={o.value}
              className={cx(
                'relative flex cursor-pointer flex-col rounded-md border px-3 py-2 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand',
                checked ? 'border-brand bg-brand-light text-brand-dark' : 'border-line bg-white hover:border-control',
              )}
            >
              <input type="radio" name={name} value={o.value} checked={checked} onChange={() => onChange(o.value)} className="sr-only" />
              <span className={cx('font-medium', o.tone === 'warn' && !checked && 'text-ink')}>{o.label}</span>
              {o.description && <span className={cx('mt-0.5 text-xs', checked ? 'text-brand-dark/90' : 'text-muted')}>{o.description}</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/* ---------------------------------- Switch --------------------------------- */
export function Switch({ label, checked, onChange, description, className }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; description?: ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={cx('flex items-start justify-between gap-3', className)}>
      <label htmlFor={id} className="cursor-pointer text-sm">
        <span className="font-medium text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-muted">{description}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx('relative mt-0.5 inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors', checked ? 'border-brand bg-brand' : 'border-control bg-surface-2')}
      >
        <span aria-hidden className={cx('inline-block size-4 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-5' : 'translate-x-1 bg-control!')} />
      </button>
    </div>
  );
}

export function Checkbox({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 rounded border-control accent-[var(--color-brand)]" />
      {label}
    </label>
  );
}

/* ---------------------------------- Slider --------------------------------- */
export function Slider({ label, value, onChange, min, max, step = 1, format, hint }: { label: ReactNode; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; format?: (v: number) => string; hint?: ReactNode }) {
  const id = useId();
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <Label htmlFor={id}>{label}</Label>
        <output htmlFor={id} className="text-sm tabular text-muted">
          {format ? format(value) : value}
        </output>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-2 w-full cursor-pointer accent-[var(--color-brand)]" aria-describedby={hint ? `${id}-h` : undefined} />
      {hint && (
        <p id={`${id}-h`} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

/* ---------------------------------- Color ---------------------------------- */
export function ColorField({ label, value, onChange }: { label: ReactNode; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <input id={id} type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-9 w-11 cursor-pointer rounded-md border border-control bg-white p-1" />
      <Label htmlFor={id}>
        {label} <span className="font-mono text-xs uppercase text-muted">{value}</span>
      </Label>
    </div>
  );
}

/* ---------------------------------- Alert ---------------------------------- */
type Tone = 'info' | 'warning' | 'error' | 'success';
const TONE: Record<Tone, { cls: string; Icon: typeof Info }> = {
  info: { cls: 'border-line bg-surface-2 text-ink', Icon: Info },
  warning: { cls: 'border-warning/30 bg-warning-bg text-warning', Icon: AlertTriangle },
  error: { cls: 'border-danger/30 bg-danger-bg text-danger', Icon: XCircle },
  success: { cls: 'border-success/30 bg-success-bg text-success', Icon: CheckCircle2 },
};
export function Alert({ tone = 'info', children, className, title }: { tone?: Tone; children: ReactNode; className?: string; title?: ReactNode }) {
  const { cls, Icon } = TONE[tone];
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cx('flex gap-2.5 rounded-md border px-3 py-2.5 text-sm', cls, className)}>
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        <div className={cx(tone !== 'info' && 'text-ink/90', title && 'mt-0.5')}>{children}</div>
      </div>
    </div>
  );
}

/* ------------------------------- Disclosure ------------------------------- */
export function Disclosure({ title, children, defaultOpen = false }: { title: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="group rounded-md border border-line" open={defaultOpen}>
      <summary className="flex items-center justify-between px-3 py-2.5 text-sm font-medium text-ink hover:bg-surface-2">
        {title}
        <ChevronDown aria-hidden className="size-4 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-4 border-t border-line px-3 py-3">{children}</div>
    </details>
  );
}

/* --------------------------------- InfoTip --------------------------------- */
/** Small "?" that reveals a definition. Toggle on click; accessible by keyboard. */
export function InfoTip({ term, text, aria }: { term: string; text: string; aria: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <span className="relative inline-flex align-middle">
      <button
        type="button"
        aria-label={aria}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        onBlur={() => setOpen(false)}
        className="ml-1 inline-flex size-5 items-center justify-center rounded-full text-muted hover:text-brand"
      >
        <HelpCircle aria-hidden className="size-3.5" />
      </button>
      <span
        id={id}
        role="tooltip"
        hidden={!open}
        className="absolute left-1/2 top-6 z-30 w-64 -translate-x-1/2 rounded-md border border-line bg-white p-2.5 text-xs font-normal leading-relaxed text-ink shadow-pop"
      >
        <strong className="font-semibold">{term}. </strong>
        {text}
      </span>
    </span>
  );
}

/* ---------------------------------- Stats ---------------------------------- */
export function StatList({ items, className, cols = 2 }: { items: { label: ReactNode; value: ReactNode; tone?: 'warn' }[]; className?: string; cols?: 2 | 3 | 4 }) {
  const grid = { 2: 'grid-cols-2', 3: 'grid-cols-2 sm:grid-cols-3', 4: 'grid-cols-2 sm:grid-cols-4' }[cols];
  return (
    <dl className={cx('grid gap-px overflow-hidden rounded-md border border-line bg-line', grid, className)}>
      {items.map((it, i) => (
        <div key={i} className="bg-white px-3 py-2.5">
          <dt className="text-xs text-muted">{it.label}</dt>
          <dd className={cx('mt-0.5 text-sm font-semibold tabular', it.tone === 'warn' ? 'text-warning' : 'text-ink')}>{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Badge({ children, tone = 'brand' }: { children: ReactNode; tone?: 'brand' | 'neutral' | 'pro' }) {
  const cls = { brand: 'bg-brand-light text-brand-dark', neutral: 'bg-surface-2 text-muted border border-line', pro: 'bg-ink text-white' }[tone];
  return <span className={cx('inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide', cls)}>{children}</span>;
}

export function Panel({ title, children, className, actions }: { title?: ReactNode; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={cx('rounded-lg border border-line bg-white', className)}>
      {title && (
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          {actions}
        </div>
      )}
      <div className="space-y-4 p-4">{children}</div>
    </section>
  );
}

/** Visually hidden live region for announcing results to screen readers. */
export function LiveRegion({ message }: { message: string }) {
  return (
    <p className="sr-only" aria-live="polite" role="status">
      {message}
    </p>
  );
}
