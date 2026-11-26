/// <reference lib="webworker" />
// Border detection off the main thread. Pixels are transferred once per image
// ("load"), then each "detect" message only carries options.
import { computeTrim, type TrimOptions } from './trim';

let pixels: { data: Uint8ClampedArray; width: number; height: number } | null = null;

self.onmessage = (e: MessageEvent) => {
  const msg = e.data as { type: 'load'; buffer: ArrayBuffer; width: number; height: number } | { type: 'detect'; id: number; opts: TrimOptions };
  if (msg.type === 'load') {
    pixels = { data: new Uint8ClampedArray(msg.buffer), width: msg.width, height: msg.height };
    return;
  }
  if (!pixels) return;
  const result = computeTrim(pixels, msg.opts);
  (self as unknown as Worker).postMessage({ id: msg.id, result });
};
