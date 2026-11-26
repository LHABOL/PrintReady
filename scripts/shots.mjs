import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const b = await chromium.launch();
const errors = [];
for (const [name, url, vp] of [
  ['home-desktop', '/es', { width: 1366, height: 900 }],
  ['home-mobile', '/es', { width: 390, height: 844 }],
  ['resize-empty', '/es/cambiar-tamano-imagen', { width: 1366, height: 900 }],
]) {
  const p = await b.newPage({ viewport: vp });
  p.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  await p.goto('http://localhost:3000' + url, { waitUntil: 'networkidle' });
  await p.screenshot({ path: `${out}/${name}.png`, fullPage: name === 'home-desktop' });
  const sw = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  console.log(name, 'overflowX', sw);
  await p.close();
}
console.log('errors', errors);
await b.close();
