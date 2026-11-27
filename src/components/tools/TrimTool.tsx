'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Loader2, RotateCcw, Undo2 } from 'lucide-react';
import { fmtNumber, getDict, intlLocale } from '@/i18n';
import { href, type Locale } from '@/i18n/routes';
import { baseName, canAllocate, maxCanvasPixels, downloadBlob, EncodeError, encodeCanvas, extFor, formatBytes, getPixels, loadImageFile, makeCanvas, releaseImage, type ExportFormat, type LoadedImage } from '@/lib/image';
import { clampCrop, computeTrim, type BorderMode, type CropBox, type TrimOptions, type TrimResult } from '@/lib/trim';
import { setHandoff } from '@/lib/prefs';
import { track } from '@/lib/analytics';
import { Dropzone } from '../ui/Dropzone';
import { PreviewStage } from '../ui/PreviewStage';
import { Alert, Button, Checkbox, ColorField, NumberField, Panel, Segmented, Slider, StatList, Switch } from '../ui/primitives';
import { ChangeFileButton, DoneBanner, FileInfo, numMsgs, Workspace } from './shared';

const ZERO: CropBox = { top: 0, right: 0, bottom: 0, left: 0 };
type Sides = TrimOptions['sides'];

export default function TrimTool({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const T = t.trim;
  const m = numMsgs(t);
  const router = useRouter();

  const [img, setImg] = useState<LoadedImage | null>(null);
  const imgRef = useRef<LoadedImage | null>(null);
  const [mode, setMode] = useState<BorderMode>('auto');
  const [tolerance, setTolerance] = useState(12);
  const [color, setColor] = useState('#ffffff');
  const [sides, setSides] = useState<Sides>({ top: true, right: true, bottom: true, left: true });
  const [crop, setCropRaw] = useState<CropBox>(ZERO);
  const [history, setHistory] = useState<CropBox[]>([]);
  const [detection, setDetection] = useState<TrimResult | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [restore, setRestore] = useState(false);
  const [padTransparent, setPadTransparent] = useState(true);
  const [padColor, setPadColor] = useState('#ffffff');
  const [format, setFormat] = useState<ExportFormat>('png');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [done, setDone] = useState<{ name: string; size: number; blob: Blob } | null>(null);

  const worker = useRef<Worker | null>(null);
  const pixelsRef = useRef<ImageData | null>(null);
  const reqId = useRef(0);

  const cropRef = useRef<CropBox>(ZERO);
  const setCrop = useCallback((c: CropBox, record = true) => {
    const prev = cropRef.current;
    if (record && JSON.stringify(prev) !== JSON.stringify(c)) setHistory((h) => [...h.slice(-30), prev]);
    cropRef.current = c;
    setCropRaw(c);
    setDone(null);
  }, []);

  /* --------------------------- load image + worker --------------------------- */
  const accept = useCallback((li: LoadedImage) => {
    if (!canAllocate(li.width, li.height)) {
      // Pixel analysis needs the full-resolution image in memory.
      releaseImage(li);
      setLoadError(t.errors.canvasTooLarge(fmtNumber(locale, maxCanvasPixels() / 1e6, 0)));
      return;
    }
    setLoadError(null);
    releaseImage(imgRef.current);
    imgRef.current = li;
    setImg(li);
    setHistory([]);
    cropRef.current = ZERO;
    setCropRaw(ZERO);
    setDone(null);
    setError(null);
    setFormat(li.format === 'jpeg' ? 'jpeg' : 'png');
    const px = getPixels(li.bitmap);
    pixelsRef.current = px;
    try {
      worker.current?.terminate();
      worker.current = new Worker(new URL('../../lib/trim.worker.ts', import.meta.url), { type: 'module' });
      const copy = px.data.slice().buffer;
      worker.current.postMessage({ type: 'load', buffer: copy, width: px.width, height: px.height }, [copy]);
    } catch {
      worker.current = null; // fall back to main-thread detection
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => {
    worker.current?.terminate();
    releaseImage(imgRef.current);
  }, []);

  const opts = useMemo<TrimOptions>(() => {
    const n = parseInt(color.slice(1), 16);
    return { mode, tolerance, sides, color: [(n >> 16) & 255, (n >> 8) & 255, n & 255] };
  }, [mode, tolerance, sides, color]);

  // Re-detect whenever the options change (debounced).
  useEffect(() => {
    if (!img || !pixelsRef.current) return;
    const id = ++reqId.current;
    setDetecting(true);
    const apply = (res: TrimResult) => {
      if (id !== reqId.current) return;
      setDetecting(false);
      setDetection(res);
      setCrop(res.crop);
    };
    const timer = setTimeout(() => {
      const w = worker.current;
      const local = () => apply(computeTrim(pixelsRef.current!, opts));
      if (!w) return local();
      // If the worker fails or does not answer (blocked by the browser), fall back to the main thread.
      let settled = false;
      const finish = (fn: () => void) => {
        if (settled) return;
        settled = true;
        clearTimeout(guard);
        w.removeEventListener('message', onMsg);
        w.removeEventListener('error', onErr);
        fn();
      };
      const onMsg = (e: MessageEvent) => e.data.id === id && finish(() => apply(e.data.result));
      const onErr = () => finish(() => { worker.current?.terminate(); worker.current = null; local(); });
      const guard = setTimeout(onErr, 8000);
      w.addEventListener('message', onMsg);
      w.addEventListener('error', onErr);
      w.postMessage({ type: 'detect', id, opts });
    }, 120);
    return () => clearTimeout(timer);
  }, [img, opts, setCrop]);

  const result = useMemo(() => {
    if (!img) return null;
    const c = clampCrop(crop, img.width, img.height);
    const w = img.width - c.left - c.right;
    const h = img.height - c.top - c.bottom;
    let outW = w, outH = h;
    if (restore) {
      const r = img.width / img.height;
      if (w / h > r) outH = Math.round(w / r);
      else outW = Math.round(h * r);
    }
    return { c, w, h, outW, outH };
  }, [img, crop, restore]);

  const render = async (): Promise<HTMLCanvasElement> => {
    const { c, w, h, outW, outH } = result!;
    const cv = makeCanvas(outW, outH);
    const ctx = cv.getContext('2d') as CanvasRenderingContext2D;
    if (restore && !padTransparent) {
      ctx.fillStyle = padColor;
      ctx.fillRect(0, 0, outW, outH);
    }
    ctx.drawImage(img!.bitmap, c.left, c.top, w, h, Math.round((outW - w) / 2), Math.round((outH - h) / 2), w, h);
    return cv;
  };

  const exportFile = async () => {
    if (!img || !result) return;
    setBusy(true);
    setError(null);
    track('process_started', { tool: 'trim', format });
    try {
      const cv = await render();
      const blob = await encodeCanvas(cv, format, img.sourceDpi, 0.95);
      const name = `${baseName(img.name)}-${locale === 'es' ? 'sin-bordes' : 'trimmed'}.${extFor(format)}`;
      downloadBlob(blob, name);
      setDone({ name, size: blob.size, blob });
      track('download_completed', { tool: 'trim', format });
    } catch (e) {
      setError(e instanceof EncodeError ? t.errors[e.code] : t.errors.generic);
    } finally {
      setBusy(false);
    }
  };

  const sendTo = async (tool: 'labels' | 'resize') => {
    if (!img) return;
    const cv = await render();
    const blob = await encodeCanvas(cv, 'png', img.sourceDpi);
    const li = await loadImageFile(blob, `${baseName(img.name)}.png`);
    setHandoff({ img: li, from: 'trim' });
    track('tool_handoff', { from: 'trim', to: tool });
    router.push(href(locale, tool));
  };

  if (!img || !result) {
    return (
      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <div className="space-y-3">
          <Dropzone locale={locale} tool="trim" sample="bordered" onImages={([li]) => accept(li)} />
          {loadError && <Alert tone="error">{loadError}</Alert>}
        </div>
        <aside className="rounded-lg border border-line bg-white p-5">
          <h2 className="text-sm font-semibold text-ink">{t.toolShell.exampleTitle}</h2>
          <svg viewBox="0 0 200 120" className="mt-3 w-full" aria-hidden>
            <rect x="5" y="10" width="80" height="100" fill="#fff" stroke="#CBD5E1" />
            <rect x="5" y="10" width="80" height="22" fill="#E11D48" opacity=".15" />
            <rect x="5" y="88" width="80" height="22" fill="#E11D48" opacity=".15" />
            <rect x="5" y="32" width="18" height="56" fill="#E11D48" opacity=".15" />
            <rect x="67" y="32" width="18" height="56" fill="#E11D48" opacity=".15" />
            <rect x="23" y="32" width="44" height="56" rx="3" fill="#176B57" />
            <path d="M95 60h22m-5-5 5 5-5 5" stroke="#176B57" strokeWidth="1.5" fill="none" />
            <rect x="130" y="32" width="44" height="56" rx="3" fill="#176B57" />
          </svg>
          <p className="mt-2 text-sm text-muted">{T.removedArea}</p>
        </aside>
      </div>
    );
  }

  const { c, w, h, outW, outH } = result;
  const dpiForPreview = img.sourceDpi && img.sourceDpi >= 50 ? img.sourceDpi : 96;
  const toMmPx = (px: number) => (px / dpiForPreview) * 25.4;
  const nothing = detection && !detection.empty && c.top + c.right + c.bottom + c.left === 0;

  const controls = (
    <>
      <Panel title={t.resize.fileInfo}>
        <FileInfo locale={locale} img={img} unit="px" actions={<ChangeFileButton locale={locale} onClick={() => { releaseImage(imgRef.current); imgRef.current = null; setImg(null); }} />} />
      </Panel>
      <Panel title={T.borderType}>
        <Segmented label={<span className="sr-only">{T.borderType}</span>} value={mode} onChange={setMode} columns={2} options={(['auto', 'white', 'transparent', 'custom'] as BorderMode[]).map((k) => ({ value: k, label: T.types[k] }))} />
        {mode === 'custom' && <ColorField label={t.common.color} value={color} onChange={setColor} />}
        <Slider label={T.tolerance} value={tolerance} min={0} max={100} onChange={setTolerance} hint={T.toleranceHelp} />
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink">{T.sides}</legend>
          <div className="grid grid-cols-2 gap-2">
            {(['top', 'right', 'bottom', 'left'] as const).map((k) => (
              <Checkbox key={k} label={t.labels[k]} checked={sides[k]} onChange={(v) => setSides((s) => ({ ...s, [k]: v }))} />
            ))}
          </div>
        </fieldset>
      </Panel>
      <Panel title={T.manual}>
        <div className="grid grid-cols-2 gap-3">
          {(['top', 'right', 'bottom', 'left'] as const).map((k) => (
            <NumberField
              key={k}
              label={t.labels[k]}
              value={c[k]}
              integer
              allowZero
              unit="px"
              max={k === 'top' || k === 'bottom' ? img.height - 1 : img.width - 1}
              onChange={(v) => setCrop(clampCrop({ ...c, [k]: v }, img.width, img.height))}
              messages={m}
            />
          ))}
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" disabled={!history.length} onClick={() => { const prev = history[history.length - 1]; setHistory((hh) => hh.slice(0, -1)); setCrop(prev, false); }}>
            <Undo2 aria-hidden className="size-4" />
            {t.common.undo}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setCrop(ZERO)}>
            <RotateCcw aria-hidden className="size-4" />
            {t.common.reset}
          </Button>
        </div>
      </Panel>
    </>
  );

  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const preview = (
    <PreviewStage
      locale={locale}
      widthMm={toMmPx(img.width)}
      heightMm={toMmPx(img.height)}
      unit="px"
      checker
      minHeight={420}
      description={`${T.removedArea} ${T.removed(c.top, c.right, c.bottom, c.left)}`}
      toolbar={<span className="ml-2">· {img.width} × {img.height} px</span>}
      render={() => (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img.url} alt="" className="absolute inset-0 size-full" />
          <div aria-hidden className="absolute inset-x-0 top-0 bg-cut/35" style={{ height: pct(c.top, img.height) }} />
          <div aria-hidden className="absolute inset-x-0 bottom-0 bg-cut/35" style={{ height: pct(c.bottom, img.height) }} />
          <div aria-hidden className="absolute left-0 bg-cut/35" style={{ top: pct(c.top, img.height), bottom: pct(c.bottom, img.height), width: pct(c.left, img.width) }} />
          <div aria-hidden className="absolute right-0 bg-cut/35" style={{ top: pct(c.top, img.height), bottom: pct(c.bottom, img.height), width: pct(c.right, img.width) }} />
          <div aria-hidden className="absolute border border-dashed border-cut" style={{ top: pct(c.top, img.height), bottom: pct(c.bottom, img.height), left: pct(c.left, img.width), right: pct(c.right, img.width) }} />
        </>
      )}
    />
  );

  const aside = (
    <Panel title={T.detected}>
      <p className="text-sm text-ink" aria-live="polite">
        {detecting ? (
          <span className="inline-flex items-center gap-2 text-muted"><Loader2 aria-hidden className="size-4 animate-spin" />{T.detecting}</span>
        ) : (
          T.removed(c.top, c.right, c.bottom, c.left)
        )}
      </p>
      {detection?.empty && <Alert tone="warning">{T.allBg}</Alert>}
      {nothing && !detecting && <Alert tone="info">{T.nothing}</Alert>}
      <StatList items={[{ label: t.common.original, value: `${img.width} × ${img.height} px` }, { label: T.resultSize, value: `${outW} × ${outH} px` }]} />
      <Segmented label={T.after} value={restore ? 'restore' : 'keep'} onChange={(v) => { setRestore(v === 'restore'); setDone(null); }} columns={1} options={[{ value: 'keep', label: T.afterModes.keep }, { value: 'restore', label: T.afterModes.restore }]} />
      {restore && (
        <div className="space-y-3">
          <Switch label={t.common.transparent} checked={padTransparent} onChange={setPadTransparent} />
          {!padTransparent && <ColorField label={T.padColor} value={padColor} onChange={setPadColor} />}
        </div>
      )}
      <Segmented label={t.resize.exportAs} value={format} onChange={(f) => { setFormat(f); setDone(null); }} columns={3} options={[{ value: 'png', label: 'PNG' }, { value: 'jpeg', label: 'JPG' }, { value: 'webp', label: 'WEBP' }]} />
      {format === 'jpeg' && (img.hasTransparency || (restore && padTransparent)) && <Alert tone="warning">{t.resize.jpgAlphaWarn}</Alert>}
      <Button size="lg" className="w-full" onClick={exportFile} disabled={busy || detecting}>
        {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Download aria-hidden className="size-4" />}
        {T.exportBtn}
      </Button>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Button variant="secondary" onClick={() => sendTo('labels')} disabled={detecting}>{t.common.sendToLabels}</Button>
        <Button variant="secondary" onClick={() => sendTo('resize')} disabled={detecting}>{t.common.sendToResize}</Button>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      {done && <DoneBanner locale={locale} message={`${t.common.downloadReady(done.name)} ${t.common.fileSize}: ${formatBytes(done.size, intlLocale(locale))}. ${w} × ${h} px.`} onAnother={() => { releaseImage(imgRef.current); imgRef.current = null; setImg(null); setDone(null); }} />}
    </Panel>
  );

  return <Workspace controls={controls} preview={preview} aside={aside} />;
}
