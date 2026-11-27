// Crawls every page reachable from "/", checks status, console errors, broken links,
// hreflang/canonical, heading structure, images without alt, and duplicate titles.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE ?? 'http://localhost:3000';
const b = await chromium.launch();
const page = await b.newPage();
const seen = new Set(), queue = ['/', '/es', '/en'], issues = [], titles = new Map();
let errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
page.on('console', (m) => m.type() === 'error' && errs.push('console: ' + m.text()));
while (queue.length) {
  const path = queue.shift();
  if (seen.has(path)) continue;
  seen.add(path);
  errs = [];
  const res = await page.goto(BASE + path, { waitUntil: 'networkidle' });
  const status = res?.status();
  const finalPath = new URL(page.url()).pathname;
  if (status !== 200) issues.push(`${path}: HTTP ${status}`);
  const info = await page.evaluate(() => ({
    title: document.title,
    h1: [...document.querySelectorAll('h1')].length,
    links: [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')),
    imgsNoAlt: [...document.querySelectorAll('img:not([alt])')].length,
    canonical: document.querySelector('link[rel=canonical]')?.getAttribute('href'),
    hreflang: [...document.querySelectorAll('link[rel=alternate][hreflang]')].length,
    lang: document.documentElement.lang,
    emptyButtons: [...document.querySelectorAll('button')].filter((b) => !b.textContent.trim() && !b.getAttribute('aria-label')).length,
  }));
  if (finalPath !== path && path !== '/') issues.push(`${path}: redirected to ${finalPath}`);
  if (info.h1 !== 1 && path !== '/') issues.push(`${path}: ${info.h1} h1`);
  if (info.imgsNoAlt) issues.push(`${path}: ${info.imgsNoAlt} img without alt`);
  if (info.emptyButtons) issues.push(`${path}: ${info.emptyButtons} buttons without accessible name`);
  if (path !== '/' && (!info.canonical || info.hreflang < 3)) issues.push(`${path}: canonical/hreflang missing`);
  if (titles.has(info.title)) issues.push(`${path}: duplicate title with ${titles.get(info.title)}`);
  else titles.set(info.title, path);
  for (const e of errs) issues.push(`${path}: ${e}`);
  for (const h of info.links) {
    if (!h || h.startsWith('mailto:') || h.startsWith('http')) continue;
    if (h.startsWith('#')) { const ok = await page.evaluate((id) => !!document.getElementById(id), h.slice(1)); if (!ok) issues.push(`${path}: broken anchor ${h}`); continue; }
    const u = new URL(h, BASE + path);
    if (!seen.has(u.pathname)) queue.push(u.pathname);
  }
}
// 404 page
const r404 = await page.goto(BASE + '/es/no-existe', { waitUntil: 'networkidle' });
console.log('404 status', r404?.status(), '| title:', await page.title(), '| h1:', await page.locator('h1').first().innerText().catch(() => 'none'));
console.log(`crawled ${seen.size} pages`);
console.log(issues.length ? issues.join('\n') : 'no issues');
await b.close();
