'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Link2, Link2Off, Loader2 } from 'lucide-react';
import { fmtNumber, getDict, intlLocale } from '@/i18n';
import { href, type Locale } from '@/i18n/routes';
import {
  baseName, canAllocate, canvasScale, canvasToPdfImage, cropToCanvas, downloadBlob, drawHighQuality, EncodeError, encodeCanvas, extFor, formatBytes,
  loadImageFile, makeCanvas, maxCanvasPixels, releaseImage, type ExportFormat, type LoadedImage,
} from '@/lib/image';
import { defaultUnit, setHandoff, takeHandoff, usePref } from '@/lib/prefs';
import { resizeGeometry, type FitMode } from '@/lib/resize';
import { fromMm, mmToPx, pxToMm, toMm, unitPrecision, type Unit } from '@/lib/units';
import { buildPdf, pdfBlob, preloadPdf } from '@/lib/pdf';
import { track } from '@/lib/analytics';
import { Dropzone } from '../ui/Dropzone';
import { PreviewStage } from '../ui/PreviewStage';
import { Alert, Button, Checkbox, ColorField, Disclosure, InfoTip, NumberField, Panel, Segmented, Slider, StatList, Switch, TextField, cx } from '../ui/primitives';
import { ChangeFileButton, DoneBanner, DpiPicker, FileInfo, numMsgs, UnitSelect, Workspace } from './shared';

type OutFormat = ExportFormat | 'pdf';

const PRESETS_MM: { label: string; w: number; h: number }[] = [
  { label: '4 × 7 cm', w: 40, h: 70 },
  { label: '6 × 8.9 cm', w: 60, h: 89 },
  { label: '6 × 12 cm', w: 60, h: 120 },
  { label: '10 × 15 cm', w: 100, h: 150 },
  { label: '4 × 6 in', w: 101.6, h: 152.4 },
  { label: '5 × 7 in', w: 127, h: 177.8 },
  { label: 'A4', w: 210, h: 297 },
  { label: 'Letter', w: 215.9, h: 279.4 },
];

export default function ResizeTool({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const r = t.resize;
  const m = numMsgs(t);
  useEffect(() => preloadPdf(), []);
  const router = useRouter();

  const [img, setImg] = useState<LoadedImage | null>(null);
  const [unit, setUnit] = usePref<Unit>('pr.resize.unit', defaultUnit(locale));
  const [dpi, setDpiRaw] = useState(300);
  const [wMm, setWMm] = useState(100);
  const [hMm, setHMm] = useState(100);
  const [lock, setLock] = useState(true);
  const [mode, setMode] = useState<FitMode>('contain');
  const [bgTransparent, setBgTransparent] = useState(true);
  const [bg, setBg] = useState('#ffffff');
  const [focus, setFocus] = useState({ x: 0.5, y: 0.5 });
  const [format, setFormat] = useState<OutFormat>('pdf');
  const [quality, setQuality] = useState(92);
  const [fileName, setFileName] = useState('');
  const [ghost, setGhost] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ name: string; size: number; blob: Blob } | null>(null);
  const imgRef = useRef<LoadedImage | null>(null);

  const accept = useCallback((li: LoadedImage, size?: { wMm?: number; hMm?: number }) => {
    releaseImage(imgRef.current);
    imgRef.current = li;
    setImg(li);
    setDone(null);
    setError(null);
    setFocus({ x: 0.5, y: 0.5 });
    setFileName(baseName(li.name) + '-printready');
    setFormat(li.hasTransparency ? 'png' : 'pdf');
    // Initial size: the declared physical size when it is print-like (≥150 DPI), otherwise the size at 300 DPI.
    const startDpi = size?.wMm ? li.width / (size.wMm / 25.4) : li.sourceDpi && li.sourceDpi >= 150 ? li.sourceDpi : 300;
    const w = size?.wMm ?? pxToMm(li.width, startDpi);
    setWMm(w);
    setHMm(size?.hMm ?? (w * li.height) / li.width);
    setLock(true);
    setMode('contain');
  }, []);

  useEffect(() => {
    const h = takeHandoff();
    if (h) accept(h.img, h);
    return () => releaseImage(imgRef.current);
  }, [accept]);

  /** In pixel mode, DPI only changes metadata, so keep pixel counts constant. */
  const setDpi = (v: number) => {
    if (unit === 'px') {
      setWMm((w) => (w * dpi) / v);
      setHMm((h) => (h * dpi) / v);
    }
    setDpiRaw(v);
  };

  const ratio = img ? img.height / img.width : 1;
  const setW = (mm: number) => {
    setWMm(mm);
    if (lock) setHMm(mm * ratio);
    setDone(null);
  };
  const setH = (mm: number) => {
    setHMm(mm);
    if (lock) setWMm(mm / ratio);
    setDone(null);
  };
  const toggleLock = () => {
    const next = !lock;
    setLock(next);
    if (next) setHMm(wMm * ratio);
  };
  const chooseMode = (md: FitMode) => {
    setMode(md);
    setDone(null);
    if (md !== 'contain') setLock(false);
  };

  // Units: value shown in the selected unit; px uses the current DPI.
  const toUnit = (mm: number) => (unit === 'px' ? Math.round((mm / 25.4) * dpi) : Number(fromMm(mm, unit).toFixed(unitPrecision(unit))));
  const fromUnit = (v: number) => (unit === 'px' ? pxToMm(v, dpi) : toMm(v, unit));

  const calc = useMemo(() => {
    if (!img) return null;
    const boxW = mmToPx(wMm, dpi);
    const boxH = mmToPx(hMm, dpi);
    const g = resizeGeometry({ srcW: img.width, srcH: img.height, boxW, boxH, mode, focusX: focus.x, focusY: focus.y });
    const outWmm = pxToMm(g.outW, dpi);
    const outHmm = pxToMm(g.outH, dpi);
    // Physical (unrounded) geometry for PDF, computed in micrometres.
    const pg = resizeGeometry({ srcW: img.width, srcH: img.height, boxW: Math.round(wMm * 1000), boxH: Math.round(hMm * 1000), mode, focusX: focus.x, focusY: focus.y });
    return {
      g, outWmm, outHmm, pg,
      pageWmm: pg.outW / 1000, pageHmm: pg.outH / 1000,
      upscale: Math.max(g.scaleX, g.scaleY),
      fits: canAllocate(g.outW, g.outH),
    };
  }, [img, wMm, hMm, dpi, mode, focus]);

  const prec = unit === 'px' ? 0 : unitPrecision(unit);
  const fLen = (mm: number) => (unit === 'px' ? `${Math.round((mm / 25.4) * dpi)} px` : `${fmtNumber(locale, fromMm(mm, unit), prec)} ${unit}`);
  const physUnit = unit === 'px' ? 'cm' : unit;
  const fPhys = (mm: number) => `${fmtNumber(locale, fromMm(mm, physUnit), unitPrecision(physUnit))} ${physUnit}`;

  const exportFile = async () => {
    if (!img || !calc) return;
    setBusy(true);
    setError(null);
    setDone(null);
    track('process_started', { tool: 'resize', format, mode });
    try {
      let blob: Blob;
      const name = `${(fileName || 'printready').replace(/[^\p{L}\p{N}_-]+/gu, '-')}.${extFor(format)}`;
      if (format === 'pdf') {
        // Keep the original pixels: crop (if needed) at native resolution, then let the PDF scale it physically.
        const { pg } = calc;
        const sx = Math.round(pg.src.x), sy = Math.round(pg.src.y);
        const sw = Math.max(1, Math.round(pg.src.w)), sh = Math.max(1, Math.round(pg.src.h));
        const identity = sx === 0 && sy === 0 && sw === img.width && sh === img.height;
        let image;
        if (identity && (img.format === 'jpeg' || img.format === 'png')) {
          image = { bytes: img.bytes, kind: img.format === 'jpeg' ? ('jpeg' as const) : ('png' as const) };
        } else {
          const c = cropToCanvas(img.bitmap, sx, sy, sw, sh);
          image = await canvasToPdfImage(c, img.hasTransparency);
          c.width = c.height = 0;
        }
        const bytes = await buildPdf({
          images: [image],
          title: name,
          pages: [{
            widthMm: calc.pageWmm,
            heightMm: calc.pageHmm,
            background: mode === 'pad' && !bgTransparent ? bg : undefined,
            placements: [{ image: 0, rect: { x: pg.dst.x / 1000, y: pg.dst.y / 1000, w: pg.dst.w / 1000, h: pg.dst.h / 1000 } }],
          }],
        });
        blob = pdfBlob(bytes);
      } else {
        const { g } = calc;
        if (!calc.fits) throw new Error('canvas');
        const c = makeCanvas(g.outW, g.outH);
        const ctx = c.getContext('2d') as CanvasRenderingContext2D;
        if (mode === 'pad' && !bgTransparent) {
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, g.outW, g.outH);
        }
        drawHighQuality(ctx, img.bitmap, g.src.x, g.src.y, g.src.w, g.src.h, g.dst.x, g.dst.y, g.dst.w, g.dst.h);
        blob = await encodeCanvas(c, format, dpi, quality / 100);
        c.width = c.height = 0; // release memory
      }
      downloadBlob(blob, name);
      setDone({ name, size: blob.size, blob });
      track('download_completed', { tool: 'resize', format });
    } catch (e) {
      const code = e instanceof EncodeError ? e.code : (e as Error).message === 'canvas' ? 'canvas' : 'generic';
      setError(code === 'canvas' ? t.errors.canvasTooLarge(fmtNumber(locale, maxCanvasPixels() / 1e6, 0)) : code === 'generic' ? t.errors.generic : t.errors[code]);
      track('process_error', { tool: 'resize', code });
    } finally {
      setBusy(false);
    }
  };

  const sendTo = async (tool: 'labels') => {
    if (!done || !calc) return;
    // PDFs cannot be re-used as images; send a PNG of the current result instead.
    let source: Blob = done.blob;
    if (format === 'pdf' && img) {
      const { g } = calc;
      const k = canvasScale(g.outW, g.outH);
      const c = makeCanvas(Math.max(1, Math.floor(g.outW * k)), Math.max(1, Math.floor(g.outH * k)));
      drawHighQuality(c.getContext('2d') as CanvasRenderingContext2D, img.bitmap, g.src.x, g.src.y, g.src.w, g.src.h, g.dst.x * k, g.dst.y * k, g.dst.w * k, g.dst.h * k);
      source = await encodeCanvas(c, 'png', dpi);
    }
    const li = await loadImageFile(source, done.name.replace(/\.pdf$/, '.png'));
    setHandoff({ img: li, wMm: calc.outWmm, hMm: calc.outHmm, from: 'resize' });
    track('tool_handoff', { from: 'resize', to: tool });
    router.push(href(locale, tool));
  };

  if (!img || !calc) {
    return (
      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <Dropzone locale={locale} tool="resize" sample="label" onImages={([li]) => accept(li)} />
        <ExampleCard locale={locale} />
      </div>
    );
  }

  const { g } = calc;
  const roundingDiff = format !== 'pdf' && (Math.abs(calc.outWmm - (mode === 'contain' ? calc.pageWmm : wMm)) > 0.005 || Math.abs(calc.outHmm - (mode === 'contain' ? calc.pageHmm : hMm)) > 0.005);
  const pageW = format === 'pdf' ? calc.pageWmm : calc.outWmm;
  const pageH = format === 'pdf' ? calc.pageHmm : calc.outHmm;
  // Source pixels per printed inch (the real detail available), independent of the export DPI.
  const printedDpi = Math.min(calc.pg.src.w / (calc.pg.dst.w / 1000 / 25.4), calc.pg.src.h / (calc.pg.dst.h / 1000 / 25.4));
  const lowRes = printedDpi < 150;

  const controls = (
    <>
      <Panel title={r.fileInfo}>
        <FileInfo locale={locale} img={img} unit={unit} actions={<ChangeFileButton locale={locale} onClick={() => { releaseImage(imgRef.current); imgRef.current = null; setImg(null); }} />} />
      </Panel>

      <Panel title={r.size}>
        <UnitSelect locale={locale} value={unit} onChange={setUnit} />
        <div className="flex items-end gap-2">
          <NumberField className="flex-1" label={t.common.width} value={toUnit(wMm)} decimals={prec} integer={unit === 'px'} unit={t.common.unitShort[unit]} onChange={(v) => setW(fromUnit(v))} max={unit === 'px' ? 100000 : fromMm(10000, unit)} messages={m} />
          <button
            type="button"
            onClick={toggleLock}
            aria-pressed={lock}
            aria-label={lock ? r.lockOn : r.lockOff}
            title={r.lock}
            className={cx('mb-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-md border', lock ? 'border-brand bg-brand-light text-brand' : 'border-control text-muted hover:text-ink')}
          >
            {lock ? <Link2 aria-hidden className="size-4" /> : <Link2Off aria-hidden className="size-4" />}
          </button>
          <NumberField className="flex-1" label={t.common.height} value={toUnit(hMm)} decimals={prec} integer={unit === 'px'} unit={t.common.unitShort[unit]} onChange={(v) => setH(fromUnit(v))} max={unit === 'px' ? 100000 : fromMm(10000, unit)} messages={m} />
        </div>
        <div className="-mt-2 flex items-center justify-between gap-2">
          <p className="text-xs text-muted">{lock ? r.lockOn : r.lockOff}</p>
          <button
            type="button"
            className="text-xs font-medium text-brand hover:underline"
            onClick={() => {
              const w = pxToMm(img.width, img.sourceDpi && img.sourceDpi >= 150 ? img.sourceDpi : 300);
              setLock(true);
              setMode('contain');
              setWMm(w);
              setHMm((w * img.height) / img.width);
              setFocus({ x: 0.5, y: 0.5 });
              setDone(null);
            }}
          >
            {t.common.reset}
          </button>
        </div>
        <DpiPicker locale={locale} value={dpi} onChange={setDpi} />
        {unit === 'px' && <p className="-mt-2 text-xs text-muted">{r.pxModeNote}</p>}
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted">{r.presets}</p>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS_MM.map((p) => (
              <button
                key={p.label}
                type="button"
                className="rounded border border-line px-2 py-1 text-xs text-ink hover:border-brand hover:text-brand"
                onClick={() => {
                  const portrait = img.height >= img.width;
                  const [w, h] = portrait ? [p.w, p.h] : [p.h, p.w];
                  setLock(false);
                  setWMm(w);
                  setHMm(h);
                  setDone(null);
                }}
              >
                {locale === 'es' ? p.label.replace('Letter', 'Carta') : p.label}
              </button>
            ))}
          </div>
        </div>
      </Panel>

      <Panel title={r.mode}>
        <Segmented
          label={<span className="sr-only">{r.mode}</span>}
          value={mode}
          onChange={chooseMode}
          columns={2}
          options={(['contain', 'pad', 'cover', 'stretch'] as FitMode[]).map((k) => ({ value: k, label: r.modes[k].t, description: r.modes[k].d }))}
        />
        {mode === 'stretch' && <Alert tone="warning">{r.stretchWarn}</Alert>}
        {mode === 'contain' && Math.abs(wMm / hMm - img.width / img.height) / (img.width / img.height) > 0.005 && (
          <Alert tone="info">{r.ratioHint(fPhys(calc.pageWmm), fPhys(calc.pageHmm))}</Alert>
        )}
        {mode === 'pad' && (
          <div className="space-y-3">
            <Switch label={t.common.transparent} checked={bgTransparent} onChange={setBgTransparent} />
            {!bgTransparent && <ColorField label={t.common.background} value={bg} onChange={setBg} />}
          </div>
        )}
        {mode === 'cover' && (
          <div className="space-y-3">
            <p className="text-xs text-muted">{r.focus}</p>
            <Slider label={r.focusX} value={Math.round(focus.x * 100)} min={0} max={100} onChange={(v) => setFocus((f) => ({ ...f, x: v / 100 }))} format={(v) => `${v}%`} />
            <Slider label={r.focusY} value={Math.round(focus.y * 100)} min={0} max={100} onChange={(v) => setFocus((f) => ({ ...f, y: v / 100 }))} format={(v) => `${v}%`} />
          </div>
        )}
      </Panel>
    </>
  );

  const preview = (
    <PreviewStage
      locale={locale}
      widthMm={pageW}
      heightMm={pageH}
      unit={unit}
      checker={img.hasTransparency || (mode === 'pad' && bgTransparent)}
      minHeight={380}
      description={`${t.common.preview}: ${fPhys(pageW)} × ${fPhys(pageH)}, ${g.outW} × ${g.outH} px, ${r.modes[mode].t}.`}
      toolbar={<span className="ml-2 hidden sm:inline">· {g.outW} × {g.outH} px · {dpi} DPI</span>}
      render={(pxPerMm) => {
        const k = (pageW * pxPerMm) / (format === 'pdf' ? calc.pg.outW : g.outW);
        const geo = format === 'pdf' ? calc.pg : g;
        const dispW = img.width * geo.scaleX * k;
        const dispH = img.height * geo.scaleY * k;
        const left = (geo.dst.x - geo.src.x * geo.scaleX) * k;
        const top = (geo.dst.y - geo.src.y * geo.scaleY) * k;
        return (
          <>
            {ghost && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={img.url} alt="" aria-hidden className="pointer-events-none absolute max-w-none opacity-30" style={{ left, top, width: dispW, height: dispH }} />
            )}
            <div
              className={cx('absolute inset-0 overflow-hidden', mode === 'cover' && 'cursor-grab touch-none active:cursor-grabbing')}
              style={{ background: mode === 'pad' && !bgTransparent ? bg : undefined }}
              onPointerDown={(e) => {
                if (mode !== 'cover') return;
                (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
                const start = { x: e.clientX, y: e.clientY, f: focus };
                const overflowX = dispW - pageW * pxPerMm;
                const overflowY = dispH - pageH * pxPerMm;
                const move = (ev: PointerEvent) => {
                  setFocus({
                    x: overflowX > 1 ? Math.max(0, Math.min(1, start.f.x - (ev.clientX - start.x) / overflowX)) : 0.5,
                    y: overflowY > 1 ? Math.max(0, Math.min(1, start.f.y - (ev.clientY - start.y) / overflowY)) : 0.5,
                  });
                };
                const up = () => {
                  window.removeEventListener('pointermove', move);
                  window.removeEventListener('pointerup', up);
                };
                window.addEventListener('pointermove', move);
                window.addEventListener('pointerup', up);
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="" draggable={false} className="pointer-events-none absolute max-w-none select-none" style={{ left, top, width: dispW, height: dispH }} />
            </div>
          </>
        );
      }}
    />
  );

  const aside = (
    <Panel title={r.outputSummary}>
      <StatList
        cols={2}
        items={[
          { label: t.common.physical, value: `${fPhys(pageW)} × ${fPhys(pageH)}` },
          format === 'pdf'
            ? { label: t.common.pixels, value: `${Math.round(calc.pg.src.w)} × ${Math.round(calc.pg.src.h)} px` }
            : { label: t.common.pixels, value: `${g.outW} × ${g.outH} px` },
          { label: t.common.effectiveDpi, value: `${fmtNumber(locale, format === 'pdf' ? printedDpi : Math.min(dpi, printedDpi), 0)} DPI`, tone: lowRes ? 'warn' : undefined },
          { label: t.common.format, value: format === 'pdf' ? 'PDF' : format.toUpperCase() },
        ]}
      />
      {lowRes && <Alert tone="warning">{r.lowRes}</Alert>}
      {format !== 'pdf' && calc.upscale > 1.01 && <Alert tone="info">{r.upscale(`${fmtNumber(locale, (calc.upscale - 1) * 100, 0)} %`)}</Alert>}
      {roundingDiff && <p className="text-xs text-muted">{r.roundingNote(fPhys(calc.outWmm), fPhys(calc.outHmm))}</p>}
      {format !== 'pdf' && !calc.fits && <Alert tone="error">{t.errors.canvasTooLarge(fmtNumber(locale, maxCanvasPixels() / 1e6, 0))}</Alert>}

      <Segmented
        label={r.exportAs}
        value={format}
        onChange={(f) => { setFormat(f); setDone(null); }}
        columns={4}
        options={[
          { value: 'pdf', label: 'PDF' },
          { value: 'png', label: 'PNG' },
          { value: 'jpeg', label: 'JPG' },
          { value: 'webp', label: 'WEBP' },
        ]}
      />
      {format === 'pdf' && <p className="-mt-2 text-xs text-muted">{r.pdfNote}</p>}
      {format === 'jpeg' && (img.hasTransparency || (mode === 'pad' && bgTransparent)) && <Alert tone="warning">{r.jpgAlphaWarn}</Alert>}
      {(format === 'png' || format === 'jpeg') && <p className="-mt-2 text-xs text-muted">{t.common.dpiMetaNote}</p>}

      <Disclosure title={t.common.advanced}>
        <TextField label={r.filename} value={fileName} onChange={setFileName} suffix={`.${extFor(format)}`} />
        {(format === 'jpeg' || format === 'webp') && <Slider label={r.quality} value={quality} min={50} max={100} onChange={setQuality} format={(v) => `${v}%`} />}
        <Checkbox label={r.showOriginal} checked={ghost} onChange={setGhost} />
      </Disclosure>

      <Button size="lg" className="w-full" onClick={exportFile} disabled={busy || (format !== 'pdf' && !calc.fits)}>
        {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Download aria-hidden className="size-4" />}
        {busy ? t.common.generating : r.exportBtn(format === 'jpeg' ? 'JPG' : format.toUpperCase())}
      </Button>
      {error && <Alert tone="error">{error}</Alert>}
      {done && (
        <DoneBanner
          locale={locale}
          message={`${t.common.downloadReady(done.name)} ${t.common.fileSize}: ${formatBytes(done.size, intlLocale(locale))}.`}
          onAnother={() => { releaseImage(imgRef.current); imgRef.current = null; setImg(null); setDone(null); }}
          next={[{ tool: 'labels', label: t.common.sendToLabels, onClick: () => sendTo('labels') }]}
        />
      )}
    </Panel>
  );

  return <Workspace controls={controls} preview={preview} aside={aside} />;
}

function ExampleCard({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  return (
    <aside className="rounded-lg border border-line bg-white p-5">
      <h2 className="text-sm font-semibold text-ink">{t.toolShell.exampleTitle}</h2>
      <svg viewBox="0 0 200 140" className="mt-3 w-full" aria-hidden>
        <rect x="10" y="20" width="60" height="100" rx="2" fill="#EAF5F1" stroke="#176B57" />
        <path d="M80 70h30m-6-5 6 5-6 5" stroke="#176B57" strokeWidth="1.5" fill="none" />
        <rect x="122" y="31" width="52" height="77" fill="#176B57" />
        <g stroke="#64748B" strokeWidth=".8">
          <line x1="122" y1="118" x2="174" y2="118" /><line x1="182" y1="31" x2="182" y2="108" />
        </g>
        <text x="148" y="130" fontSize="9" textAnchor="middle" fill="#182230">6 cm</text>
        <text x="186" y="72" fontSize="9" fill="#182230">8.9</text>
      </svg>
      <p className="mt-2 text-sm text-muted">6 × 8.9 cm · 300 DPI → 709 × 1051 px</p>
      <p className="mt-1 text-xs text-muted">PDF · PNG · JPG · WEBP</p>
      <InfoTip term="DPI" text={t.glossary.dpi} aria={t.common.infoAbout('DPI')} />
    </aside>
  );
}
