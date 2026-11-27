// Exploratory edge-case checks. Every scenario must end without a JS error and with a sensible UI state.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { PDFDocument } = require('pdf-lib');
const BASE = 'http://localhost:3000';
const b = await chromium.launch();
const ctx = await b.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const errors = []; const results = [];
page.on('pageerror', (e) => errors.push(e.message));
const ok = (n, c, d = '') => { results.push(!!c); console.log(`${c ? '✔' : '✘'} ${n}${d ? ' — ' + d : ''}`); };
const fill = async (l, v) => { const f = page.getByLabel(l, { exact: true }).first(); await f.fill(String(v)); await f.blur(); await page.waitForTimeout(150); };
async function img(w, h, color = '#335577', name = `img-${w}x${h}.png`) {
  await page.goto(BASE + '/es', { waitUntil: 'domcontentloaded' });
  const b64 = await page.evaluate(async ([w, h, color]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, w, h);
    const bl = await new Promise((r) => c.toBlob(r)); const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (const v of u) s += String.fromCharCode(v); return btoa(s); }, [w, h, color]);
  return { name, mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') };
}
const dl = async (btn) => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), btn.click()]); return fs.readFileSync(await d.path()); };

// 1. Extreme aspect ratio through every tool
const strip = await img(4000, 40);
await page.goto(BASE + '/es/cambiar-tamano-imagen', { waitUntil: 'networkidle' });
await page.locator('input[type=file]').first().setInputFiles(strip);
await page.getByText('4000 × 40').first().waitFor();
let pdf = await PDFDocument.load(await dl(page.getByRole('button', { name: /Descargar PDF/ })));
ok('resize: 100:1 strip → valid PDF', pdf.getPageCount() === 1);
await page.goto(BASE + '/es/crear-hoja-etiquetas', { waitUntil: 'networkidle' });
await page.locator('input[type=file]').first().setInputFiles(strip);
await page.getByLabel(/Copias — Diseño 1/).waitFor();
const per = await page.locator('dt', { hasText: /^Etiquetas por hoja$/ }).locator('xpath=following-sibling::dd').innerText();
ok('labels: strip auto-sized and first design fills one sheet', Number(await page.getByLabel(/Copias — Diseño 1/).inputValue()) === Number(per), `per sheet ${per}`);
pdf = await PDFDocument.load(await dl(page.getByRole('button', { name: /Descargar PDF/ })));
ok('labels: strip → PDF with 1 page', pdf.getPageCount() === 1);

// 2. 1×1 pixel image
const dot = await img(1, 1, '#ff0000');
await page.goto(BASE + '/es/cambiar-tamano-imagen', { waitUntil: 'networkidle' });
await page.locator('input[type=file]').first().setInputFiles(dot);
await page.getByText('1 × 1').first().waitFor();
await page.getByLabel('Unidad', { exact: true }).selectOption('cm');
await fill('Ancho', '5');
ok('resize: 1×1 px shows low-resolution warning', await page.getByText('su calidad podría verse reducida', { exact: false }).first().isVisible());
await page.getByRole('radio', { name: 'PNG', exact: true }).check({ force: true });
const png = await dl(page.getByRole('button', { name: /Descargar PNG/ }));
ok('resize: 1×1 upscaled to 591 px', png.readUInt32BE(16) === 591, String(png.readUInt32BE(16)));

// 3. Invalid input handling: shown value must equal the value used
await fill('Ancho', 'abc');
ok('input: invalid text reverts to last valid value on blur', (await page.getByLabel('Ancho', { exact: true }).inputValue()) === '5');
await page.getByLabel('Ancho', { exact: true }).fill('-3');
ok('input: negative shows an error while typing', await page.getByText('Debe ser un número mayor que 0').first().isVisible());
await page.getByLabel('Ancho', { exact: true }).blur();
await page.getByLabel('Ancho', { exact: true }).fill('999999');
ok('input: out-of-range message has readable numbers', await page.getByText(/Debe estar entre 0 y 1000\b/).first().isVisible());
await page.getByLabel('Ancho', { exact: true }).blur();

// 4. Ratio hint in contain mode
await page.getByRole('button', { name: /Proporciones/ }).click();
await fill('Alto', '2');
ok('resize: different-ratio hint guides to pad/crop', await page.getByText('La imagen tiene otra proporción', { exact: false }).isVisible());

// 5. Inches, Letter, rotation and automatic orientation
await page.goto(BASE + '/en/sticker-sheet-maker', { waitUntil: 'networkidle' });
await page.getByText('Try with a sample image').click();
await page.getByLabel(/Copies — Design 1/).waitFor();
await page.getByLabel('Unit', { exact: true }).selectOption('in');
await page.getByLabel('Paper', { exact: true }).selectOption('letter');
await fill('Width', '4'); await fill('Height', '2.5');
await page.getByRole('radio', { name: 'Automatic' }).check({ force: true });
await page.getByText('Advanced settings').click();
await page.getByRole('switch', { name: /Allow 90° rotation/ }).click();
await page.waitForTimeout(300);
const perIn = await page.locator('dt', { hasText: /^Labels per sheet$/ }).locator('xpath=following-sibling::dd').innerText();
// Letter usable width 205.9 mm cannot hold 2 × 101.6 mm + 3 mm gap → rotation gives 3 × 2 = 6.
ok('labels EN: 4×2.5 in on Letter with rotation → 6 per sheet', perIn === '6', perIn);

// 6. Zero margins + crop marks → warning; fill-sheet button
await fill('Sheet margins', '0');
await page.getByRole('switch', { name: 'Crop marks' }).click();
ok('labels: crop marks without margin → clear warning', await page.getByText('The margin is very small').isVisible());
await page.getByLabel(/Copies — Design 1/).fill('5'); await page.getByLabel(/Copies — Design 1/).blur();
const perZero = await page.locator('dt', { hasText: /^Labels per sheet$/ }).locator('xpath=following-sibling::dd').innerText();
await page.getByRole('button', { name: /Fill the last sheet/ }).click();
await page.waitForTimeout(200);
const qAfter = await page.getByLabel(/Copies — Design 1/).inputValue();
ok('labels: fill-sheet button completes the sheet', qAfter === perZero, `qty ${qAfter}, per sheet ${perZero}`);
await page.getByRole('button', { name: 'Restore defaults' }).click(); await page.waitForTimeout(300);
ok('labels: restore defaults resets margins', (await page.getByLabel('Sheet margins', { exact: true }).inputValue()) === '0.197');

// 7. Corrupted saved presets must not break the tool
await page.evaluate(() => localStorage.setItem('pr.labels.presets', JSON.stringify([{ name: 'ok', config: { labelW: 50, labelH: 30 } }, null, 42, { name: 'bad', config: { labelW: 'x', margins: 'no' } }, '{'])));
await page.reload({ waitUntil: 'networkidle' });
await page.getByText('Try with a sample image').click();
await page.getByLabel(/Copies — Design 1/).waitFor();
ok('labels: corrupted presets filtered (2 valid kept)', (await page.getByRole('button', { name: /^Apply/ }).count()) === 2);
await page.getByRole('button', { name: 'Apply “bad”' }).click();
ok('labels: applying a repaired preset keeps a valid layout', await page.locator('dt', { hasText: /^Labels per sheet$/ }).isVisible());

// 8. Trim: image without borders, and all-background image
const white = await img(300, 200, '#ffffff', 'blanca.png');
await page.goto(BASE + '/es/quitar-bordes-imagen', { waitUntil: 'networkidle' });
await page.locator('input[type=file]').first().setInputFiles(white);
await page.waitForTimeout(800);
ok('trim: all-white image → explains instead of collapsing', await page.getByText('Toda la imagen coincide').isVisible());
await page.goto(BASE + '/es/quitar-bordes-imagen', { waitUntil: 'networkidle' });
await page.getByText('Probar con una imagen de ejemplo').click();
await page.waitForTimeout(1000);
ok('trim: sample image detects its borders', await page.getByText('Se quitan 220 px arriba, 300 px a la derecha, 220 px abajo y 300 px a la izquierda.').isVisible());

// 9. PDF tool: sample photos, auto orientation landscape in grid, margin too big
await page.goto(BASE + '/es/imagen-a-pdf-impresion?layout=grid', { waitUntil: 'networkidle' });
await page.getByText('Probar con una imagen de ejemplo').click();
await page.getByText('muestra-foto-3.png').waitFor();
pdf = await PDFDocument.load(await dl(page.getByRole('button', { name: /Descargar PDF/ })));
const { width, height } = pdf.getPage(0).getSize();
ok('pdf: landscape photos in grid → landscape page', width > height, `${width.toFixed(0)}×${height.toFixed(0)}`);
await fill('Margen', '20');
ok('pdf: margin larger than page → error and download disabled', (await page.getByText('La imagen no cabe').isVisible()) && (await page.getByRole('button', { name: /Descargar PDF/ }).isDisabled()));

// 10. Drop outside the drop zone must not navigate away
await page.goto(BASE + '/es/crear-hoja-etiquetas', { waitUntil: 'networkidle' });
await page.getByText('Probar con una imagen de ejemplo').click();
await page.getByLabel(/Copias — Diseño 1/).waitFor();
const before = page.url();
const dt = await page.evaluateHandle(() => { const d = new DataTransfer(); d.items.add(new File(['x'], 'x.png', { type: 'image/png' })); return d; });
await page.dispatchEvent('footer', 'dragover', { dataTransfer: dt });
const prevented = await page.evaluate(() => { const d = new DataTransfer(); d.items.add(new File(['x'], 'x.png', { type: 'image/png' })); const e = new DragEvent('drop', { dataTransfer: d, cancelable: true, bubbles: true }); document.querySelector('footer').dispatchEvent(e); return e.defaultPrevented; });
ok('drop outside zone is blocked (work is not lost)', prevented && page.url() === before);

// 11. Language switch keeps the tool page
await page.getByRole('link', { name: 'en', exact: true }).first().click();
await page.waitForURL('**/en/sticker-sheet-maker');
ok('language switch keeps the same tool', true);

// 12. 404
const r = await page.goto(BASE + '/es/esto-no-existe');
ok('404 is branded and bilingual', r.status() === 404 && (await page.getByText('Página no encontrada').isVisible()) && (await page.getByText('Go to home').isVisible()));

ok('no JavaScript errors in any scenario', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(`\n${results.filter(Boolean).length}/${results.length} edge checks passed`);
await b.close();
process.exit(results.every(Boolean) ? 0 : 1);
