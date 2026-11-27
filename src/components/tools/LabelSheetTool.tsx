'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Loader2, RotateCcw, Save, Trash2, X } from 'lucide-react';
import { fmtNumber, getDict } from '@/i18n';
import type { Locale } from '@/i18n/routes';
import { canvasScale, canvasToPdfImage, drawHighQuality, makeCanvas, releaseImage, type LoadedImage } from '@/lib/image';
import { computeCutMarks, computeGrid, paginate, sheetStats, type GridResult, type Margins } from '@/lib/layout';
import { getPaper, orient, PAPER_SIZES, type Orientation, type PaperId } from '@/lib/paper';
import { defaultPaper, defaultUnit, readLS, takeHandoff, usePref, writeLS } from '@/lib/prefs';
import { fromMm, mmToPx, toMm, unitPrecision, type PhysicalUnit } from '@/lib/units';
import { buildPdf, pdfBlob, preloadPdf, type PdfImage } from '@/lib/pdf';
import { downloadBlob } from '@/lib/image';
import { track } from '@/lib/analytics';
import { Dropzone } from '../ui/Dropzone';
import { PreviewStage } from '../ui/PreviewStage';
import { Alert, Button, Checkbox, Disclosure, InfoTip, NumberField, Panel, Segmented, Select, StatList, Switch, TextField } from '../ui/primitives';
import { DoneBanner, DpiPicker, numMsgs, PhysUnitSelect, Workspace } from './shared';

type Fit = 'contain' | 'cover' | 'stretch';
type OrientChoice = Orientation | 'auto';
interface Design {
  key: string;
  img: LoadedImage;
  qty: number;
}
interface Config {
  labelW: number;
  labelH: number;
  paper: PaperId;
  customW: number;
  customH: number;
  orientation: OrientChoice;
  margins: Margins;
  gapX: number;
  gapY: number;
  bleed: number;
  rotate: boolean;
  center: boolean;
  fit: Fit;
  cutMarks: boolean;
}
interface Preset {
  name: string;
  config: Config;
}

const MAX_LABELS = 2000;
const QUICK: { w: number; h: number }[] = [
  { w: 40, h: 70 },
  { w: 60, h: 89 },
  { w: 60, h: 120 },
  { w: 50, h: 50 },
  { w: 63.5, h: 38.1 },
  { w: 101.6, h: 152.4 },
];

export default function LabelSheetTool({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const L = t.labels;
  const m = numMsgs(t);
  useEffect(() => preloadPdf(), []);
  const [unit, setUnit] = usePref<PhysicalUnit>('pr.unit', defaultUnit(locale));
  const [designs, setDesigns] = useState<Design[]>([]);
  const designsRef = useRef<Design[]>([]);
  designsRef.current = designs;

  const [cfg, setCfg] = useState<Config>(() => ({ ...DEFAULTS, paper: defaultPaper(locale) }));
  const [paperPref, setPaperPref] = usePref<PaperId>('pr.paper', defaultPaper(locale));
  useEffect(() => setCfg((c) => ({ ...c, paper: paperPref })), [paperPref]);
  const set = <K extends keyof Config>(k: K, v: Config[K]) => {
    setCfg((c) => ({ ...c, [k]: v }));
    setDone(null);
  };
  const [sameMargins, setSameMargins] = useState(true);
  const [renderDpi, setRenderDpi] = useState(300);
  const [safeInset, setSafeInset] = useState(2);
  const [view, setView] = useState({ cut: true, margins: true, bleed: true, safe: false });
  const [pageIdx, setPageIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [presetName, setPresetName] = useState('');

  // Saved presets come from localStorage, which the user (or an old version) may have altered: validate them.
  useEffect(() => setPresets(sanitizePresets(readLS<unknown>('pr.labels.presets', []))), []);

  const autoFill = useRef(false);
  const addImages = useCallback((imgs: LoadedImage[], size?: { wMm?: number; hMm?: number }) => {
    const first = designsRef.current.length === 0;
    // A single first design fills one whole sheet (set once the layout is known); otherwise 1 copy each.
    if (first && imgs.length === 1) autoFill.current = true;
    setDesigns((ds) => [...ds, ...imgs.map((img) => ({ key: img.id, img, qty: 1 }))]);
    if (first && imgs[0]) {
      const img = imgs[0];
      // Start from the design's own proportions: suggested size if known, else 60 mm wide.
      const w = size?.wMm ?? 60;
      const h = size?.hMm ?? Math.round(((w * img.height) / img.width) * 10) / 10;
      setCfg((c) => ({ ...c, labelW: Math.round(w * 100) / 100, labelH: Math.round(h * 100) / 100 }));
    }
    setDone(null);
  }, []);

  useEffect(() => {
    const h = takeHandoff();
    if (h) addImages([h.img], h);
    return () => designsRef.current.forEach((d) => releaseImage(d.img));
  }, [addImages]);

  /* ------------------------------ layout ------------------------------ */
  const paper = cfg.paper === 'custom' ? { w: cfg.customW, h: cfg.customH } : getPaper(cfg.paper)!;
  const layout = useMemo(() => {
    const make = (o: Orientation) => {
      const s = orient(paper.w, paper.h, o);
      const g = computeGrid({ sheetW: s.w, sheetH: s.h, margins: cfg.margins, labelW: cfg.labelW, labelH: cfg.labelH, gapX: cfg.gapX, gapY: cfg.gapY, bleed: cfg.bleed, allowRotation: cfg.rotate, center: cfg.center });
      return { o, s, g };
    };
    if (cfg.orientation !== 'auto') return make(cfg.orientation);
    const p = make('portrait');
    const l = make('landscape');
    return l.g.perSheet > p.g.perSheet ? l : p;
  }, [paper.w, paper.h, cfg]);
  const { s: sheet, g: grid } = layout;
  const total = designs.reduce((a, d) => a + d.qty, 0);
  const stats = sheetStats(grid, total, sheet.w, sheet.h);
  const pages = useMemo(() => paginate(designs.map((d, i) => ({ item: i, qty: d.qty })), grid.perSheet), [designs, grid.perSheet]);
  const marks = useMemo(() => (cfg.cutMarks ? computeCutMarks(grid, sheet.w, sheet.h) : { marks: [], truncated: false }), [cfg.cutMarks, grid, sheet.w, sheet.h]);
  const tooMany = total > MAX_LABELS;
  useEffect(() => {
    if (!autoFill.current || !grid.ok || designs.length !== 1) return;
    autoFill.current = false;
    setDesigns((ds) => ds.map((d, i) => (i === 0 ? { ...d, qty: grid.perSheet } : d)));
  }, [grid.ok, grid.perSheet, designs.length]);
  const freeSlots = grid.ok && total > 0 ? stats.sheets * grid.perSheet - total : 0;
  const fillSheet = () => {
    setDesigns((ds) => ds.map((d, i) => (i === ds.length - 1 ? { ...d, qty: d.qty + freeSlots } : d)));
    setDone(null);
  };
  useEffect(() => setPageIdx((p) => Math.min(p, Math.max(0, pages.length - 1))), [pages.length]);

  // Effective resolution of each design at the label size (what the print will actually get).
  const designDpi = (img: LoadedImage) => designGeometry(img.width, img.height, cfg).srcDpi;

  /* ------------------------------ export ------------------------------ */
  const generate = async () => {
    if (!grid.ok || !designs.length || tooMany) return;
    setBusy(true);
    setError(null);
    setDone(null);
    track('process_started', { tool: 'labels', pages: pages.length });
    try {
      const images: PdfImage[] = [];
      for (const d of designs) images.push(await renderDesign(d.img, cfg, grid, renderDpi));
      const pdfPages = pages.map((items) => ({
        widthMm: sheet.w,
        heightMm: sheet.h,
        placements: items.map((di, si) => ({ image: di, rect: grid.slots[si].bleed })),
        cutMarks: marks.marks,
      }));
      const bytes = await buildPdf({ images, pages: pdfPages, title: 'PrintReady labels' });
      const name = `${locale === 'es' ? 'etiquetas' : 'labels'}-${Math.round(cfg.labelW * 10) / 10}x${Math.round(cfg.labelH * 10) / 10}mm-${cfg.paper}.pdf`;
      downloadBlob(pdfBlob(bytes), name);
      setDone(name);
      track('download_completed', { tool: 'labels', format: 'pdf', pages: pdfPages.length });
    } catch (e) {
      console.error(e);
      setError(t.errors.generic);
      track('process_error', { tool: 'labels', code: 'generic' });
    } finally {
      setBusy(false);
    }
  };

  /* ------------------------------ presets ------------------------------ */
  const savePreset = () => {
    const name = presetName.trim() || `${fmtNumber(locale, fromMm(cfg.labelW, unit), 2)} × ${fmtNumber(locale, fromMm(cfg.labelH, unit), 2)} ${unit}`;
    const next = [...presets.filter((p) => p.name !== name), { name, config: cfg }].slice(-20);
    setPresets(next);
    writeLS('pr.labels.presets', next);
    setPresetName('');
  };
  const deletePreset = (name: string) => {
    const next = presets.filter((p) => p.name !== name);
    setPresets(next);
    writeLS('pr.labels.presets', next);
  };

  const prec = unitPrecision(unit);
  const uv = (mm: number) => Number(fromMm(mm, unit).toFixed(prec));
  const fLen = (mm: number) => `${fmtNumber(locale, fromMm(mm, unit), prec)} ${unit}`;
  const lenField = (label: React.ReactNode, mm: number, onMm: (v: number) => void, opts: { zero?: boolean; max?: number } = {}) => (
    <NumberField label={label} value={uv(mm)} decimals={prec} unit={unit} allowZero={opts.zero} max={fromMm(opts.max ?? 2000, unit)} onChange={(v) => onMm(toMm(v, unit))} messages={m} />
  );

  if (!designs.length) {
    return (
      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <Dropzone locale={locale} multiple tool="labels" sample="label" onImages={(imgs) => addImages(imgs)} />
        <aside className="rounded-lg border border-line bg-white p-5">
          <h2 className="text-sm font-semibold text-ink">{t.toolShell.exampleTitle}</h2>
          <svg viewBox="0 0 210 297" className="mx-auto mt-3 h-48" aria-hidden>
            <rect width="210" height="297" fill="#fff" stroke="#CBD5E1" strokeWidth="2" />
            {Array.from({ length: 9 }, (_, i) => (
              <rect key={i} x={9 + (i % 3) * 63} y={7 + Math.floor(i / 3) * 92} width="60" height="89" rx="3" fill="#EAF5F1" stroke="#176B57" strokeWidth="1.5" />
            ))}
          </svg>
          <p className="mt-3 text-sm text-muted">6 × 8.9 cm · A4 · 3 × 3 = 9 / {locale === 'es' ? 'hoja' : 'sheet'}</p>
          <p className="mt-1 text-xs text-muted">30 → 4 {locale === 'es' ? 'hojas (3 en la última)' : 'sheets (3 on the last)'}</p>
        </aside>
      </div>
    );
  }

  const page = pages[pageIdx] ?? [];
  const gridError = grid.ok ? null : L.errors[grid.error!];

  const controls = (
    <>
      <Panel title={`${L.designs} (${designs.length})`}>
        <ul className="space-y-2">
          {designs.map((d, i) => {
            const dpi = Math.round(designDpi(d.img));
            return (
              <li key={d.key} className="rounded-md border border-line p-2">
                <div className="flex items-center gap-2">
                  <span className="checker flex size-11 shrink-0 items-center justify-center overflow-hidden rounded border border-line">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={d.img.url} alt="" className="max-h-full max-w-full object-contain" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink" title={d.img.name}>{d.img.name}</p>
                    <p className="text-xs text-muted tabular">{d.img.width} × {d.img.height} px · {dpi} DPI</p>
                  </div>
                  <NumberField className="w-20" label={`${L.copies} — ${L.designN(i + 1)}`} hideLabel value={d.qty} integer min={1} max={MAX_LABELS} onChange={(q) => { setDesigns((ds) => ds.map((x) => (x.key === d.key ? { ...x, qty: q } : x))); setDone(null); }} messages={m} />
                  <Button variant="ghost" size="sm" aria-label={`${t.common.remove} ${d.img.name}`} onClick={() => { releaseImage(d.img); setDesigns((ds) => ds.filter((x) => x.key !== d.key)); }}>
                    <X aria-hidden className="size-4" />
                  </Button>
                </div>
                {dpi < 150 && <p className="mt-1.5 text-xs text-warning">{L.lowResDesign(d.img.name, dpi)}</p>}
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted">{L.total}: {total}</p>
          {freeSlots > 0 && (
            <Button variant="secondary" size="sm" onClick={fillSheet}>
              {L.fillSheet(freeSlots)}
            </Button>
          )}
        </div>
        <Dropzone locale={locale} multiple compact tool="labels" paste={false} onImages={(imgs) => addImages(imgs)} />
      </Panel>

      <Panel title={L.labelSize}>
        <PhysUnitSelect locale={locale} value={unit} onChange={setUnit} />
        <div className="grid grid-cols-2 gap-3">
          {lenField(t.common.width, cfg.labelW, (v) => set('labelW', v))}
          {lenField(t.common.height, cfg.labelH, (v) => set('labelH', v))}
        </div>
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted">{L.quick}</p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK.map((q) => (
              <button key={`${q.w}x${q.h}`} type="button" onClick={() => { setCfg((c) => ({ ...c, labelW: q.w, labelH: q.h })); setDone(null); }} className="rounded border border-line px-2 py-1 text-xs tabular text-ink hover:border-brand hover:text-brand">
                {fmtNumber(locale, fromMm(q.w, unit), unit === 'in' ? 2 : 1)} × {fmtNumber(locale, fromMm(q.h, unit), unit === 'in' ? 2 : 1)} {unit}
              </button>
            ))}
          </div>
        </div>
        <Select label={L.fit} value={cfg.fit} onChange={(v) => set('fit', v)} options={(['contain', 'cover', 'stretch'] as Fit[]).map((f) => ({ value: f, label: L.fits[f] }))} />
      </Panel>

      <Panel title={L.paper}>
        <Select label={L.paper} hideLabel value={cfg.paper} onChange={(v) => { setPaperPref(v); set('paper', v); }} options={[...PAPER_SIZES.map((p) => ({ value: p.id, label: `${L.papers[p.id]} — ${fmtNumber(locale, fromMm(p.w, unit), prec)} × ${fmtNumber(locale, fromMm(p.h, unit), prec)} ${unit}` })), { value: 'custom' as PaperId, label: L.papers.custom }]} hint={cfg.paper === 'oficio-mx' ? L.paperNote : undefined} />
        {cfg.paper === 'custom' && (
          <div className="grid grid-cols-2 gap-3">
            {lenField(t.common.width, cfg.customW, (v) => set('customW', v), { max: 5000 })}
            {lenField(t.common.height, cfg.customH, (v) => set('customH', v), { max: 5000 })}
          </div>
        )}
        <Segmented label={L.orientation} value={cfg.orientation} onChange={(v) => set('orientation', v)} columns={3} options={[{ value: 'portrait', label: L.portrait }, { value: 'landscape', label: L.landscape }, { value: 'auto', label: L.auto }]} />
        <div className="space-y-3">
          <Switch label={L.marginAll} checked={sameMargins} onChange={(v) => { setSameMargins(v); if (v) set('margins', { top: cfg.margins.top, right: cfg.margins.top, bottom: cfg.margins.top, left: cfg.margins.top }); }} />
          {sameMargins ? (
            lenField(L.margins, cfg.margins.top, (v) => set('margins', { top: v, right: v, bottom: v, left: v }), { zero: true })
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {(['top', 'right', 'bottom', 'left'] as const).map((k) => (
                <div key={k}>{lenField(L[k], cfg.margins[k], (v) => set('margins', { ...cfg.margins, [k]: v }), { zero: true })}</div>
              ))}
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {lenField(L.gapX, cfg.gapX, (v) => set('gapX', v), { zero: true })}
          {lenField(L.gapY, cfg.gapY, (v) => set('gapY', v), { zero: true })}
        </div>
      </Panel>

      <Disclosure title={t.common.advanced}>
        {lenField(<>{L.bleed}<InfoTip term={L.bleed} text={t.glossary.bleed} aria={t.common.infoAbout(L.bleed)} /></>, cfg.bleed, (v) => set('bleed', v), { zero: true, max: 20 })}
        <Switch label={L.cutMarks} description={L.cutMarksNote} checked={cfg.cutMarks} onChange={(v) => set('cutMarks', v)} />
        <Switch label={L.rotate} checked={cfg.rotate} onChange={(v) => set('rotate', v)} />
        <Switch label={L.center} checked={cfg.center} onChange={(v) => set('center', v)} />
        <DpiPicker locale={locale} label={L.renderDpi} value={renderDpi} onChange={setRenderDpi} hideInfo />
        {lenField(<>{L.showSafe}<InfoTip term={L.showSafe} text={t.glossary.safe} aria={t.common.infoAbout(L.showSafe)} /></>, safeInset, setSafeInset, { zero: true, max: 50 })}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setCfg((c) => ({ ...DEFAULTS, paper: c.paper, labelW: c.labelW, labelH: c.labelH }));
            setSameMargins(true);
            setRenderDpi(300);
            setSafeInset(2);
            setDone(null);
          }}
        >
          <RotateCcw aria-hidden className="size-4" />
          {L.resetConfig}
        </Button>
      </Disclosure>

      <Panel title={L.savedConfigs}>
        <p className="-mt-1 text-xs text-muted">{L.savedLocal}</p>
        {presets.length > 0 && (
          <ul className="space-y-1">
            {presets.map((p) => (
              <li key={p.name} className="flex items-center gap-1">
                <button type="button" className="min-w-0 flex-1 truncate rounded px-2 py-1.5 text-left text-sm text-ink hover:bg-brand-light" onClick={() => { setCfg(p.config); setSameMargins(new Set(Object.values(p.config.margins)).size === 1); }} aria-label={L.applyPreset(p.name)}>
                  {p.name}
                </button>
                <Button variant="ghost" size="sm" aria-label={L.deletePreset(p.name)} onClick={() => deletePreset(p.name)}>
                  <Trash2 aria-hidden className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-end gap-2">
          <TextField className="flex-1" label={L.presetName} value={presetName} onChange={setPresetName} />
          <Button variant="secondary" onClick={savePreset} aria-label={L.saveConfig} title={L.saveConfig}>
            <Save aria-hidden className="size-4" />
          </Button>
        </div>
      </Panel>
    </>
  );

  const preview = (
    <PreviewStage
      locale={locale}
      widthMm={sheet.w}
      heightMm={sheet.h}
      unit={unit}
      minHeight={520}
      description={grid.ok ? L.previewAlt(grid.perSheet, stats.sheets, fLen(sheet.w), fLen(sheet.h)) : gridError ?? ''}
      toolbar={pages.length > 1 ? <span className="ml-2">· {L.pageStatus(pageIdx + 1, pages.length)}</span> : null}
      render={() => (
        <SheetSvg grid={grid} sheetW={sheet.w} sheetH={sheet.h} page={page} designs={designs} cfg={cfg} view={view} safeInset={safeInset} marks={marks.marks} labelN={L.labelN} />
      )}
    />
  );

  const aside = (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          <Checkbox label={L.showGrid} checked={view.cut} onChange={(v) => setView((s) => ({ ...s, cut: v }))} />
          <Checkbox label={L.showMargins} checked={view.margins} onChange={(v) => setView((s) => ({ ...s, margins: v }))} />
          {cfg.bleed > 0 && <Checkbox label={L.showBleed} checked={view.bleed} onChange={(v) => setView((s) => ({ ...s, bleed: v }))} />}
          <Checkbox label={L.showSafe} checked={view.safe} onChange={(v) => setView((s) => ({ ...s, safe: v }))} />
        </div>
        {pages.length > 1 && (
          <div className="flex items-center gap-1">
            <Button variant="secondary" size="sm" disabled={pageIdx === 0} onClick={() => setPageIdx((p) => p - 1)} aria-label={t.common.prev}>
              <ChevronLeft aria-hidden className="size-4" />
            </Button>
            <span className="px-2 text-sm tabular" aria-live="polite">{L.pageStatus(pageIdx + 1, pages.length)}</span>
            <Button variant="secondary" size="sm" disabled={pageIdx >= pages.length - 1} onClick={() => setPageIdx((p) => p + 1)} aria-label={t.common.next}>
              <ChevronRight aria-hidden className="size-4" />
            </Button>
          </div>
        )}
      </div>
      {gridError ? (
        <Alert tone="error">{gridError}</Alert>
      ) : (
        <>
          <StatList
            cols={4}
            items={[
              { label: L.perSheet, value: `${grid.perSheet}` },
              { label: L.sheets, value: `${stats.sheets}` },
              { label: L.total, value: `${stats.total}` },
              { label: L.lastSheet, value: `${stats.lastSheetCount}` },
              { label: L.grid, value: `${grid.cols} × ${grid.rows}` },
              { label: L.used, value: `${fmtNumber(locale, stats.usedArea / 100, 1)} cm²` },
              { label: L.free, value: `${fmtNumber(locale, (stats.sheetArea - stats.usedArea) / 100, 1)} cm²` },
              { label: L.utilization, value: `${fmtNumber(locale, stats.utilization * 100, 1)} %` },
            ]}
          />
          {grid.rotated && <Alert tone="info">{L.rotatedNote}</Alert>}
          {marks.truncated && cfg.cutMarks && <Alert tone="warning">{L.cutMarksTruncated}</Alert>}
          {tooMany && <Alert tone="error">{L.tooMany(MAX_LABELS)}</Alert>}
        </>
      )}
      <Button size="lg" className="w-full" onClick={generate} disabled={busy || !grid.ok || tooMany || total === 0}>
        {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Download aria-hidden className="size-4" />}
        {busy ? t.common.generating : `${L.gen} · ${t.pdf.pagesCount(stats.sheets)}`}
      </Button>
      {error && <Alert tone="error">{error}</Alert>}
      {done && <DoneBanner locale={locale} message={t.common.downloadReady(done)} />}
    </Panel>
  );

  return <Workspace controls={controls} preview={preview} aside={aside} />;
}

/* --------------------------- Sheet preview (SVG, mm units) --------------------------- */
function SheetSvg({ grid, sheetW, sheetH, page, designs, cfg, view, safeInset, marks, labelN }: {
  grid: GridResult; sheetW: number; sheetH: number; page: number[]; designs: Design[]; cfg: Config;
  view: { cut: boolean; margins: boolean; bleed: boolean; safe: boolean }; safeInset: number;
  marks: { x1: number; y1: number; x2: number; y2: number }[]; labelN: (n: number) => string;
}) {
  const par = cfg.fit === 'contain' ? 'xMidYMid meet' : cfg.fit === 'cover' ? 'xMidYMid slice' : 'none';
  const hair = Math.max(sheetW, sheetH) / 900;
  return (
    <svg viewBox={`0 0 ${sheetW} ${sheetH}`} className="absolute inset-0 size-full" aria-hidden>
      {view.margins && grid.usable.w > 0 && grid.usable.h > 0 && (
        <rect x={grid.usable.x} y={grid.usable.y} width={grid.usable.w} height={grid.usable.h} fill="none" stroke="#176B57" strokeWidth={hair} strokeDasharray={`${hair * 4} ${hair * 3}`} opacity={0.6} />
      )}
      {grid.ok &&
        grid.slots.map((s, i) => {
          const di = page[i];
          const d = di !== undefined ? designs[di] : undefined;
          const b = s.bleed;
          const c = s.cut;
          // The design box: whole bleed box for cover/stretch, cut box for contain.
          const box = cfg.fit === 'contain' ? c : b;
          const clipId = `clip-${i}`;
          return (
            <g key={i}>
              <title>{labelN(i + 1)}</title>
              {!d && <rect x={c.x} y={c.y} width={c.w} height={c.h} fill="#F7F9FA" />}
              {d && (
                <>
                  <clipPath id={clipId}>
                    <rect x={b.x} y={b.y} width={b.w} height={b.h} />
                  </clipPath>
                  <g clipPath={`url(#${clipId})`}>
                    {grid.rotated ? (
                      <g transform={`translate(${box.x + box.w} ${box.y}) rotate(90)`}>
                        <image href={d.img.url} x={0} y={0} width={box.h} height={box.w} preserveAspectRatio={par} />
                      </g>
                    ) : (
                      <image href={d.img.url} x={box.x} y={box.y} width={box.w} height={box.h} preserveAspectRatio={par} />
                    )}
                  </g>
                </>
              )}
              {view.bleed && cfg.bleed > 0 && <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="none" stroke="#2563EB" strokeWidth={hair} opacity={0.7} />}
              {view.cut && <rect x={c.x} y={c.y} width={c.w} height={c.h} fill="none" stroke="#E11D48" strokeWidth={hair} strokeDasharray={`${hair * 3} ${hair * 2}`} />}
              {view.safe && safeInset > 0 && c.w > 2 * safeInset && c.h > 2 * safeInset && (
                <rect x={c.x + safeInset} y={c.y + safeInset} width={c.w - 2 * safeInset} height={c.h - 2 * safeInset} fill="none" stroke="#9A5A0F" strokeWidth={hair} strokeDasharray={`${hair} ${hair * 2}`} />
              )}
            </g>
          );
        })}
      {marks.map((mk, i) => (
        <line key={i} x1={mk.x1} y1={mk.y1} x2={mk.x2} y2={mk.y2} stroke="#000" strokeWidth={0.0882} />
      ))}
    </svg>
  );
}

/* ------------------------- Rasterise one design for the PDF ------------------------- */
/** Where the image lands inside its (unrotated) bleed box, in mm, and the resulting source DPI. */
export function designGeometry(imgW: number, imgH: number, cfg: Pick<Config, 'labelW' | 'labelH' | 'bleed' | 'fit'>) {
  const b = cfg.bleed;
  const boxW = cfg.labelW + 2 * b;
  const boxH = cfg.labelH + 2 * b;
  let dst: { x: number; y: number; w: number; h: number };
  let src = { x: 0, y: 0, w: imgW, h: imgH };
  if (cfg.fit === 'stretch') dst = { x: 0, y: 0, w: boxW, h: boxH };
  else if (cfg.fit === 'cover') {
    const s = Math.max(boxW / imgW, boxH / imgH);
    const cw = boxW / s, ch = boxH / s;
    src = { x: (imgW - cw) / 2, y: (imgH - ch) / 2, w: cw, h: ch };
    dst = { x: 0, y: 0, w: boxW, h: boxH };
  } else {
    const s = Math.min(cfg.labelW / imgW, cfg.labelH / imgH);
    const w = imgW * s, h = imgH * s;
    dst = { x: b + (cfg.labelW - w) / 2, y: b + (cfg.labelH - h) / 2, w, h };
  }
  const srcDpi = Math.min(src.w / (dst.w / 25.4), src.h / (dst.h / 25.4));
  return { boxW, boxH, src, dst, srcDpi };
}

async function renderDesign(img: LoadedImage, cfg: Config, grid: GridResult, targetDpi: number): Promise<PdfImage> {
  const { boxW, boxH, src, dst, srcDpi } = designGeometry(img.width, img.height, cfg);
  // Never upsample beyond the source: render at min(target, source pixels per inch).
  const dpi = Math.max(1, Math.min(targetDpi, srcDpi));
  // Never exceed the device's canvas limit (iOS: 16.7 MP), otherwise the canvas silently comes out blank.
  const fit = canvasScale(mmToPx(boxW, dpi), mmToPx(boxH, dpi));
  const W = Math.max(1, Math.floor(mmToPx(boxW, dpi) * fit));
  const H = Math.max(1, Math.floor(mmToPx(boxH, dpi) * fit));
  const k = W / boxW; // px per mm (≈ dpi/25.4, adjusted for rounding)
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  drawHighQuality(ctx, img.bitmap, src.x, src.y, src.w, src.h, dst.x * k, dst.y * (H / boxH), dst.w * k, dst.h * (H / boxH));
  const padded = cfg.fit === 'contain' && (Math.abs(dst.w - boxW) > 0.01 || Math.abs(dst.h - boxH) > 0.01);
  const transparent = img.hasTransparency || padded;
  let out = c;
  if (grid.rotated) {
    // Rotate 90° clockwise to match the placed orientation.
    out = makeCanvas(H, W);
    const r = out.getContext('2d') as CanvasRenderingContext2D;
    r.translate(H, 0);
    r.rotate(Math.PI / 2);
    r.drawImage(c, 0, 0);
  }
  const res = await canvasToPdfImage(out, transparent);
  c.width = c.height = 0;
  out.width = out.height = 0;
  return res;
}

const DEFAULTS: Omit<Config, 'paper'> = {
  labelW: 60, labelH: 89, customW: 210, customH: 297, orientation: 'portrait',
  margins: { top: 5, right: 5, bottom: 5, left: 5 }, gapX: 3, gapY: 3, bleed: 0, rotate: false, center: true, fit: 'contain', cutMarks: false,
};

function sanitizePresets(raw: unknown): Preset[] {
  if (!Array.isArray(raw)) return [];
  const num = (v: unknown, d: number, min = 0) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v < 10000 ? v : d);
  const out: Preset[] = [];
  for (const p of raw.slice(0, 20)) {
    if (!p || typeof p !== 'object') continue;
    const { name, config } = p as { name?: unknown; config?: Partial<Config> };
    if (typeof name !== 'string' || !name.trim() || !config || typeof config !== 'object') continue;
    const m = (config.margins ?? {}) as Partial<Margins>;
    const paperOk = config.paper === 'custom' || PAPER_SIZES.some((x) => x.id === config.paper);
    out.push({
      name: name.slice(0, 60),
      config: {
        labelW: num(config.labelW, DEFAULTS.labelW, 0.1), labelH: num(config.labelH, DEFAULTS.labelH, 0.1),
        paper: paperOk ? (config.paper as PaperId) : 'a4',
        customW: num(config.customW, DEFAULTS.customW, 1), customH: num(config.customH, DEFAULTS.customH, 1),
        orientation: (['portrait', 'landscape', 'auto'] as const).includes(config.orientation as OrientChoice) ? (config.orientation as OrientChoice) : 'portrait',
        margins: { top: num(m.top, 5), right: num(m.right, 5), bottom: num(m.bottom, 5), left: num(m.left, 5) },
        gapX: num(config.gapX, 3), gapY: num(config.gapY, 3), bleed: num(config.bleed, 0),
        rotate: config.rotate === true, center: config.center !== false,
        fit: (['contain', 'cover', 'stretch'] as const).includes(config.fit as Fit) ? (config.fit as Fit) : 'contain',
        cutMarks: config.cutMarks === true,
      },
    });
  }
  return out;
}
