// Guided, paced walkthrough of every tool, recorded as video + numbered screenshots.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = process.argv[2];
const BASE = 'http://localhost:3000';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, acceptDownloads: true, recordVideo: { dir: OUT, size: { width: 1280, height: 800 } } });
const page = await ctx.newPage();
let n = 0;
const shot = async (name) => page.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-${name}.png` });
const wait = (ms = 900) => page.waitForTimeout(ms);
const type = async (loc, v) => { await loc.click(); await loc.fill(''); await loc.pressSequentially(String(v), { delay: 90 }); await loc.blur(); await wait(500); };
const scrollTo = async (loc) => { await loc.scrollIntoViewIfNeeded(); await wait(500); };

async function img(spec) {
  const b64 = await page.evaluate(async (s) => {
    const c = document.createElement('canvas'); c.width = s.w; c.height = s.h; const x = c.getContext('2d');
    if (s.kind === 'label') {
      const g = x.createLinearGradient(0, 0, s.w, s.h); g.addColorStop(0, '#7A4A12'); g.addColorStop(1, '#C98A2B');
      x.fillStyle = g; x.fillRect(0, 0, s.w, s.h);
      x.strokeStyle = '#FFF4DE'; x.lineWidth = 14; x.strokeRect(40, 40, s.w - 80, s.h - 80);
      x.fillStyle = '#FFF4DE'; x.beginPath(); x.arc(s.w / 2, s.h * 0.36, s.w * 0.22, 0, 7); x.fill();
      x.fillStyle = '#7A4A12'; x.font = `bold ${s.w * 0.12}px serif`; x.textAlign = 'center'; x.fillText('🐝', s.w / 2, s.h * 0.4);
      x.fillStyle = '#FFF4DE'; x.font = `bold ${s.w * 0.13}px serif`; x.fillText('MIEL', s.w / 2, s.h * 0.7);
      x.font = `${s.w * 0.06}px sans-serif`; x.fillText('Orgánica · 250 g', s.w / 2, s.h * 0.8);
    } else if (s.kind === 'bordered') {
      x.fillStyle = '#fff'; x.fillRect(0, 0, s.w, s.h);
      x.fillStyle = '#176B57'; x.fillRect(260, 180, s.w - 520, s.h - 360);
      x.fillStyle = '#fff'; x.font = 'bold 90px sans-serif'; x.textAlign = 'center'; x.fillText('LOGO', s.w / 2, s.h / 2 + 30);
    } else {
      x.fillStyle = s.bg; x.fillRect(0, 0, s.w, s.h); x.fillStyle = '#fff'; x.font = 'bold 80px sans-serif'; x.textAlign = 'center'; x.fillText(s.text, s.w / 2, s.h / 2);
    }
    const bl = await new Promise((r) => c.toBlob(r, 'image/png')); const u = new Uint8Array(await bl.arrayBuffer()); let t = ''; for (const v of u) t += String.fromCharCode(v); return btoa(t);
  }, spec);
  return { name: spec.name, mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') };
}

/* 1. Home */
await page.goto(BASE + '/es', { waitUntil: 'networkidle' }); await wait(1500);
await shot('inicio');
const label = await img({ kind: 'label', name: 'etiqueta-miel.png', w: 1200, h: 1780 });
const bordered = await img({ kind: 'bordered', name: 'logo-con-bordes.png', w: 1400, h: 1000 });
const photos = await Promise.all([['#2563EB', 'FOTO 1'], ['#DB2777', 'FOTO 2'], ['#059669', 'FOTO 3']].map(([bg, text], i) => img({ name: `foto-${i + 1}.png`, w: 1500, h: 1000, bg, text })));
const search = page.getByRole('searchbox');
await scrollTo(search);
await type(search, 'imprimir etiquetas'); await wait(1200); await shot('buscador');
await page.locator('ul a[href="/es/crear-hoja-etiquetas"]').first().click();

/* 2. Label sheet (the spec example) */
await page.waitForURL('**/crear-hoja-etiquetas'); await wait(1000); await shot('etiquetas-vacio');
await page.locator('input[type=file]').first().setInputFiles(label); await wait(1500);
await page.getByLabel('Unidad', { exact: true }).selectOption('cm');
await page.getByLabel('Papel', { exact: true }).selectOption('a4');
await type(page.getByLabel('Ancho', { exact: true }), '6');
await type(page.getByLabel('Alto', { exact: true }), '8.9');
await type(page.getByLabel(/Copias — Diseño 1/), '30');
await shot('etiquetas-configuradas');
const stats = page.getByText('Etiquetas por hoja').first();
await scrollTo(stats); await wait(800); await shot('etiquetas-estadisticas');
await page.getByText('Configuración avanzada').first().click(); await wait(400);
await type(page.getByLabel('Márgenes de la hoja', { exact: true }), '1');
await page.getByRole('switch', { name: 'Marcas de corte' }).click(); await wait(400);
await type(page.getByLabel(/^Sangrado/).first(), '0.2');
await page.getByRole('button', { name: /Siguiente/ }).click().catch(() => {});
await wait(600);
await page.locator('[role=img]').first().scrollIntoViewIfNeeded(); await wait(800);
await page.getByRole('button', { name: 'Acercar' }).click(); await page.getByRole('button', { name: 'Acercar' }).click(); await wait(800);
await shot('etiquetas-sangrado-marcas-zoom');
await page.getByRole('button', { name: 'Ajustar a la vista' }).click(); await wait(400);
const dl = page.waitForEvent('download');
await page.getByRole('button', { name: /Descargar PDF/ }).click(); await dl; await wait(1200);
await scrollTo(page.getByText(/generado y descargado/).first()); await shot('etiquetas-descargado');

/* 3. Resize */
await page.goto(BASE + '/es/cambiar-tamano-imagen', { waitUntil: 'networkidle' }); await wait(800);
await page.locator('input[type=file]').first().setInputFiles(label); await wait(1500);
await page.getByLabel('Unidad', { exact: true }).selectOption('cm'); await wait(400);
await type(page.getByLabel('Ancho', { exact: true }), '6'); await wait(800);
await shot('redimensionar-6cm');
await page.getByRole('radio', { name: /Recortar para ajustar/ }).check({ force: true }); await wait(400);
await type(page.getByLabel('Alto', { exact: true }), '6'); await wait(600);
const stage = page.locator('[role=img]').first();
const box = await stage.boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down(); await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 120, { steps: 25 }); await page.mouse.up(); await wait(800);
await shot('redimensionar-recorte-cuadrado');
await page.getByRole('radio', { name: /Ajustar con márgenes/ }).check({ force: true }); await wait(1000);
await shot('redimensionar-margenes');
await page.getByRole('radio', { name: /Estirar imagen/ }).check({ force: true }); await wait(1000);
await scrollTo(page.getByText('estirar cambia las proporciones', { exact: false }).first()); await shot('redimensionar-estirar-aviso');
await page.getByRole('radio', { name: /Conservar proporciones/ }).check({ force: true }); await wait(400);
await page.getByRole('button', { name: /Proporciones/ }).click(); await wait(300);
await type(page.getByLabel('Ancho', { exact: true }), '40'); await wait(800);
await scrollTo(page.getByText('Resultado estimado')); await shot('redimensionar-baja-resolucion');

/* 4. Trim */
await page.goto(BASE + '/es/quitar-bordes-imagen', { waitUntil: 'networkidle' }); await wait(800);
await page.locator('input[type=file]').first().setInputFiles(bordered); await wait(1800);
await shot('bordes-detectados');
await page.getByRole('radio', { name: /Restaurar la proporción/ }).check({ force: true }); await wait(800);
await page.getByRole('button', { name: 'Usar en hoja de etiquetas' }).click();
await page.waitForURL('**/crear-hoja-etiquetas'); await wait(1800);
await shot('bordes-enviado-a-etiquetas');

/* 5. DPI calculator */
await page.goto(BASE + '/es/calcular-resolucion-impresion', { waitUntil: 'networkidle' }); await wait(800);
await type(page.getByLabel('Ancho en píxeles', { exact: true }), '2400');
await type(page.getByLabel('Alto en píxeles', { exact: true }), '3600');
await page.getByLabel('Unidad', { exact: true }).selectOption('cm');
await type(page.getByLabel('Ancho', { exact: true }), '30'); await wait(800);
await shot('calculadora-dpi');
await scrollTo(page.getByText('Escenarios de referencia')); await shot('calculadora-escenarios');

/* 6. Image → PDF */
await page.goto(BASE + '/es/imagen-a-pdf-impresion?layout=grid', { waitUntil: 'networkidle' }); await wait(800);
await page.locator('input[type=file]').first().setInputFiles(photos); await wait(1800);
await shot('pdf-cuadricula');

/* 7. Pricing + English + mobile */
await page.goto(BASE + '/es/precios', { waitUntil: 'networkidle' }); await wait(1200); await shot('precios');
await page.goto(BASE + '/en/sticker-sheet-maker', { waitUntil: 'networkidle' }); await wait(1200); await shot('ingles');
await ctx.close();
const m = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await m.goto(BASE + '/es', { waitUntil: 'networkidle' }); await m.waitForTimeout(800);
await m.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-movil-inicio.png` });
await m.getByRole('button', { name: 'Menú' }).click(); await m.waitForTimeout(500);
await m.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-movil-menu.png` });
await b.close();
console.log('done', n);
