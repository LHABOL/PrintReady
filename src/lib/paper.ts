/** Paper sizes in millimetres, portrait orientation (width ≤ height). */
export type PaperId = 'a3' | 'a4' | 'a5' | 'letter' | 'legal' | 'oficio-mx' | 'photo-4x6' | 'photo-5x7' | 'custom';

export interface PaperSize {
  id: PaperId;
  /** Width in mm (portrait). */
  w: number;
  /** Height in mm (portrait). */
  h: number;
}

export const PAPER_SIZES: PaperSize[] = [
  { id: 'a4', w: 210, h: 297 },
  { id: 'letter', w: 215.9, h: 279.4 },
  { id: 'a3', w: 297, h: 420 },
  { id: 'a5', w: 148, h: 210 },
  { id: 'legal', w: 215.9, h: 355.6 },
  // "Oficio" varies by country. Mexico commonly uses 8.5 × 13.4 in (216 × 340 mm).
  // The user can verify and override this via the custom size fields.
  { id: 'oficio-mx', w: 216, h: 340 },
  { id: 'photo-4x6', w: 101.6, h: 152.4 },
  { id: 'photo-5x7', w: 127, h: 177.8 },
];

export function getPaper(id: PaperId): PaperSize | undefined {
  return PAPER_SIZES.find((p) => p.id === id);
}

export type Orientation = 'portrait' | 'landscape';

export function orient(w: number, h: number, o: Orientation): { w: number; h: number } {
  const short = Math.min(w, h);
  const long = Math.max(w, h);
  return o === 'portrait' ? { w: short, h: long } : { w: long, h: short };
}
