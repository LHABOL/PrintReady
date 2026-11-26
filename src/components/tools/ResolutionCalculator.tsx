'use client';
import { useState } from 'react';
import { fmtNumber, getDict } from '@/i18n';
import type { Locale } from '@/i18n/routes';
import { defaultUnit, usePref } from '@/lib/prefs';
import { qualityFor, SCENARIOS, type QualityLevel } from '@/lib/quality';
import { effectiveDpi, fromMm, mmToPx, pxToMm, toMm, unitPrecision, type PhysicalUnit } from '@/lib/units';
import { releaseImage } from '@/lib/image';
import { Dropzone } from '../ui/Dropzone';
import { Alert, NumberField, Panel, StatList, cx } from '../ui/primitives';
import { DpiPicker, numMsgs, PhysUnitSelect } from './shared';

const LEVEL_CLS: Record<QualityLevel, string> = {
  high: 'bg-success-bg text-success border-success/30',
  good: 'bg-brand-light text-brand-dark border-brand/30',
  limited: 'bg-warning-bg text-warning border-warning/30',
  low: 'bg-danger-bg text-danger border-danger/30',
};

export default function ResolutionCalculator({ locale }: { locale: Locale }) {
  const t = getDict(locale);
  const d = t.dpi;
  const m = numMsgs(t);
  const [unit, setUnit] = usePref<PhysicalUnit>('pr.unit', defaultUnit(locale));
  const [pxW, setPxW] = useState(3000);
  const [pxH, setPxH] = useState(2000);
  const [dpi, setDpi] = useState(300);
  const [desiredMm, setDesiredMm] = useState(200);

  const prec = unitPrecision(unit);
  const f = (mm: number) => `${fmtNumber(locale, fromMm(mm, unit), prec, prec)} ${unit}`;
  const maxW = pxToMm(pxW, dpi);
  const maxH = pxToMm(pxH, dpi);
  const desiredH = (desiredMm * pxH) / pxW;
  const eff = effectiveDpi(pxW, desiredMm);
  const needW = mmToPx(desiredMm, dpi);
  const needH = mmToPx(desiredH, dpi);
  const enlarge = needW / pxW - 1;
  const level = qualityFor(eff);

  return (
    <div className="grid gap-5 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <div className="space-y-4">
        <Panel title={t.common.pixels}>
          <div className="grid grid-cols-2 gap-3">
            <NumberField label={d.pxW} value={pxW} onChange={setPxW} unit="px" integer min={1} max={200000} messages={m} />
            <NumberField label={d.pxH} value={pxH} onChange={setPxH} unit="px" integer min={1} max={200000} messages={m} />
          </div>
          <div>
            <p className="mb-1.5 text-xs text-muted">{d.fromFile}</p>
            <Dropzone
              locale={locale}
              compact
              tool="dpi"
              onImages={([img]) => {
                setPxW(img.width);
                setPxH(img.height);
                releaseImage(img);
              }}
            />
          </div>
        </Panel>
        <Panel title={d.desired}>
          <PhysUnitSelect locale={locale} value={unit} onChange={setUnit} />
          <NumberField
            label={t.common.width}
            value={Number(fromMm(desiredMm, unit).toFixed(prec))}
            decimals={prec}
            onChange={(v) => setDesiredMm(toMm(v, unit))}
            unit={unit}
            max={fromMm(100000, unit)}
            hint={`${t.common.height}: ${f(desiredH)} — ${d.desiredNote}`}
            messages={m}
          />
          <DpiPicker locale={locale} value={dpi} onChange={setDpi} label={d.target} />
        </Panel>
      </div>

      <div className="min-w-0 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-line bg-white p-5">
            <p className="text-sm text-muted">
              {d.maxSize} <span className="text-ink">{d.maxSizeAt(dpi)}</span>
            </p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-ink tabular" aria-live="polite">
              {f(maxW)} × {f(maxH)}
            </p>
          </div>
          <div className="rounded-lg border border-line bg-white p-5">
            <p className="text-sm text-muted">{d.effective}</p>
            <p className="mt-2 flex items-center gap-3 text-2xl font-semibold tracking-tight text-ink tabular" aria-live="polite">
              {fmtNumber(locale, eff, 0)} DPI
              <span className={cx('rounded border px-2 py-0.5 text-xs font-semibold', LEVEL_CLS[level])}>{d.levels[level]}</span>
            </p>
          </div>
        </div>

        <StatList
          cols={3}
          items={[
            { label: d.needed, value: `${needW} × ${needH} px` },
            { label: t.common.pixels, value: `${pxW} × ${pxH} px` },
            { label: d.desired, value: `${f(desiredMm)} × ${f(desiredH)}` },
          ]}
        />
        {enlarge > 0.001 ? (
          <Alert tone="warning">{d.enlarge(`${fmtNumber(locale, enlarge * 100, 0)} %`)}</Alert>
        ) : (
          <Alert tone="success">{d.enough}</Alert>
        )}

        <section className="rounded-lg border border-line bg-white" aria-labelledby="scen-h">
          <h2 id="scen-h" className="border-b border-line px-4 py-3 text-sm font-semibold text-ink">
            {d.scenariosTitle}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">&nbsp;</th>
                  <th scope="col" className="px-4 py-2 font-medium">{t.common.resolution}</th>
                  <th scope="col" className="px-4 py-2 font-medium">{d.scenarioMax}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {SCENARIOS.map((s) => (
                  <tr key={s.id}>
                    <th scope="row" className="px-4 py-3 font-normal">
                      <span className="block font-medium text-ink">{d.scenarios[s.id].t}</span>
                      <span className="block text-xs text-muted">{d.scenarios[s.id].d}</span>
                    </th>
                    <td className="px-4 py-3 tabular text-ink">≥ {s.minDpi} DPI</td>
                    <td className="px-4 py-3 tabular text-ink">
                      {f(pxToMm(pxW, s.minDpi))} × {f(pxToMm(pxH, s.minDpi))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <p className="text-xs leading-relaxed text-muted">{d.disclaimer}</p>
        <details className="rounded-md border border-line px-4 py-3 text-sm">
          <summary className="font-medium text-ink">{d.formulas}</summary>
          <ul className="mt-3 space-y-1 font-mono text-xs text-ink">
            <li>px = cm ÷ 2.54 × DPI</li>
            <li>px = mm ÷ 25.4 × DPI</li>
            <li>px = in × DPI</li>
            <li>cm = px ÷ DPI × 2.54</li>
            <li>DPI efectivos / effective DPI = px ÷ (cm ÷ 2.54)</li>
          </ul>
        </details>
      </div>
    </div>
  );
}
