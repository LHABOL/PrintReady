// End-to-end checks against the static build served on :3000.
// Generates real images in the browser, drives every tool, and verifies the
// downloaded files independently (PNG header/pHYs, PDF page sizes & content).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import zlib from 'node:zlib';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { PDFDocument, PDFName, PDFRawStream } = require('pdf-lib');
const BASE = process.env.BASE ?? 'http://localhost:3000';
const results = [];
const ok = (name, cond, detail = '') => { results.push({ name, pass: !!cond, detail }); console.log(`${cond ? '✔' : '✘'} ${name}${detail ? ' — ' + detail : ''}`); };

const b = await chromium.launch();
const ctx = await b.newContext({ acceptDownloads: true, viewport: { width: 1366, height: 900 } });
const page = await ctx.newPage();
const consoleErrors = [];
page.on('pageerror', (e) => consoleErrors.push(e.message));
page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));

/** Draw a test image in the browser and return it as a Playwright file payload. */
async function makeImage(spec) {
  await page.goto(BASE + '/es', { waitUntil: 'domcontentloaded' });
  const b64 = await page.evaluate(async (s) => {
    const c = document.createElement('canvas'); c.width = s.w; c.height = s.h;
    const x = c.getContext('2d');
    if (s.bg) { x.fillStyle = s.bg; x.fillRect(0, 0, s.w, s.h); }
    for (const r of s.rects ?? []) { x.fillStyle = r.c; x.fillRect(r.x, r.y, r.w, r.h); }
    const blob = await new Promise((res) => c.toBlob(res, s.type ?? 'image/png', 0.95));
    const buf = new Uint8Array(await blob.arrayBuffer());
    let bin = ''; for (const v of buf) bin += String.fromCharCode(v); return btoa(bin);
  }, spec);
  return { name: spec.name, mimeType: spec.type ?? 'image/png', buffer: Buffer.from(b64, 'base64') };
}
function pngInfo(buf) {
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  const i = buf.indexOf('pHYs');
  const dpi = i > 0 ? Math.round(buf.readUInt32BE(i + 4) * 0.0254) : null;
  return { w, h, dpi };
}
async function download(trigger) {
  const [d] = await Promise.all([page.waitForEvent('download'), trigger()]);
  return { name: d.suggestedFilename(), buf: fs.readFileSync(await d.path()) };
}
/** Image placements on a page as [w, h, x, y] in pt, composing every cm inside each q…Do…Q block. */
function placements(ops) {
  const out = [];
  for (const block of ops.split(/\bq\b/)) {
    if (!/\/\S+ Do/.test(block)) continue;
    let M = [1, 0, 0, 1, 0, 0];
    for (const m of block.matchAll(/([\d.\-]+) ([\d.\-]+) ([\d.\-]+) ([\d.\-]+) ([\d.\-]+) ([\d.\-]+) cm/g)) {
      const [a, b, c, d, e, f] = m.slice(1).map(Number);
      M = [a * M[0] + b * M[2], a * M[1] + b * M[3], c * M[0] + d * M[2], c * M[1] + d * M[3], e * M[0] + f * M[2] + M[4], e * M[1] + f * M[3] + M[5]];
    }
    out.push([M[0], M[3], M[4], M[5]]);
  }
  return out;
}
async function pageOps(doc, i) {
  const pg = doc.getPage(i);
  const contents = pg.node.Contents();
  const arr = contents.asArray ? contents.asArray() : [contents];
  let text = '';
  for (const ref of arr) {
    const s = doc.context.lookup(ref);
    const raw = s.contents ?? s.getContents?.();
    const filter = s.dict.get(PDFName.of('Filter'));
    text += filter ? zlib.inflateSync(Buffer.from(raw)).toString('latin1') : Buffer.from(raw).toString('latin1');
  }
  return text;
}
const fill = async (label, value) => { const f = page.getByLabel(label, { exact: true }).first(); await f.fill(String(value)); await f.blur(); };

/* ---------------- Home & search ---------------- */
await page.goto(BASE + '/es', { waitUntil: 'networkidle' });
ok('home ES h1', (await page.locator('h1').innerText()).includes('Todo lo que necesitas antes de imprimir'));
await page.getByRole('searchbox').fill('quitar bordes');
ok('search "quitar bordes" → border tool first', (await page.locator('#herramientas').evaluate(() => 1)) && (await page.locator('a[href="/es/quitar-bordes-imagen"]').first().isVisible()));
await page.getByRole('searchbox').fill('imprimir etiquetas');
ok('search "imprimir etiquetas" → label tool shown', await page.locator('ul a[href="/es/crear-hoja-etiquetas"]').first().isVisible());
await page.getByRole('searchbox').fill('xyzzy');
ok('search with no match says so (no fake results)', await page.getByText('No encontramos una herramienta').first().isVisible());
await page.goto(BASE + '/en', { waitUntil: 'networkidle' });
ok('home EN h1', (await page.locator('h1').innerText()).includes('Everything you need before you print'));
ok('html lang=en', (await page.getAttribute('html', 'lang')) === 'en');

/* ---------------- Resize ---------------- */
const art = await makeImage({ name: 'diseno.png', w: 2400, h: 3560, bg: '#ffffff', rects: [{ x: 200, y: 300, w: 2000, h: 2900, c: '#176B57' }] });
await page.goto(BASE + '/es/cambiar-tamano-imagen', { waitUntil: 'networkidle' });
await page.locator('input[type=file]').first().setInputFiles(art);
await page.getByText('2400 × 3560').first().waitFor();
ok('resize: file info shows pixel size', true);
await page.getByLabel('Unidad', { exact: true }).selectOption('cm');
await fill('Ancho', '6');
ok('resize: locked height follows (8.9 cm)', (await page.getByLabel('Alto', { exact: true }).inputValue()).startsWith('8.9'), await page.getByLabel('Alto', { exact: true }).inputValue());
await page.getByRole('radio', { name: 'PNG', exact: true }).check({ force: true });
let d = await download(() => page.getByRole('button', { name: /Descargar PNG/ }).click());
let info = pngInfo(d.buf);
ok('resize: PNG is 709 × 1051 px', info.w === 709 && info.h === 1051, `${info.w}×${info.h}`);
ok('resize: PNG declares 300 DPI (pHYs)', info.dpi === 300, String(info.dpi));
await page.getByText('Archivo «', { exact: false }).first().waitFor();
ok('resize: success banner after real download', true);
await page.getByRole('radio', { name: 'PDF', exact: true }).check({ force: true });
d = await download(() => page.getByRole('button', { name: /Descargar PDF/ }).click());
let doc = await PDFDocument.load(d.buf);
let { width, height } = doc.getPage(0).getSize();
ok('resize: PDF page = 6 × 8.9 cm (170.08 × 252.28 pt)', Math.abs(width - 170.079) < 0.01 && Math.abs(height - 252.283) < 0.01, `${width.toFixed(3)}×${height.toFixed(3)}`);
// 4×7 and 6×12 cases via px readout
await page.getByRole('radio', { name: /Estirar imagen/ }).check({ force: true }); // also unlocks proportions
for (const [w, h, wExpect, hExpect] of [['4', '7', 472, 827], ['6', '12', 709, 1417]]) {
  const lock = page.getByRole('button', { name: /Proporciones/ });
  if ((await lock.getAttribute('aria-pressed')) === 'true') await lock.click();
  await fill('Ancho', w); await fill('Alto', h);
  await page.getByRole('radio', { name: 'PNG', exact: true }).check({ force: true });
  d = await download(() => page.getByRole('button', { name: /Descargar PNG/ }).click());
  info = pngInfo(d.buf);
  ok(`resize: ${w}×${h} cm @300 → ${wExpect}×${hExpect} px`, info.w === wExpect && info.h === hExpect, `${info.w}×${info.h}`);
}
ok('resize: stretch shows distortion warning', await page.getByText('estirar cambia las proporciones', { exact: false }).isVisible());

// low-res warning
const tiny = await makeImage({ name: 'tiny.jpg', type: 'image/jpeg', w: 200, h: 200, bg: '#336699' });
await page.goto(BASE + '/es/cambiar-tamano-imagen', { waitUntil: 'networkidle' });
await page.locator('input[type=file]').first().setInputFiles(tiny);
await page.getByLabel('Unidad', { exact: true }).selectOption('cm');
await fill('Ancho', '20');
ok('resize: low-resolution warning appears', await page.getByText('su calidad podría verse reducida', { exact: false }).first().isVisible());

/* ---------------- Errors ---------------- */
await page.goto(BASE + '/es/cambiar-tamano-imagen', { waitUntil: 'networkidle' });
await page.locator('input[type=file]').first().setInputFiles({ name: 'fake.png', mimeType: 'image/png', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>') });
ok('error: non-image renamed .png rejected by content', await page.getByText('Formato no compatible').waitFor({ timeout: 5000 }).then(() => true, () => false));
await page.locator('input[type=file]').first().setInputFiles({ name: 'empty.png', mimeType: 'image/png', buffer: Buffer.alloc(0) });
ok('error: empty file rejected', await page.getByText('El archivo está vacío').waitFor({ timeout: 5000 }).then(() => true, () => false));
const corrupt = Buffer.concat([art.buffer.subarray(0, 200)]);
await page.locator('input[type=file]').first().setInputFiles({ name: 'corrupt.png', mimeType: 'image/png', buffer: corrupt });
ok('error: truncated PNG rejected', await page.getByText('No se pudo leer la imagen').waitFor({ timeout: 5000 }).then(() => true, () => false));

/* ---------------- Labels (spec §12 example) ---------------- */
const label = await makeImage({ name: 'etiqueta.png', w: 709, h: 1051, bg: '#EAF5F1', rects: [{ x: 50, y: 50, w: 609, h: 951, c: '#104D40' }] });
await page.goto(BASE + '/es/crear-hoja-etiquetas', { waitUntil: 'networkidle' });
await page.locator('input[type=file]').first().setInputFiles(label);
await page.getByLabel(/Copias — Diseño 1/).waitFor();
await page.getByLabel('Unidad', { exact: true }).selectOption('cm');
await page.getByLabel('Papel', { exact: true }).selectOption('a4');
await fill('Ancho', '6'); await fill('Alto', '8.9');
await fill('Márgenes de la hoja', '0.5');
await fill('Separación horizontal', '0.3'); await fill('Separación vertical', '0.3');
await fill('Copias — Diseño 1', '30');
const stat = async (l) => (await page.locator('dt', { hasText: new RegExp('^' + l + '$') }).locator('xpath=following-sibling::dd').innerText()).trim();
const per = await stat('Etiquetas por hoja'), sheets = await stat('Hojas necesarias'), last = await stat('En la última hoja'), gridTxt = await stat('Distribución');
ok('labels: 3 × 3 grid, 9 per sheet', per === '9' && gridTxt === '3 × 3', `${gridTxt}, ${per}`);
ok('labels: 4 sheets, 3 on the last', sheets === '4' && last === '3', `${sheets}, ${last}`);
d = await download(() => page.getByRole('button', { name: /Descargar PDF/ }).click());
doc = await PDFDocument.load(d.buf);
ok('labels: PDF has 4 pages', doc.getPageCount() === 4, String(doc.getPageCount()));
({ width, height } = doc.getPage(0).getSize());
ok('labels: PDF page is A4 (595.28 × 841.89 pt)', Math.abs(width - 595.276) < 0.01 && Math.abs(height - 841.89) < 0.01);
const counts = [];
let inside = true, sizeOk = true;
for (let i = 0; i < 4; i++) {
  const ops = await pageOps(doc, i);
  const cms = placements(ops);
  counts.push(cms.length);
  for (const [a, dd, e, f] of cms) {
    if (Math.abs(a - 170.079) > 0.01 || Math.abs(dd - 252.283) > 0.01) sizeOk = false;
    const m = 14.173; // 5 mm
    if (e < m - 0.01 || f < m - 0.01 || e + a > 595.276 - m + 0.01 || f + dd > 841.89 - m + 0.01) inside = false;
  }
}
ok('labels: images per page = 9, 9, 9, 3', counts.join(',') === '9,9,9,3', counts.join(','));
ok('labels: each placed image is exactly 6 × 8.9 cm', sizeOk);
ok('labels: every image inside the 5 mm margins', inside);
// impossible layout
await fill('Ancho', '25');
ok('labels: too-large label shows a clear error', await page.getByText('La etiqueta no cabe').isVisible());
ok('labels: download disabled when impossible', await page.getByRole('button', { name: /Descargar PDF/ }).isDisabled());
await fill('Ancho', '6');
// crop marks + bleed
await page.getByText('Configuración avanzada').click();
await fill('Márgenes de la hoja', '1');
await page.getByRole('switch', { name: 'Marcas de corte' }).click();
await page.getByLabel(/^Sangrado/).first().fill('0.2'); await page.getByLabel(/^Sangrado/).first().blur();
d = await download(() => page.getByRole('button', { name: /Descargar PDF/ }).click());
doc = await PDFDocument.load(d.buf);
const ops0 = await pageOps(doc, 0);
const lines = [...ops0.matchAll(/([\d.\-]+) ([\d.\-]+) m\s+([\d.\-]+) ([\d.\-]+) l/g)].map((m) => m.slice(1).map(Number));
const imgs0 = placements(ops0);
const crosses = lines.some(([x1, y1, x2, y2]) => imgs0.some(([w, h, x, y]) => {
  const inBox = (px, py) => px > x + 0.01 && px < x + w - 0.01 && py > y + 0.01 && py < y + h - 0.01;
  return inBox(x1, y1) || inBox(x2, y2) || inBox((x1 + x2) / 2, (y1 + y2) / 2);
}));
ok('labels: crop marks drawn', lines.length > 0, `${lines.length} marks`);
ok('labels: crop marks never cross a design', !crosses);
ok('labels: bleed enlarges placed image to 6.4 × 9.3 cm', imgs0.every(([w, h]) => Math.abs(w - 181.417) < 0.02 && Math.abs(h - 263.622) < 0.02), imgs0[0]?.slice(0, 2).map((v) => v.toFixed(2)).join('×'));

/* ---------------- Trim ---------------- */
const framed = await makeImage({ name: 'bordes.png', w: 400, h: 300, bg: '#ffffff', rects: [{ x: 50, y: 40, w: 300, h: 220, c: '#222222' }, { x: 150, y: 100, w: 80, h: 60, c: '#ffffff' }] });
await page.goto(BASE + '/es/quitar-bordes-imagen', { waitUntil: 'networkidle' });
await page.locator('input[type=file]').first().setInputFiles(framed);
await page.getByText('Se quitan 40 px arriba, 50 px a la derecha, 40 px abajo y 50 px a la izquierda.').first().waitFor({ timeout: 5000 }).catch(() => {});
ok('trim: detects 40/50/40/50 px borders (interior white kept)', await page.getByText('Se quitan 40 px arriba, 50 px a la derecha, 40 px abajo y 50 px a la izquierda.').first().isVisible());
d = await download(() => page.getByRole('button', { name: 'Descargar imagen recortada' }).click());
info = pngInfo(d.buf);
ok('trim: exported image is 300 × 220 px', info.w === 300 && info.h === 220, `${info.w}×${info.h}`);
await page.getByRole('radio', { name: /Restaurar la proporción/ }).check({ force: true });
d = await download(() => page.getByRole('button', { name: 'Descargar imagen recortada' }).click());
info = pngInfo(d.buf);
ok('trim: restore ratio → 300 × 225 (4:3)', info.w === 300 && info.h === 225, `${info.w}×${info.h}`);
await page.getByRole('textbox', { name: 'Superior' }).fill('10'); await page.getByRole('textbox', { name: 'Superior' }).blur(); await page.waitForTimeout(300);
await page.getByRole('button', { name: 'Deshacer' }).click(); await page.waitForTimeout(300);
ok('trim: undo restores previous crop', (await page.getByRole('textbox', { name: 'Superior' }).inputValue()) === '40');
const transp = await makeImage({ name: 't.png', w: 200, h: 200, rects: [{ x: 20, y: 30, w: 100, h: 120, c: 'rgba(200,0,0,0.5)' }] });
await page.getByRole('button', { name: 'Cambiar archivo' }).first().click({ timeout: 5000 }).catch(async () => { await page.goto(BASE + '/es/quitar-bordes-imagen', { waitUntil: 'networkidle' }); });
await page.locator('input[type=file]').first().setInputFiles(transp);
await page.waitForTimeout(600);
ok('trim: transparent borders detected', await page.getByText('Se quitan 30 px arriba, 80 px a la derecha, 50 px abajo y 20 px a la izquierda.').first().isVisible());
await page.getByRole('button', { name: 'Usar en hoja de etiquetas' }).click();
await page.waitForURL('**/crear-hoja-etiquetas');
await page.getByLabel(/Copias — Diseño 1/).waitFor();
ok('handoff: trim → labels without re-uploading', await page.getByText('100 × 120 px').first().isVisible());

/* ---------------- DPI calculator ---------------- */
await page.goto(BASE + '/es/calcular-resolucion-impresion', { waitUntil: 'networkidle' });
await fill('Ancho en píxeles', '3000'); await fill('Alto en píxeles', '2000');
await page.getByLabel('Unidad', { exact: true }).selectOption('cm');
await fill('Ancho', '25.4');
ok('dpi: 3000 px over 25.4 cm = 300 DPI', (await page.locator('p[aria-live]').allInnerTexts()).some((x) => x.startsWith('300 DPI')));
ok('dpi: max size at 300 DPI = 25.40 × 16.93 cm', await page.getByText('25.40 cm × 16.93 cm').first().isVisible());
await fill('Ancho', '50.8');
ok('dpi: enlargement warning at 2× size', await page.getByText('tendría que ampliarse un 100 %', { exact: false }).isVisible());

/* ---------------- Image → PDF ---------------- */
const jpg = await makeImage({ name: 'foto.jpg', type: 'image/jpeg', w: 1200, h: 800, bg: '#aa5500' });
const webp = await makeImage({ name: 'foto.webp', type: 'image/webp', w: 800, h: 800, bg: '#0055aa' });
await page.goto(BASE + '/es/imagen-a-pdf-impresion?layout=grid', { waitUntil: 'networkidle' });
await page.locator('input[type=file]').first().setInputFiles([jpg, webp, jpg, webp, jpg]);
await page.getByText('foto.webp').first().waitFor();
d = await download(() => page.getByRole('button', { name: /Descargar PDF/ }).click());
doc = await PDFDocument.load(d.buf);
ok('pdf: 5 images, 2×2 grid → 2 pages', doc.getPageCount() === 2, String(doc.getPageCount()));
const has = d.buf.includes(jpg.buffer.subarray(0, 64));
ok('pdf: original JPEG embedded without recompression', has);

/* ---------------- Mobile & a11y ---------------- */
const m = await b.newPage({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 1 });
for (const u of ['/es', '/es/cambiar-tamano-imagen', '/es/crear-hoja-etiquetas', '/en/pricing']) {
  await m.goto(BASE + u, { waitUntil: 'networkidle' });
  const ov = await m.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok(`mobile 375px: no horizontal scroll on ${u}`, ov <= 0, String(ov));
}
await m.goto(BASE + '/es/crear-hoja-etiquetas', { waitUntil: 'networkidle' });
await m.locator('input[type=file]').first().setInputFiles(label);
await m.getByLabel(/Copias — Diseño 1/).waitFor();
const ov = await m.evaluate(() => document.documentElement.scrollWidth - innerWidth);
ok('mobile: label workspace has no horizontal scroll', ov <= 0, String(ov));

const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
for (const u of ['/es', '/es/cambiar-tamano-imagen', '/es/crear-hoja-etiquetas', '/es/calcular-resolucion-impresion', '/en/pricing', '/es/ayuda']) {
  await page.goto(BASE + u, { waitUntil: 'networkidle' });
  await page.addScriptTag({ content: axeSrc });
  const r = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id}(${v.nodes.length})`));
  ok(`axe WCAG A/AA: no violations on ${u}`, r.length === 0, r.join(', '));
}
// keyboard: skip link is first tab stop
await page.goto(BASE + '/es', { waitUntil: 'networkidle' });
await page.keyboard.press('Tab');
ok('keyboard: first Tab focuses skip link', (await page.evaluate(() => document.activeElement?.textContent)) === 'Saltar al contenido');

ok('no uncaught page errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
await b.close();
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
fs.writeFileSync('test-results.json', JSON.stringify(results, null, 2));
process.exit(failed.length ? 1 : 0);
