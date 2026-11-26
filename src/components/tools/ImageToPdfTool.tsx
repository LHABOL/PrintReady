'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, Loader2, X } from 'lucide-react';
import { fmtNumber, getDict, intlLocale } from '@/i18n';
import type { Locale } from '@/i18n/routes';
import { canvasToPdfImage, downloadBlob, formatBytes, makeCanvas, releaseImage, type LoadedImage } from '@/lib/image';
import { getPaper, PAPER_SIZES, type PaperId } from '@/lib/paper';
import { defaultPaper, defaultUnit, takeHandoff, usePref } from '@/lib/prefs';
import { composePdf, type PdfFit, type VAlign } from '@/lib/pdfLayout';
import { buildPdf, pdfBlob, type PdfImage } from '@/lib/pdf';
import { fromMm, toMm, unitPrecision, type PhysicalUnit } from '@/lib/units';
import { track } from '@/lib/analytics';
import { Dropzone } from '../ui/Dropzone';
import { PreviewStage } from '../ui/PreviewStage';
import { Alert, Button, ColorField, Disclosure, NumberField, Panel, Segmented, Select, StatList, Switch } from '../ui/primitives';
import { DoneBanner, numMsgs, PhysUnitSelect, Workspace } from './shared';

type Orient = 'portrait' | 'landscape' | 'auto';

export default function ImageToPdfTool({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const P = t.pdf;
  const m = numMsgs(t);
  const params = useSearchParams();
  const [unit, setUnit] = usePref<PhysicalUnit>('pr.unit', defaultUnit(locale));
  const [paperPref, setPaperPref] = usePref<PaperId>('pr.paper', defaultPaper(locale));
  const [images, setImages] = useState<LoadedImage[]>([]);
  const imagesRef = useRef<LoadedImage[]>([]);
  imagesRef.current = images;
  const [paper, setPaper] = useState<PaperId>(defaultPaper(locale));
  useEffect(() => setPaper(paperPref), [paperPref]);
  const [customW, setCustomW] = useState(210);
  const [customH, setCustomH] = useState(297);
  const [orientation, setOrientation] = useState<Orient>('auto');
  const [layout, setLayout] = useState<'single' | 'grid'>(params?.get('layout') === 'grid' ? 'grid' : 'single');
  const [cols, setCols] = useState(2);
  const [rows, setRows] = useState(2);
  const [margin, setMargin] = useState(10);
  const [gap, setGap] = useState(5);
  const [fit, setFit] = useState<PdfFit>('contain');
  const [exactW, setExactW] = useState(100);
  const [align, setAlign] = useState<VAlign>('center');
  const [bgOn, setBgOn] = useState(false);
  const [bg, setBg] = useState('#ffffff');
  const [quality, setQuality] = useState<'original' | 'high'>('original');
  const [pageIdx, setPageIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ name: string; size: number } | null>(null);

  useEffect(() => {
    const h = takeHandoff();
    if (h) setImages([h.img]);
    return () => imagesRef.current.forEach(releaseImage);
  }, []);
  useEffect(() => setDone(null), [images, paper, orientation, layout, cols, rows, margin, gap, fit, exactW, align, bgOn, bg, quality]);

  const sheet = paper === 'custom' ? { w: customW, h: customH } : getPaper(paper)!;
  const pages = useMemo(
    () => composePdf({ images, paperW: sheet.w, paperH: sheet.h, orientation, layout, cols, rows, margin, gap, fit, exactW, align }),
    [images, sheet.w, sheet.h, orientation, layout, cols, rows, margin, gap, fit, exactW, align],
  );
  useEffect(() => setPageIdx((p) => Math.min(p, Math.max(0, pages.length - 1))), [pages.length]);
  const overflow = pages.some((p) => p.items.some((it) => it.overflow)) || pages.some((p) => p.items.length === 0 && images.length > 0);
  const estimate = images.reduce((a, im) => a + (quality === 'original' && im.format !== 'webp' && fit !== 'cover' ? im.size : im.width * im.height * 0.35), 0);

  const generate = async () => {
    setBusy(true);
    setError(null);
    track('process_started', { tool: 'pdf', pages: pages.length });
    try {
      const embedded: PdfImage[] = [];
      const pdfPages = [];
      for (const pg of pages) {
        const placements = [];
        for (const it of pg.items) {
          const img = images[it.index];
          const isFull = it.crop.x === 0 && it.crop.y === 0 && it.crop.w === img.width && it.crop.h === img.height;
          let pimg: PdfImage;
          if (quality === 'original' && isFull && (img.format === 'jpeg' || img.format === 'png')) {
            // Embed the original bytes: no recompression, no resampling.
            pimg = { bytes: img.bytes, kind: img.format === 'jpeg' ? 'jpeg' : 'png' };
          } else {
            const sw = Math.max(1, Math.round(it.crop.w)), sh = Math.max(1, Math.round(it.crop.h));
            const c = makeCanvas(sw, sh);
            (c.getContext('2d') as CanvasRenderingContext2D).drawImage(img.bitmap, Math.round(it.crop.x), Math.round(it.crop.y), sw, sh, 0, 0, sw, sh);
            pimg = await canvasToPdfImage(c, img.hasTransparency);
            c.width = c.height = 0;
          }
          embedded.push(pimg);
          placements.push({ image: embedded.length - 1, rect: it.rect });
        }
        pdfPages.push({ widthMm: pg.w, heightMm: pg.h, placements, background: bgOn ? bg : undefined });
      }
      const bytes = await buildPdf({ images: embedded, pages: pdfPages, title: 'PrintReady' });
      const name = `${locale === 'es' ? 'imagenes' : 'images'}-${paper}.pdf`;
      downloadBlob(pdfBlob(bytes), name);
      setDone({ name, size: bytes.length });
      track('download_completed', { tool: 'pdf', format: 'pdf', pages: pdfPages.length });
    } catch (e) {
      console.error(e);
      setError(t.errors.generic);
    } finally {
      setBusy(false);
    }
  };

  const prec = unitPrecision(unit);
  const uv = (mm: number) => Number(fromMm(mm, unit).toFixed(prec));
  const len = (label: string, mm: number, on: (v: number) => void, zero = false) => (
    <NumberField label={label} value={uv(mm)} decimals={prec} unit={unit} allowZero={zero} max={fromMm(5000, unit)} onChange={(v) => on(toMm(v, unit))} messages={m} />
  );

  if (!images.length) {
    return <Dropzone locale={locale} multiple tool="pdf" onImages={setImages} />;
  }

  const page = pages[pageIdx];
  const move = (i: number, d: -1 | 1) => setImages((arr) => {
    const a = [...arr];
    const j = i + d;
    if (j < 0 || j >= a.length) return a;
    [a[i], a[j]] = [a[j], a[i]];
    return a;
  });

  const controls = (
    <>
      <Panel title={`${P.images} (${images.length})`}>
        <ul className="space-y-2">
          {images.map((img, i) => (
            <li key={img.id} className="flex items-center gap-2 rounded-md border border-line p-2">
              <span className="checker flex size-10 shrink-0 items-center justify-center overflow-hidden rounded border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt="" className="max-h-full max-w-full object-contain" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink" title={img.name}>{img.name}</p>
                <p className="text-xs text-muted tabular">{img.width} × {img.height} px · {img.format.toUpperCase()}</p>
              </div>
              <Button variant="ghost" size="sm" aria-label={`${P.moveUp}: ${img.name}`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp aria-hidden className="size-4" /></Button>
              <Button variant="ghost" size="sm" aria-label={`${P.moveDown}: ${img.name}`} disabled={i === images.length - 1} onClick={() => move(i, 1)}><ArrowDown aria-hidden className="size-4" /></Button>
              <Button variant="ghost" size="sm" aria-label={`${t.common.remove} ${img.name}`} onClick={() => { releaseImage(img); setImages((a) => a.filter((x) => x.id !== img.id)); }}><X aria-hidden className="size-4" /></Button>
            </li>
          ))}
        </ul>
        <Dropzone locale={locale} multiple compact tool="pdf" paste={false} onImages={(imgs) => setImages((a) => [...a, ...imgs])} />
      </Panel>
      <Panel title={P.pageSize}>
        <PhysUnitSelect locale={locale} value={unit} onChange={setUnit} />
        <Select label={P.pageSize} hideLabel value={paper} onChange={(v) => { setPaper(v); if (v !== 'custom') setPaperPref(v); }} options={[...PAPER_SIZES.map((p) => ({ value: p.id, label: `${t.labels.papers[p.id]} — ${fmtNumber(locale, fromMm(p.w, unit), prec)} × ${fmtNumber(locale, fromMm(p.h, unit), prec)} ${unit}` })), { value: 'custom' as PaperId, label: t.labels.papers.custom }]} />
        {paper === 'custom' && <div className="grid grid-cols-2 gap-3">{len(t.common.width, customW, setCustomW)}{len(t.common.height, customH, setCustomH)}</div>}
        <Segmented label={t.labels.orientation} value={orientation} onChange={setOrientation} columns={3} options={[{ value: 'portrait', label: t.labels.portrait }, { value: 'landscape', label: t.labels.landscape }, { value: 'auto', label: t.labels.auto }]} />
        {len(P.margin, margin, setMargin, true)}
      </Panel>
      <Panel title={P.layout}>
        <Segmented label={<span className="sr-only">{P.layout}</span>} value={layout} onChange={setLayout} columns={1} options={[{ value: 'single', label: P.onePerPage }, { value: 'grid', label: P.grid }]} />
        {layout === 'grid' && (
          <div className="grid grid-cols-3 gap-3">
            <NumberField label={P.cols} value={cols} integer min={1} max={10} onChange={setCols} messages={m} />
            <NumberField label={P.rows} value={rows} integer min={1} max={10} onChange={setRows} messages={m} />
            {len(P.gap, gap, setGap, true)}
          </div>
        )}
        <Select label={P.fit} value={fit} onChange={setFit} options={(['contain', 'exact', 'cover'] as PdfFit[]).map((f) => ({ value: f, label: P.fits[f] }))} />
        {fit === 'exact' && <>{len(P.imgW, exactW, setExactW)}<p className="-mt-2 text-xs text-muted">{P.exactNote}</p></>}
        {fit !== 'cover' && <Select label={P.align} value={align} onChange={setAlign} options={(['center', 'top', 'bottom'] as VAlign[]).map((a) => ({ value: a, label: P.aligns[a] }))} />}
      </Panel>
      <Disclosure title={t.common.advanced}>
        <Switch label={P.bg} description={bgOn ? undefined : P.bgNone} checked={bgOn} onChange={setBgOn} />
        {bgOn && <ColorField label={t.common.color} value={bg} onChange={setBg} />}
        <Select label={P.quality} value={quality} onChange={setQuality} options={[{ value: 'original', label: P.qualities.original }, { value: 'high', label: P.qualities.high }]} />
      </Disclosure>
    </>
  );

  const par = fit === 'cover' ? 'xMidYMid slice' : 'none';
  const preview = page ? (
    <PreviewStage
      locale={locale}
      widthMm={page.w}
      heightMm={page.h}
      unit={unit}
      minHeight={520}
      description={`${t.common.page} ${pageIdx + 1} ${t.common.of} ${pages.length}: ${page.items.length} ${P.images.toLowerCase()}.`}
      toolbar={<span className="ml-2">· {t.labels.pageStatus(pageIdx + 1, pages.length)}</span>}
      render={() => (
        <svg viewBox={`0 0 ${page.w} ${page.h}`} className="absolute inset-0 size-full" aria-hidden style={{ background: bgOn ? bg : undefined }}>
          <rect x={margin} y={margin} width={Math.max(0, page.w - 2 * margin)} height={Math.max(0, page.h - 2 * margin)} fill="none" stroke="#176B57" strokeWidth={page.w / 900} strokeDasharray="2 1.5" opacity={0.5} />
          {page.items.map((it, k) => {
            const img = images[it.index];
            return (
              <g key={k}>
                <image href={img.url} x={it.rect.x} y={it.rect.y} width={it.rect.w} height={it.rect.h} preserveAspectRatio={par} />
                {it.overflow && <rect x={it.rect.x} y={it.rect.y} width={it.rect.w} height={it.rect.h} fill="none" stroke="#C82333" strokeWidth={page.w / 300} />}
              </g>
            );
          })}
        </svg>
      )}
    />
  ) : null;

  const aside = (
    <Panel>
      {pages.length > 1 && (
        <div className="flex items-center justify-end gap-1">
          <Button variant="secondary" size="sm" disabled={pageIdx === 0} onClick={() => setPageIdx((p) => p - 1)} aria-label={t.common.prev}><ChevronLeft aria-hidden className="size-4" /></Button>
          <span className="px-2 text-sm tabular" aria-live="polite">{t.labels.pageStatus(pageIdx + 1, pages.length)}</span>
          <Button variant="secondary" size="sm" disabled={pageIdx >= pages.length - 1} onClick={() => setPageIdx((p) => p + 1)} aria-label={t.common.next}><ChevronRight aria-hidden className="size-4" /></Button>
        </div>
      )}
      <StatList
        cols={3}
        items={[
          { label: t.common.page, value: P.pagesCount(pages.length) },
          { label: P.pageSize, value: page ? `${fmtNumber(locale, fromMm(page.w, unit), prec)} × ${fmtNumber(locale, fromMm(page.h, unit), prec)} ${unit}` : '—' },
          { label: P.estimate, value: `≈ ${formatBytes(estimate, intlLocale(locale))}` },
        ]}
      />
      {overflow && <Alert tone="error">{P.overflow}</Alert>}
      <Button size="lg" className="w-full" onClick={generate} disabled={busy || overflow}>
        {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Download aria-hidden className="size-4" />}
        {busy ? t.common.generating : `${P.gen} · ${P.pagesCount(pages.length)}`}
      </Button>
      {error && <Alert tone="error">{error}</Alert>}
      {done && <DoneBanner locale={locale} message={`${t.common.downloadReady(done.name)} ${t.common.fileSize}: ${formatBytes(done.size, intlLocale(locale))}.`} />}
    </Panel>
  );

  return <Workspace controls={controls} preview={preview} aside={aside} />;
}
