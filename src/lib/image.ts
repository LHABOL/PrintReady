'use client';
/**
 * Browser-side image loading, validation, rendering and export.
 * Nothing in this module sends data over the network.
 */
import { readJpegInfo, readPngInfo, setJpegDpi, setPngDpi, sniffFormat, type ImageFormat } from './metadata';

export const MAX_FILE_BYTES = 60 * 1024 * 1024;
export const ACCEPT = 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp';

export function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/** Largest canvas area we allow. iOS Safari caps canvases at 16.7 MP. */
export function maxCanvasPixels(): number {
  return isIOS() ? 16_777_216 : 64_000_000;
}
export const MAX_CANVAS_SIDE = 16_384;
export const MAX_INPUT_PIXELS = 100_000_000;

export type LoadErrorCode = 'empty' | 'too-large' | 'unsupported' | 'too-many-pixels' | 'decode-failed';

export class LoadError extends Error {
  constructor(public code: LoadErrorCode) {
    super(code);
  }
}

export interface LoadedImage {
  id: string;
  name: string;
  format: ImageFormat;
  mime: string;
  size: number;
  width: number;
  height: number;
  /** Resolution declared in the file metadata, if any. */
  sourceDpi: number | null;
  hasTransparency: boolean;
  bitmap: ImageBitmap;
  bytes: Uint8Array;
  url: string;
}

const MIME: Record<ImageFormat, string> = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' };

let seq = 0;

export async function loadImageFile(file: File | Blob, name = (file as File).name ?? 'image'): Promise<LoadedImage> {
  if (file.size === 0) throw new LoadError('empty');
  if (file.size > MAX_FILE_BYTES) throw new LoadError('too-large');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const format = sniffFormat(bytes);
  if (!format) throw new LoadError('unsupported');

  let sourceDpi: number | null = null;
  let headerDims: { width: number; height: number } | null = null;
  if (format === 'png') {
    const info = readPngInfo(bytes);
    if (!info) throw new LoadError('decode-failed');
    headerDims = info;
    if (info.dpi) sourceDpi = Math.round(info.dpi.x * 100) / 100;
  } else if (format === 'jpeg') {
    const info = readJpegInfo(bytes);
    if (info) {
      headerDims = info;
      if (info.dpi) sourceDpi = Math.round(info.dpi.x * 100) / 100;
    }
  }
  if (headerDims && headerDims.width * headerDims.height > MAX_INPUT_PIXELS) throw new LoadError('too-many-pixels');

  const blob = new Blob([bytes as BlobPart], { type: MIME[format] });
  let bitmap: ImageBitmap;
  try {
    // 'none' keeps the stored orientation consistent with the pixel data we measure.
    bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image', premultiplyAlpha: 'none' } as ImageBitmapOptions);
  } catch {
    throw new LoadError('decode-failed');
  }
  if (bitmap.width * bitmap.height > MAX_INPUT_PIXELS) {
    bitmap.close();
    throw new LoadError('too-many-pixels');
  }

  const hasTransparency = format === 'jpeg' ? false : detectTransparency(bitmap);
  return {
    id: `img-${Date.now()}-${seq++}`,
    name,
    format,
    mime: MIME[format],
    size: file.size,
    width: bitmap.width,
    height: bitmap.height,
    sourceDpi,
    hasTransparency,
    bitmap,
    bytes,
    url: URL.createObjectURL(blob),
  };
}

export function releaseImage(img: LoadedImage | null | undefined) {
  if (!img) return;
  try {
    img.bitmap.close();
  } catch {}
  URL.revokeObjectURL(img.url);
}

/** Checks the alpha channel. Large images are sampled on a reduced canvas. */
function detectTransparency(bmp: ImageBitmap): boolean {
  const max = 4_000_000;
  const s = Math.min(1, Math.sqrt(max / (bmp.width * bmp.height)));
  const w = Math.max(1, Math.floor(bmp.width * s));
  const h = Math.max(1, Math.floor(bmp.height * s));
  const ctx = makeCanvas(w, h).getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  ctx.drawImage(bmp, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 255) return true;
  return false;
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function canAllocate(w: number, h: number): boolean {
  return w >= 1 && h >= 1 && w <= MAX_CANVAS_SIDE && h <= MAX_CANVAS_SIDE && w * h <= maxCanvasPixels();
}

export function getPixels(bmp: ImageBitmap | HTMLCanvasElement): ImageData {
  const ctx = makeCanvas(bmp.width, bmp.height).getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  ctx.drawImage(bmp, 0, 0);
  return ctx.getImageData(0, 0, bmp.width, bmp.height);
}

/**
 * Draw `src` (sub-rect sx,sy,sw,sh) into ctx at (dx,dy,dw,dh) with good
 * downscaling: when shrinking by more than 2×, halve progressively first.
 */
export function drawHighQuality(
  ctx: CanvasRenderingContext2D,
  src: CanvasImageSource & { width: number; height: number },
  sx: number, sy: number, sw: number, sh: number,
  dx: number, dy: number, dw: number, dh: number,
) {
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  let source: CanvasImageSource = src;
  let rx = sx, ry = sy, rw = sw, rh = sh;
  while (rw / 2 > dw && rh / 2 > dh && rw > 2 && rh > 2) {
    const nw = Math.ceil(rw / 2);
    const nh = Math.ceil(rh / 2);
    const tmp = makeCanvas(nw, nh);
    const tctx = tmp.getContext('2d') as CanvasRenderingContext2D;
    tctx.imageSmoothingEnabled = true;
    tctx.imageSmoothingQuality = 'high';
    tctx.drawImage(source, rx, ry, rw, rh, 0, 0, nw, nh);
    source = tmp;
    rx = 0; ry = 0; rw = nw; rh = nh;
  }
  ctx.drawImage(source, rx, ry, rw, rh, dx, dy, dw, dh);
}

export type ExportFormat = 'png' | 'jpeg' | 'webp';

export class EncodeError extends Error {
  constructor(public code: 'unsupported-format' | 'encode-failed') {
    super(code);
  }
}

/** Encode a canvas and embed resolution metadata (PNG pHYs / JPEG JFIF). */
export async function encodeCanvas(canvas: HTMLCanvasElement, format: ExportFormat, dpi: number | null, quality = 0.92): Promise<Blob> {
  const mime = MIME[format];
  let source = canvas;
  if (format === 'jpeg') {
    // JPEG has no alpha: flatten onto white so transparent areas do not turn black.
    source = makeCanvas(canvas.width, canvas.height);
    const ctx = source.getContext('2d') as CanvasRenderingContext2D;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(canvas, 0, 0);
  }
  const blob: Blob | null = await new Promise((res) => source.toBlob(res, mime, format === 'png' ? undefined : quality));
  if (!blob) throw new EncodeError('encode-failed');
  if (blob.type !== mime) throw new EncodeError('unsupported-format');
  if (!dpi || format === 'webp') return blob;
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const patched = format === 'png' ? setPngDpi(bytes, dpi) : setJpegDpi(bytes, dpi);
  return new Blob([patched as BlobPart], { type: mime });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function baseName(name: string): string {
  const n = name.replace(/\.[^.]+$/, '');
  return n.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'image';
}

export function extFor(f: ExportFormat | 'pdf') {
  return f === 'jpeg' ? 'jpg' : f;
}

export function formatBytes(n: number, locale: string): string {
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: i === 0 ? 0 : 1 }).format(v)} ${units[i]}`;
}

/** Bytes for embedding a canvas in a PDF: PNG when it has transparency, high-quality JPEG otherwise. */
export async function canvasToPdfImage(canvas: HTMLCanvasElement, transparent: boolean): Promise<{ bytes: Uint8Array; kind: 'png' | 'jpeg' }> {
  const kind = transparent ? 'png' : 'jpeg';
  const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, kind === 'png' ? 'image/png' : 'image/jpeg', 0.95));
  if (!blob) throw new EncodeError('encode-failed');
  return { bytes: new Uint8Array(await blob.arrayBuffer()), kind };
}
