/**
 * Border detection for the border remover.
 *
 * A pixel is "background" when it matches the reference colour within the
 * tolerance (or, in transparent mode, its alpha is ≤ tolerance). Starting from
 * each enabled side we advance row by row (or column by column) only while
 * the *entire* line is background. This means:
 *   - white areas inside the design are never removed (we stop at the first
 *     line that contains content);
 *   - a decorative frame that differs from the background stops the scan, so
 *     it is preserved.
 * The result is the tightest rectangle that excludes uniform outer borders.
 */

export type BorderMode = 'auto' | 'white' | 'transparent' | 'custom';

export interface TrimOptions {
  mode: BorderMode;
  /** 0..255 maximum per-channel distance considered "same colour". */
  tolerance: number;
  /** Custom colour as [r,g,b] (used in custom mode). */
  color?: [number, number, number];
  sides: { top: boolean; right: boolean; bottom: boolean; left: boolean };
}

export interface CropBox {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface TrimResult {
  /** Pixels removed from each side. */
  crop: CropBox;
  /** True when the whole image is background. */
  empty: boolean;
  /** Reference colour used (r,g,b,a). */
  reference: [number, number, number, number];
}

export interface PixelData {
  data: Uint8ClampedArray | Uint8Array;
  width: number;
  height: number;
}

/** Reference colour for auto mode: the most common of the four corners. */
export function detectReference(img: PixelData): [number, number, number, number] {
  const { data, width: w, height: h } = img;
  const at = (x: number, y: number): [number, number, number, number] => {
    const i = (y * w + x) * 4;
    return [data[i], data[i + 1], data[i + 2], data[i + 3]];
  };
  const corners = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)];
  let best = corners[0];
  let bestVotes = -1;
  for (const c of corners) {
    const votes = corners.filter((o) => colorDistance(c, o) <= 8 && Math.abs(c[3] - o[3]) <= 8).length;
    if (votes > bestVotes) {
      best = c;
      bestVotes = votes;
    }
  }
  return best;
}

function colorDistance(a: ArrayLike<number>, b: ArrayLike<number>): number {
  return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
}

export function computeTrim(img: PixelData, opts: TrimOptions): TrimResult {
  const { data, width: w, height: h } = img;
  let ref: [number, number, number, number];
  let transparentMode = false;
  switch (opts.mode) {
    case 'white':
      ref = [255, 255, 255, 255];
      break;
    case 'transparent':
      ref = [0, 0, 0, 0];
      transparentMode = true;
      break;
    case 'custom':
      ref = [...(opts.color ?? [255, 255, 255]), 255] as [number, number, number, number];
      break;
    default:
      ref = detectReference(img);
      transparentMode = ref[3] <= Math.max(opts.tolerance, 8);
  }
  const tol = Math.max(0, Math.min(255, opts.tolerance));

  const isBg = (i: number): boolean => {
    const a = data[i + 3];
    if (transparentMode) return a <= tol;
    // An opaque background never matches a (semi)transparent pixel.
    if (a < 255 - tol) return false;
    return (
      Math.abs(data[i] - ref[0]) <= tol &&
      Math.abs(data[i + 1] - ref[1]) <= tol &&
      Math.abs(data[i + 2] - ref[2]) <= tol
    );
  };

  const rowIsBg = (y: number, x0: number, x1: number) => {
    let i = (y * w + x0) * 4;
    for (let x = x0; x <= x1; x++, i += 4) if (!isBg(i)) return false;
    return true;
  };
  const colIsBg = (x: number, y0: number, y1: number) => {
    for (let y = y0; y <= y1; y++) if (!isBg((y * w + x) * 4)) return false;
    return true;
  };

  let top = 0;
  let bottom = h - 1;
  let left = 0;
  let right = w - 1;

  // Detect empty image first (all background) to avoid collapsing to nothing.
  let anyContent = false;
  for (let y = 0; y < h && !anyContent; y++) if (!rowIsBg(y, 0, w - 1)) anyContent = true;
  if (!anyContent) {
    return { crop: { top: 0, right: 0, bottom: 0, left: 0 }, empty: true, reference: ref };
  }

  if (opts.sides.top) while (top < bottom && rowIsBg(top, 0, w - 1)) top++;
  if (opts.sides.bottom) while (bottom > top && rowIsBg(bottom, 0, w - 1)) bottom--;
  if (opts.sides.left) while (left < right && colIsBg(left, top, bottom)) left++;
  if (opts.sides.right) while (right > left && colIsBg(right, top, bottom)) right--;

  return {
    crop: { top, right: w - 1 - right, bottom: h - 1 - bottom, left },
    empty: false,
    reference: ref,
  };
}

/** Clamp a crop box so the remaining image is at least 1×1 pixel. */
export function clampCrop(c: CropBox, w: number, h: number): CropBox {
  const top = clampInt(c.top, 0, h - 1);
  const bottom = clampInt(c.bottom, 0, h - 1 - top);
  const left = clampInt(c.left, 0, w - 1);
  const right = clampInt(c.right, 0, w - 1 - left);
  return { top, right, bottom, left };
}

function clampInt(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.round(Number.isFinite(v) ? v : 0)));
}
