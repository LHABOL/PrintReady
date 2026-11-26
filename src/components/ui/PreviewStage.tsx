'use client';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Maximize, Minus, Plus } from 'lucide-react';
import type { Unit } from '@/lib/units';
import { fromMm } from '@/lib/units';
import { fmtNumber, getDict } from '@/i18n';
import type { Locale } from '@/i18n/routes';
import { cx } from './primitives';

const RULER = 22;

interface Props {
  locale: Locale;
  /** Physical content size in mm. */
  widthMm: number;
  heightMm: number;
  unit: Unit;
  render: (pxPerMm: number) => ReactNode;
  /** Accessible text describing the preview content. */
  description: string;
  className?: string;
  minHeight?: number;
  checker?: boolean;
  toolbar?: ReactNode;
}

const STEPS: Record<'cm' | 'in' | 'mm', { mmPerUnit: number; majors: number[]; minorDiv: number }> = {
  cm: { mmPerUnit: 10, majors: [1, 2, 5, 10, 20, 50, 100], minorDiv: 10 },
  in: { mmPerUnit: 25.4, majors: [1, 2, 5, 10, 20, 50], minorDiv: 8 },
  mm: { mmPerUnit: 1, majors: [5, 10, 20, 50, 100, 200, 500], minorDiv: 5 },
};

export function PreviewStage({ locale, widthMm, heightMm, unit, render, description, className, minHeight = 320, checker, toolbar }: Props) {
  const t = getDict(locale);
  const box = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState({ w: 600, h: 420 });
  const [zoom, setZoom] = useState(1);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const r = e.contentRect;
      setAvail({ w: Math.max(120, r.width - RULER - 24), h: Math.max(120, r.height - RULER - 24) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => setZoom(1), [widthMm, heightMm]);

  const fit = Math.min(avail.w / widthMm, avail.h / heightMm);
  const scale = fit * zoom;
  const W = widthMm * scale;
  const H = heightMm * scale;
  const rulerUnit = unit === 'px' ? 'cm' : unit;
  const ticks = (lenMm: number, lenPx: number) => buildTicks(lenMm, lenPx, rulerUnit);
  const fmt = (v: number) => fmtNumber(locale, v, 2);

  return (
    <div className={cx('flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-white', className)}>
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
        <div className="min-w-0 truncate text-xs text-muted tabular">
          {fmt(fromMm(widthMm, rulerUnit))} × {fmt(fromMm(heightMm, rulerUnit))} {rulerUnit}
          {toolbar}
        </div>
        <div className="flex items-center gap-1" role="group" aria-label="Zoom">
          <ZoomBtn label={t.common.zoomOut} onClick={() => setZoom((z) => Math.max(0.25, z / 1.25))}>
            <Minus className="size-4" aria-hidden />
          </ZoomBtn>
          <span className="w-12 text-center text-xs tabular text-muted" aria-live="polite">
            {Math.round(zoom * 100)}%
          </span>
          <ZoomBtn label={t.common.zoomIn} onClick={() => setZoom((z) => Math.min(8, z * 1.25))}>
            <Plus className="size-4" aria-hidden />
          </ZoomBtn>
          <ZoomBtn label={t.common.zoomFit} onClick={() => setZoom(1)}>
            <Maximize className="size-4" aria-hidden />
          </ZoomBtn>
        </div>
      </div>
      <div ref={box} className="grid-paper relative flex-1 overflow-auto" style={{ minHeight }}>
        <div className="relative" style={{ width: W + RULER + 24, height: H + RULER + 24, minWidth: '100%', minHeight: '100%' }}>
          <div className="absolute" style={{ left: Math.max(RULER + 12, (avail.w + RULER + 24 - W) / 2 + RULER / 2), top: Math.max(RULER + 12, (avail.h + RULER + 24 - H) / 2 + RULER / 2) }}>
            {/* Horizontal ruler */}
            <svg aria-hidden className="absolute text-muted" style={{ left: 0, top: -RULER, width: W, height: RULER, overflow: 'visible' }}>
              {ticks(widthMm, W).map((tk, i) => (
                <g key={i}>
                  <line x1={tk.pos * scale} x2={tk.pos * scale} y1={RULER} y2={RULER - (tk.major ? 9 : 4)} stroke="currentColor" strokeWidth={1} />
                  {tk.label && (
                    <text x={tk.pos * scale + 2} y={9} fontSize={9} fill="currentColor" className="tabular">
                      {tk.label}
                    </text>
                  )}
                </g>
              ))}
            </svg>
            {/* Vertical ruler */}
            <svg aria-hidden className="absolute text-muted" style={{ top: 0, left: -RULER, width: RULER, height: H, overflow: 'visible' }}>
              {ticks(heightMm, H).map((tk, i) => (
                <g key={i}>
                  <line y1={tk.pos * scale} y2={tk.pos * scale} x1={RULER} x2={RULER - (tk.major ? 9 : 4)} stroke="currentColor" strokeWidth={1} />
                  {tk.label && (
                    <text x={2} y={tk.pos * scale + 10} fontSize={9} fill="currentColor" className="tabular">
                      {tk.label}
                    </text>
                  )}
                </g>
              ))}
            </svg>
            <div role="img" aria-label={description} className={cx('relative shadow-card ring-1 ring-ink/10', checker ? 'checker' : 'bg-white')} style={{ width: W, height: H }}>
              {render(scale)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ZoomBtn({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="inline-flex size-8 items-center justify-center rounded-md text-ink hover:bg-surface-2">
      {children}
    </button>
  );
}

function buildTicks(lenMm: number, lenPx: number, unit: 'cm' | 'in' | 'mm') {
  const cfg = STEPS[unit];
  const pxPerUnit = (lenPx / lenMm) * cfg.mmPerUnit;
  const major = cfg.majors.find((m) => m * pxPerUnit >= 36) ?? cfg.majors[cfg.majors.length - 1];
  const majorMm = major * cfg.mmPerUnit;
  const minorMm = majorMm / cfg.minorDiv;
  const showMinor = (minorMm / lenMm) * lenPx >= 4;
  const out: { pos: number; major: boolean; label?: string }[] = [];
  const step = showMinor ? minorMm : majorMm;
  const count = Math.floor(lenMm / step + 1e-6);
  if (count > 2000) return out;
  for (let i = 0; i <= count; i++) {
    const pos = i * step;
    const isMajor = showMinor ? i % cfg.minorDiv === 0 : true;
    out.push({ pos, major: isMajor, label: isMajor && i > 0 ? String(Math.round((pos / cfg.mmPerUnit) * 100) / 100) : undefined });
  }
  return out;
}
