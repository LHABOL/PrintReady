/**
 * Byte-level helpers: format sniffing (never trust the extension) and
 * reading / writing resolution metadata for PNG (pHYs) and JPEG (JFIF APP0).
 * WEBP has no standard resolution field that common software reads, so it is
 * not written.
 */

export type ImageFormat = 'png' | 'jpeg' | 'webp';

export function sniffFormat(bytes: Uint8Array): ImageFormat | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
      bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return 'png';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'webp';
  return null;
}

function ascii(b: Uint8Array, off: number, len: number) {
  let s = '';
  for (let i = 0; i < len; i++) s += String.fromCharCode(b[off + i]);
  return s;
}

/**
 * True when the file is complete (not truncated). Browsers happily decode a
 * truncated image as a partly blank picture, so we check the end markers ourselves.
 */
export function isComplete(b: Uint8Array, format: ImageFormat): boolean {
  if (format === 'png') {
    // IEND chunk type must appear in the final bytes.
    const tail = b.subarray(Math.max(0, b.length - 64));
    for (let i = 0; i + 3 < tail.length; i++) if (tail[i] === 0x49 && tail[i + 1] === 0x45 && tail[i + 2] === 0x4e && tail[i + 3] === 0x44) return true;
    return false;
  }
  if (format === 'jpeg') {
    // EOI (FF D9) within the last 4 KB (some cameras append trailing data).
    for (let i = b.length - 2; i >= Math.max(2, b.length - 4096); i--) if (b[i] === 0xff && b[i + 1] === 0xd9) return true;
    return false;
  }
  // WEBP: RIFF size field covers the whole file.
  if (b.length < 12) return false;
  const size = (b[4] | (b[5] << 8) | (b[6] << 16) | (b[7] << 24)) >>> 0;
  return b.length >= size + 8;
}

const be32 = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const be16 = (b: Uint8Array, o: number) => (b[o] << 8) | b[o + 1];

/* ---------------------------------- CRC32 --------------------------------- */
let CRC_TABLE: Uint32Array | null = null;
function crcTable() {
  if (CRC_TABLE) return CRC_TABLE;
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  CRC_TABLE = t;
  return t;
}
export function crc32(bytes: Uint8Array): number {
  const t = crcTable();
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = t[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/* ---------------------------------- PNG ----------------------------------- */
export interface PngInfo {
  width: number;
  height: number;
  /** Colour type 4 or 6 → alpha channel; tRNS → transparency. */
  hasAlphaChannel: boolean;
  dpi: { x: number; y: number } | null;
}

export function readPngInfo(b: Uint8Array): PngInfo | null {
  if (sniffFormat(b) !== 'png' || b.length < 33) return null;
  let off = 8;
  let width = 0, height = 0, colorType = 0, hasTrns = false;
  let dpi: PngInfo['dpi'] = null;
  while (off + 8 <= b.length) {
    const len = be32(b, off);
    const type = ascii(b, off + 4, 4);
    const data = off + 8;
    if (data + len > b.length) break;
    if (type === 'IHDR') {
      width = be32(b, data);
      height = be32(b, data + 4);
      colorType = b[data + 9];
    } else if (type === 'pHYs' && len >= 9) {
      const ppuX = be32(b, data);
      const ppuY = be32(b, data + 4);
      if (b[data + 8] === 1) dpi = { x: ppuX * 0.0254, y: ppuY * 0.0254 };
    } else if (type === 'tRNS') {
      hasTrns = true;
    } else if (type === 'IDAT' || type === 'IEND') {
      break;
    }
    off = data + len + 4;
  }
  if (!width || !height) return null;
  return { width, height, hasAlphaChannel: colorType === 4 || colorType === 6 || hasTrns, dpi };
}

/** Insert (or replace) a pHYs chunk declaring `dpi` pixels per inch. */
export function setPngDpi(b: Uint8Array, dpi: number): Uint8Array {
  if (sniffFormat(b) !== 'png') return b;
  const ppm = Math.round(dpi / 0.0254);
  const chunk = new Uint8Array(21);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4); // "pHYs"
  dv.setUint32(8, ppm);
  dv.setUint32(12, ppm);
  chunk[16] = 1; // unit: metre
  dv.setUint32(17, crc32(chunk.subarray(4, 17)));

  // Walk chunks: drop any existing pHYs, insert ours right after IHDR.
  const parts: Uint8Array[] = [b.subarray(0, 8)];
  let off = 8;
  let inserted = false;
  while (off + 8 <= b.length) {
    const len = be32(b, off);
    const type = ascii(b, off + 4, 4);
    const end = off + 12 + len;
    if (type !== 'pHYs') parts.push(b.subarray(off, end));
    if (type === 'IHDR' && !inserted) {
      parts.push(chunk);
      inserted = true;
    }
    off = end;
    if (type === 'IEND') break;
  }
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let p = 0;
  for (const part of parts) {
    out.set(part, p);
    p += part.length;
  }
  return out;
}

/* ---------------------------------- JPEG ---------------------------------- */
export interface JpegInfo {
  width: number;
  height: number;
  dpi: { x: number; y: number } | null;
}

export function readJpegInfo(b: Uint8Array): JpegInfo | null {
  if (sniffFormat(b) !== 'jpeg') return null;
  let off = 2;
  let dpi: JpegInfo['dpi'] = null;
  while (off + 4 <= b.length) {
    if (b[off] !== 0xff) return null;
    const marker = b[off + 1];
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      off += 2;
      continue;
    }
    const len = be16(b, off + 2);
    if (marker === 0xe0 && ascii(b, off + 4, 5) === 'JFIF\0') {
      const units = b[off + 11];
      const xd = be16(b, off + 12);
      const yd = be16(b, off + 14);
      if (units === 1 && xd > 0) dpi = { x: xd, y: yd };
      if (units === 2 && xd > 0) dpi = { x: xd * 2.54, y: yd * 2.54 };
    }
    // SOF0..SOF15 except DHT(C4), JPG(C8), DAC(CC)
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: be16(b, off + 5), width: be16(b, off + 7), dpi };
    }
    if (marker === 0xda) break;
    off += 2 + len;
  }
  return null;
}

/** Write JFIF density (dots per inch). Inserts an APP0 segment when missing. */
export function setJpegDpi(b: Uint8Array, dpi: number): Uint8Array {
  if (sniffFormat(b) !== 'jpeg') return b;
  const d = Math.max(1, Math.min(65535, Math.round(dpi)));
  if (b[2] === 0xff && b[3] === 0xe0 && ascii(b, 6, 5) === 'JFIF\0') {
    const out = b.slice();
    out[13] = 1;
    out[14] = d >> 8;
    out[15] = d & 0xff;
    out[16] = d >> 8;
    out[17] = d & 0xff;
    return out;
  }
  const app0 = new Uint8Array([
    0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x02, 0x01,
    d >> 8, d & 0xff, d >> 8, d & 0xff, 0x00, 0x00,
  ]);
  const out = new Uint8Array(b.length + app0.length);
  out.set(b.subarray(0, 2), 0);
  out.set(app0, 2);
  out.set(b.subarray(2), 2 + app0.length);
  return out;
}
