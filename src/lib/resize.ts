/** Pure geometry for the resize tool (no DOM). Pixel units. */

export type FitMode = 'contain' | 'pad' | 'cover' | 'stretch';

export interface ResizeGeometry {
  outW: number;
  outH: number;
  /** Source rectangle (in source pixels). */
  src: { x: number; y: number; w: number; h: number };
  /** Destination rectangle (in output pixels). */
  dst: { x: number; y: number; w: number; h: number };
  /** Scale factor applied to the source (horizontal, vertical). */
  scaleX: number;
  scaleY: number;
}

export interface ResizeInput {
  srcW: number;
  srcH: number;
  /** Target box in pixels (integers ≥ 1). */
  boxW: number;
  boxH: number;
  mode: FitMode;
  /** Crop focus for cover mode, 0..1 on each axis (0.5 = centered). */
  focusX?: number;
  focusY?: number;
}

export function resizeGeometry(i: ResizeInput): ResizeGeometry {
  const { srcW, srcH, boxW, boxH, mode } = i;
  const full = { x: 0, y: 0, w: srcW, h: srcH };
  switch (mode) {
    case 'stretch':
      return { outW: boxW, outH: boxH, src: full, dst: { x: 0, y: 0, w: boxW, h: boxH }, scaleX: boxW / srcW, scaleY: boxH / srcH };
    case 'contain': {
      const s = Math.min(boxW / srcW, boxH / srcH);
      const outW = Math.max(1, Math.round(srcW * s));
      const outH = Math.max(1, Math.round(srcH * s));
      return { outW, outH, src: full, dst: { x: 0, y: 0, w: outW, h: outH }, scaleX: s, scaleY: s };
    }
    case 'pad': {
      const s = Math.min(boxW / srcW, boxH / srcH);
      const w = srcW * s;
      const h = srcH * s;
      return {
        outW: boxW,
        outH: boxH,
        src: full,
        dst: { x: (boxW - w) / 2, y: (boxH - h) / 2, w, h },
        scaleX: s,
        scaleY: s,
      };
    }
    case 'cover': {
      const s = Math.max(boxW / srcW, boxH / srcH);
      const cw = boxW / s;
      const ch = boxH / s;
      const fx = clamp01(i.focusX ?? 0.5);
      const fy = clamp01(i.focusY ?? 0.5);
      return {
        outW: boxW,
        outH: boxH,
        src: { x: (srcW - cw) * fx, y: (srcH - ch) * fy, w: cw, h: ch },
        dst: { x: 0, y: 0, w: boxW, h: boxH },
        scaleX: s,
        scaleY: s,
      };
    }
  }
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0.5));
}

/** Greatest common divisor, used to show aspect ratios like 3:2. */
export function gcd(a: number, b: number): number {
  a = Math.abs(Math.round(a));
  b = Math.abs(Math.round(b));
  while (b) [a, b] = [b, a % b];
  return a || 1;
}

const COMMON_RATIOS: [number, number][] = [
  [1, 1], [4, 3], [3, 2], [16, 9], [5, 4], [7, 5], [3, 1], [2, 1], [16, 10], [21, 9],
];

/** Human aspect ratio label. Uses a common ratio when within 1 %. */
export function aspectLabel(w: number, h: number): string {
  const r = w / h;
  for (const [a, b] of COMMON_RATIOS) {
    if (Math.abs(r - a / b) / (a / b) < 0.01) return `${a}:${b}`;
    if (Math.abs(r - b / a) / (b / a) < 0.01) return `${b}:${a}`;
  }
  const g = gcd(w, h);
  const sw = w / g;
  const sh = h / g;
  if (sw <= 50 && sh <= 50) return `${sw}:${sh}`;
  return `${r.toFixed(3)}:1`;
}
