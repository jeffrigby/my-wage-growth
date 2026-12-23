import React, { useEffect, useMemo, useRef, useState } from 'react';
import { COUNTRIES, VALIDATION } from '../../constants';
import type { Country, CPIData } from '../../types';
import { formatMoney } from '../../utils/format';
import { drawNote, prepareCanvas } from '../../utils/guilloche';
import { getMoneyLeft, getPriceCurve } from '../../utils/landing';
import { YearSelect } from './PaySentence';

const GAP = 2;

/** One banknote in strips, a strip per year, each as long as what is left of the money. */
export const ShrinkingMoney: React.FC<{ country: Country; cpiData: CPIData }> = ({ country, cpiData }) => {
  const [fromYear, setFromYear] = useState(2000);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);

  const strips = useMemo(() => getMoneyLeft(fromYear, cpiData), [fromYear, cpiData]);
  const last = strips[strips.length - 1];
  const rowHeight = strips.length > 24 ? 22 : Math.min(40, 560 / strips.length);
  const height = rowHeight * strips.length;

  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) => setWidth(contentRect.width));
    observer.observe(canvas.current!.parentElement!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const ctx = width && prepareCanvas(canvas.current!, width, height);
    if (!ctx) return;
    drawNote(ctx, {
      width,
      height,
      curve: getPriceCurve(fromYear, cpiData),
      rosette: { x: (width / height) * 0.42, y: 0.5, radius: Math.min(0.46, (width / height) * 0.3) },
    });
    strips.forEach(({ left }, row) => {
      const end = (width * left) / 100;
      ctx.clearRect(end, row * rowHeight, width - end, rowHeight);
      ctx.clearRect(0, (row + 1) * rowHeight - GAP, width, GAP);
    });
  }, [width, height, rowHeight, strips, fromYear, cpiData]);

  const hundred = `${COUNTRIES[country].currencySymbol}100`;

  return (
    <section aria-labelledby="shrinking" className="bg-(--band) py-20 text-(--band-ink) sm:py-28">
      <div className="wrap">
        <h2 id="shrinking" className="display-lg max-w-[18ch]">
          The same {hundred}, every year since{' '}
          <YearSelect label="Starting year" value={fromYear} from={VALIDATION.MIN_YEAR} to={last.year - 5} onChange={setFromYear} />
        </h2>
        <p className="mt-6 max-w-[56ch] text-lg text-(--band-muted)">
          Each strip is a year, cut to what the money could still buy. By {last.year} it
          bought what {formatMoney(last.left, country, 2)} did in {fromYear}. If your pay stood still, this is what happened to it.
        </p>

        <div className="mt-12 pr-24 sm:pr-28">
          <div className="relative" style={{ height }}>
            <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden="true" />
            <ol className="text-[0.8125rem] tabular-nums" aria-label={`What ${hundred} from ${fromYear} could buy, by year`}>
              {strips.map(({ year, left }, row) => (
                <li
                  key={year}
                  className="absolute flex items-center gap-2.5 whitespace-nowrap pl-2.5"
                  style={{ top: row * rowHeight, left: `${left}%`, height: rowHeight - GAP }}
                >
                  <span className="text-(--band-muted)">{year}</span>
                  <span className="font-semibold">{formatMoney(left, country, 2)}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
};
