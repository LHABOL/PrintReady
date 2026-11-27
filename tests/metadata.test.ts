import { describe, it, expect } from 'vitest';
import { sniffFormat, readPngInfo, setPngDpi, crc32, setJpegDpi, readJpegInfo, isComplete } from '@/lib/metadata';
import { resizeGeometry, aspectLabel } from '@/lib/resize';

// Minimal valid 1×1 RGBA PNG
const PNG_1x1 = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));

describe('format sniffing', () => {
  it('detects by bytes, not extension', () => {
    expect(sniffFormat(PNG_1x1)).toBe('png');
    expect(sniffFormat(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpeg');
    expect(sniffFormat(new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 '))).toBe('webp');
    expect(sniffFormat(new TextEncoder().encode('<svg xmlns='))).toBeNull();
    expect(sniffFormat(new Uint8Array([]))).toBeNull();
  });
});

describe('PNG pHYs', () => {
  it('crc32 known value', () => {
    expect(crc32(new TextEncoder().encode('IEND'))).toBe(0xae426082);
  });
  it('writes and reads back 300 DPI', () => {
    const out = setPngDpi(PNG_1x1, 300);
    const info = readPngInfo(out)!;
    expect(info.width).toBe(1);
    expect(info.dpi!.x).toBeCloseTo(300, 0);
    // idempotent: re-writing replaces rather than duplicating
    const again = setPngDpi(out, 150);
    expect(again.length).toBe(out.length);
    expect(readPngInfo(again)!.dpi!.x).toBeCloseTo(150, 0);
  });
});

describe('JPEG JFIF density', () => {
  it('inserts APP0 when missing and updates it when present', () => {
    // SOI + SOF0 (8-bit, 20×10) + EOI — enough for header parsing
    const fake = new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x0a, 0x00, 0x14, 0x01, 0x01, 0x11, 0x00, 0xff, 0xd9]);
    const a = setJpegDpi(fake, 300);
    const ia = readJpegInfo(a)!;
    expect(ia.width).toBe(20);
    expect(ia.height).toBe(10);
    expect(ia.dpi!.x).toBe(300);
    const b = setJpegDpi(a, 600);
    expect(b.length).toBe(a.length);
    expect(readJpegInfo(b)!.dpi!.x).toBe(600);
  });
});

describe('resize geometry', () => {
  it('contain keeps ratio inside the box', () => {
    const g = resizeGeometry({ srcW: 2000, srcH: 1000, boxW: 709, boxH: 1051, mode: 'contain' });
    expect(g.outW).toBe(709);
    expect(g.outH).toBe(355);
  });
  it('pad produces exact box with centered image', () => {
    const g = resizeGeometry({ srcW: 1000, srcH: 1000, boxW: 600, boxH: 300, mode: 'pad' });
    expect([g.outW, g.outH]).toEqual([600, 300]);
    expect(g.dst).toEqual({ x: 150, y: 0, w: 300, h: 300 });
  });
  it('cover crops with focus', () => {
    const g = resizeGeometry({ srcW: 1000, srcH: 500, boxW: 500, boxH: 500, mode: 'cover', focusX: 0 });
    expect(g.src).toEqual({ x: 0, y: 0, w: 500, h: 500 });
    const r = resizeGeometry({ srcW: 1000, srcH: 500, boxW: 500, boxH: 500, mode: 'cover', focusX: 1 });
    expect(r.src.x).toBe(500);
  });
  it('stretch scales independently', () => {
    const g = resizeGeometry({ srcW: 100, srcH: 100, boxW: 300, boxH: 100, mode: 'stretch' });
    expect([g.scaleX, g.scaleY]).toEqual([3, 1]);
  });
  it('aspect labels', () => {
    expect(aspectLabel(1920, 1080)).toBe('16:9');
    expect(aspectLabel(3000, 2000)).toBe('3:2');
    expect(aspectLabel(709, 1051)).toMatch(/:/);
  });
});

describe('truncated file detection', () => {
  it('complete PNG passes, truncated PNG fails', () => {
    expect(isComplete(PNG_1x1, 'png')).toBe(true);
    expect(isComplete(PNG_1x1.subarray(0, 50), 'png')).toBe(false);
  });
  it('JPEG needs its end marker', () => {
    expect(isComplete(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0xff, 0xd9]), 'jpeg')).toBe(true);
    expect(isComplete(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 1, 2]), 'jpeg')).toBe(false);
  });
  it('WEBP length must match the RIFF header', () => {
    const w = new Uint8Array(20); w.set(new TextEncoder().encode('RIFF'), 0); w[4] = 12; w.set(new TextEncoder().encode('WEBP'), 8);
    expect(isComplete(w, 'webp')).toBe(true);
    expect(isComplete(w.subarray(0, 15), 'webp')).toBe(false);
  });
});
