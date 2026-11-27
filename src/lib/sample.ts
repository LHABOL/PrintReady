'use client';
/**
 * Built-in sample images so visitors can try every tool without their own file.
 * Drawn on a canvas at load time — no network request, no bundled binary.
 */
import { loadImageFile, type LoadedImage } from './image';

export type SampleKind = 'label' | 'bordered' | 'photos';

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, x: c.getContext('2d') as CanvasRenderingContext2D };
}

/** 6 × 8.9 cm label at 300 DPI (709 × 1051 px). */
function drawLabel() {
  const { c, x } = canvas(709, 1051);
  const g = x.createLinearGradient(0, 0, 709, 1051);
  g.addColorStop(0, '#104D40');
  g.addColorStop(1, '#2C8C73');
  x.fillStyle = g;
  x.fillRect(0, 0, 709, 1051);
  x.strokeStyle = '#EAF5F1';
  x.lineWidth = 8;
  x.strokeRect(36, 36, 637, 979);
  x.fillStyle = '#EAF5F1';
  x.beginPath();
  x.arc(354, 360, 150, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#176B57';
  x.beginPath();
  x.moveTo(354, 260);
  x.bezierCurveTo(440, 330, 430, 440, 354, 470);
  x.bezierCurveTo(278, 440, 268, 330, 354, 260);
  x.fill();
  x.fillStyle = '#EAF5F1';
  x.textAlign = 'center';
  x.font = 'bold 92px Georgia, serif';
  x.fillText('HERBAL', 354, 700);
  x.font = '40px system-ui, sans-serif';
  x.fillText('Jabón artesanal · 120 g', 354, 780);
  x.font = '28px system-ui, sans-serif';
  x.fillText('PrintReady · muestra', 354, 960);
  return c;
}

/** Logo with generous white margins, for the border remover. */
function drawBordered() {
  const { c, x } = canvas(1400, 1000);
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, 1400, 1000);
  x.fillStyle = '#176B57';
  x.beginPath();
  if (typeof x.roundRect === 'function') x.roundRect(300, 220, 800, 560, 40);
  else x.rect(300, 220, 800, 560);
  x.fill();
  x.fillStyle = '#ffffff';
  x.fillRect(560, 380, 280, 120); // interior white must be preserved
  x.fillStyle = '#176B57';
  x.textAlign = 'center';
  x.font = 'bold 64px system-ui, sans-serif';
  x.fillText('LOGO', 700, 462);
  return c;
}

function drawPhoto(i: number) {
  const palettes = [['#0EA5E9', '#1E3A8A'], ['#F59E0B', '#B45309'], ['#10B981', '#065F46']];
  const [a, b] = palettes[i % 3];
  const { c, x } = canvas(1800, 1200);
  const g = x.createLinearGradient(0, 0, 0, 1200);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  x.fillStyle = g;
  x.fillRect(0, 0, 1800, 1200);
  x.fillStyle = 'rgba(255,255,255,.85)';
  x.beginPath();
  x.arc(1400, 300, 140, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = 'rgba(0,0,0,.25)';
  x.beginPath();
  x.moveTo(0, 1200);
  x.lineTo(600, 600);
  x.lineTo(1100, 1000);
  x.lineTo(1400, 750);
  x.lineTo(1800, 1100);
  x.lineTo(1800, 1200);
  x.fill();
  x.fillStyle = '#fff';
  x.font = 'bold 90px system-ui, sans-serif';
  x.fillText(`${i + 1}`, 80, 160);
  return c;
}

async function toImage(c: HTMLCanvasElement, name: string): Promise<LoadedImage> {
  const blob: Blob = await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), 'image/png'));
  c.width = c.height = 0;
  return loadImageFile(new File([blob], name, { type: 'image/png' }), name);
}

export async function makeSample(kind: SampleKind, locale: 'es' | 'en'): Promise<LoadedImage[]> {
  const es = locale === 'es';
  if (kind === 'label') return [await toImage(drawLabel(), es ? 'muestra-etiqueta.png' : 'sample-label.png')];
  if (kind === 'bordered') return [await toImage(drawBordered(), es ? 'muestra-logo-con-bordes.png' : 'sample-logo-with-borders.png')];
  return Promise.all([0, 1, 2].map((i) => toImage(drawPhoto(i), es ? `muestra-foto-${i + 1}.png` : `sample-photo-${i + 1}.png`)));
}
