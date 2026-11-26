'use client';
import { useCallback, useEffect, useState } from 'react';
import type { Locale } from '@/i18n/routes';
import type { PhysicalUnit } from './units';
import type { PaperId } from './paper';
import type { LoadedImage } from './image';

/** Small, safe wrapper around localStorage (may throw in private mode). */
export function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
export function writeLS(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable — preference simply isn't remembered */
  }
}

/** A persisted preference. Starts from `initial` on the server and first render, then hydrates. */
export function usePref<T>(key: string, initial: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(initial);
  useEffect(() => {
    setV(readLS(key, initial));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = useCallback(
    (nv: T) => {
      setV(nv);
      writeLS(key, nv);
    },
    [key],
  );
  return [v, set];
}

/** Language and measurement unit are independent; these are only first-visit defaults. */
export function defaultUnit(locale: Locale): PhysicalUnit {
  return locale === 'en' ? 'in' : 'cm';
}
export function defaultPaper(locale: Locale): PaperId {
  return locale === 'en' ? 'letter' : 'a4';
}

/* ----------------------- In-memory hand-off between tools ----------------------- */
// Lets a user send a result from one tool to another without downloading and
// re-uploading. Lives only in memory for the current tab.
export interface Handoff {
  img: LoadedImage;
  /** Suggested physical size of the image, when the sending tool knows it. */
  wMm?: number;
  hMm?: number;
  from: string;
}
let handoff: Handoff | null = null;
export function setHandoff(h: Handoff) {
  handoff = h;
}
export function takeHandoff(): Handoff | null {
  const h = handoff;
  handoff = null;
  return h;
}
