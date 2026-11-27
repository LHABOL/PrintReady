/**
 * PDF generation with exact physical page sizes (1 in = 72 pt).
 * pdf-lib is loaded on demand so it does not weigh on first page load.
 * Page boxes are set explicitly: MediaBox = TrimBox = the requested size,
 * so no margins are added by the generator.
 */
import { mmToPt } from './units';
import type { CutMark, Rect } from './layout';

export interface PdfImage {
  bytes: Uint8Array;
  kind: 'png' | 'jpeg';
}

export interface PdfPlacement {
  /** Index into the images array. */
  image: number;
  /** Rectangle in mm, origin top-left of page. */
  rect: Rect;
}

export interface PdfPage {
  widthMm: number;
  heightMm: number;
  placements: PdfPlacement[];
  cutMarks?: CutMark[];
  /** Background colour, hex. Omit for none (white paper). */
  background?: string;
  /** Optional clip rectangle for each placement (mm) — used for cover-cropped images. */
}

export interface BuildPdfInput {
  images: PdfImage[];
  pages: PdfPage[];
  title?: string;
}

function hexToRgb01(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return [1, 1, 1];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export async function buildPdf({ images, pages, title }: BuildPdfInput): Promise<Uint8Array> {
  const { PDFDocument, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  doc.setProducer('PrintReady');
  doc.setCreator('PrintReady (browser)');
  if (title) doc.setTitle(title);

  // Embed each distinct image once; repeated labels reference the same XObject.
  const embedded = await Promise.all(
    images.map((img) => (img.kind === 'png' ? doc.embedPng(img.bytes) : doc.embedJpg(img.bytes))),
  );

  for (const p of pages) {
    const W = mmToPt(p.widthMm);
    const H = mmToPt(p.heightMm);
    const page = doc.addPage([W, H]);
    page.setMediaBox(0, 0, W, H);
    page.setTrimBox(0, 0, W, H);
    page.setCropBox(0, 0, W, H);
    if (p.background) {
      const [r, g, b] = hexToRgb01(p.background);
      page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(r, g, b) });
    }
    for (const pl of p.placements) {
      const img = embedded[pl.image];
      page.drawImage(img, {
        x: mmToPt(pl.rect.x),
        y: H - mmToPt(pl.rect.y + pl.rect.h),
        width: mmToPt(pl.rect.w),
        height: mmToPt(pl.rect.h),
      });
    }
    for (const m of p.cutMarks ?? []) {
      page.drawLine({
        start: { x: mmToPt(m.x1), y: H - mmToPt(m.y1) },
        end: { x: mmToPt(m.x2), y: H - mmToPt(m.y2) },
        thickness: 0.25,
        color: rgb(0, 0, 0),
      });
    }
  }
  return doc.save();
}

export function pdfBlob(bytes: Uint8Array): Blob {
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}

/**
 * Warm the pdf-lib chunk in the background once a PDF-capable tool is open:
 * the first export is faster and the chunk gets cached for offline use.
 */
export function preloadPdf() {
  if (typeof window === 'undefined') return;
  const run = () => void import('pdf-lib').catch(() => {});
  const ric = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
  if (ric) ric(run);
  else setTimeout(run, 1500);
}
