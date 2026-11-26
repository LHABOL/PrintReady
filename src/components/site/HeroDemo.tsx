import { getDict } from '@/i18n';
import type { Locale } from '@/i18n/routes';

/**
 * Explanatory diagram of the real transformation, with real numbers:
 * 6 × 8.9 cm @ 300 DPI → 709 × 1051 px → 9 per A4 sheet (3 × 3, 5 mm margins, 3 mm gaps).
 * Proportions inside the sheet are drawn to scale (1 mm = 0.8 units).
 */
export function HeroDemo({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const dec = '.'; // es-MX and en-US both use a decimal point
  const s = 0.8; // units per mm for the sheet drawing
  const sheetW = 210 * s;
  const sheetH = 297 * s;
  const gridW = 3 * 60 + 2 * 3;
  const gridH = 3 * 89 + 2 * 3;
  const ox = ((210 - gridW) / 2) * s;
  const oy = ((297 - gridH) / 2) * s;
  const labels = [];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++)
      labels.push({ x: ox + c * 63 * s, y: oy + r * 92 * s });

  return (
    <figure className="relative">
      <svg viewBox="0 0 560 330" className="h-auto w-full" role="img" aria-labelledby="hero-demo-cap">
        <defs>
          <linearGradient id="art" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#176B57" />
            <stop offset="1" stopColor="#2C8C73" />
          </linearGradient>
          <symbol id="design" viewBox="0 0 60 89">
            <rect width="60" height="89" rx="2" fill="url(#art)" />
            <circle cx="30" cy="34" r="14" fill="#EAF5F1" />
            <rect x="12" y="58" width="36" height="5" rx="1.5" fill="#EAF5F1" />
            <rect x="18" y="68" width="24" height="3.5" rx="1.5" fill="#EAF5F1" opacity=".7" />
          </symbol>
        </defs>

        {/* Step 1 — original */}
        <g transform="translate(8 70)">
          <rect x="0" y="0" width="96" height="142" rx="4" fill="#F7F9FA" stroke="#E2E8F0" />
          <use href="#design" x="14" y="16" width="68" height="101" />
          <text x="48" y="134" textAnchor="middle" fontSize="9" fill="#64748B">2400 × 3560 px</text>
        </g>

        {/* Step 2 — measurements */}
        <g transform="translate(130 70)">
          <rect x="0" y="0" width="120" height="142" rx="6" fill="#fff" stroke="#E2E8F0" />
          <text x="12" y="22" fontSize="9" fill="#64748B">{t.common.width}</text>
          <rect x="12" y="28" width="96" height="20" rx="3" fill="#fff" stroke="#8A929E" />
          <text x="18" y="42" fontSize="10" fill="#182230" fontWeight="600">6{dec}00 cm</text>
          <text x="12" y="64" fontSize="9" fill="#64748B">{t.common.height}</text>
          <rect x="12" y="70" width="96" height="20" rx="3" fill="#fff" stroke="#8A929E" />
          <text x="18" y="84" fontSize="10" fill="#182230" fontWeight="600">8{dec}90 cm</text>
          <rect x="12" y="100" width="96" height="20" rx="3" fill="#EAF5F1" stroke="#176B57" />
          <text x="60" y="114" textAnchor="middle" fontSize="10" fill="#104D40" fontWeight="600">300 DPI</text>
          <text x="60" y="134" textAnchor="middle" fontSize="9" fill="#64748B">= 709 × 1051 px</text>
        </g>

        {/* Step 3 — sheet, to scale */}
        <g transform="translate(276 28)">
          <rect x="0" y="0" width={sheetW} height={sheetH} fill="#fff" stroke="#CBD5E1" />
          <rect x={5 * s} y={5 * s} width={200 * s} height={287 * s} fill="none" stroke="#176B57" strokeDasharray="2 2" strokeWidth=".6" opacity=".6" />
          {labels.map((l, i) => (
            <use key={i} href="#design" x={l.x} y={l.y} width={60 * s} height={89 * s} />
          ))}
          {/* dimension line */}
          <g stroke="#64748B" strokeWidth=".7">
            <line x1="0" y1={sheetH + 9} x2={sheetW} y2={sheetH + 9} />
            <line x1="0" y1={sheetH + 5} x2="0" y2={sheetH + 13} />
            <line x1={sheetW} y1={sheetH + 5} x2={sheetW} y2={sheetH + 13} />
          </g>
          <text x={sheetW / 2} y={sheetH + 22} textAnchor="middle" fontSize="9" fill="#64748B">A4 · 210 mm</text>
        </g>

        {/* Step 4 — ready */}
        <g transform="translate(468 112)">
          <rect x="0" y="0" width="80" height="96" rx="6" fill="#fff" stroke="#E2E8F0" />
          <rect x="22" y="14" width="36" height="44" rx="2" fill="#EAF5F1" stroke="#176B57" />
          <text x="40" y="41" textAnchor="middle" fontSize="10" fontWeight="700" fill="#176B57">PDF</text>
          <text x="40" y="74" textAnchor="middle" fontSize="9" fill="#182230" fontWeight="600">9 / {locale === 'es' ? 'hoja' : 'sheet'}</text>
          <text x="40" y="86" textAnchor="middle" fontSize="8" fill="#64748B">100 %</text>
        </g>

        {/* connectors */}
        <g fill="none" stroke="#176B57" strokeWidth="1.4" strokeLinecap="round">
          <path d="M108 141h16M120 137l4 4-4 4" />
          <path d="M254 141h16M266 137l4 4-4 4" />
          <path d="M448 160h16M460 156l4 4-4 4" />
        </g>

        {/* step labels */}
        <g fontSize="10" fontWeight="600" fill="#182230" textAnchor="middle">
          <text x="56" y="58">1 · {t.home.demoSteps[0]}</text>
          <text x="190" y="58">2 · {t.home.demoSteps[1]}</text>
          <text x="508" y="100">4 · {t.home.demoSteps[3]}</text>
        </g>
        <text x={276 + sheetW / 2} y="18" fontSize="10" fontWeight="600" fill="#182230" textAnchor="middle">
          3 · {t.home.demoSteps[2]}
        </text>
      </svg>
      <figcaption id="hero-demo-cap" className="sr-only">
        {t.home.demoLabel}
      </figcaption>
    </figure>
  );
}
