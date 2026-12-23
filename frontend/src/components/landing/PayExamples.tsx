import React, { Suspense, useMemo, useRef, useState } from 'react';
import { useInView } from 'motion/react';
import { COUNTRIES, LANDING_EXAMPLE } from '../../constants';
import type { Country, CPIData } from '../../types';
import { formatMoney } from '../../utils/format';
import { getExamplePay, getLatestYear, PAY_EXAMPLES, yearlyPay } from '../../utils/landing';
import { getChartPoints, getWageSummary, type WageSummary } from '../../utils/wageSummary';
import { LazyWageChart } from '../calculator/lazyWageChart';

interface ResultProps {
  detail: string;
  summary: WageSummary;
  latestYear: number;
  money: (amount: number) => string;
  /** Takes up room without being seen or read out */
  isHidden?: boolean;
}

const Result: React.FC<ResultProps> = ({ detail, summary: { lastPay, neededPay, realChange }, latestYear, money, isHidden }) => {
  const isBehind = realChange < 0;
  return (
    <div className={isHidden ? 'invisible col-start-1 row-start-1' : ''} aria-hidden={isHidden}>
      <p className={`font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl ${isBehind ? 'text-negative' : 'text-positive'}`}>
        {Math.abs(realChange).toFixed(0)}% {isBehind ? 'behind' : 'ahead of'} prices
      </p>
      <p className="mt-2 text-pretty text-lg text-secondary">
        {detail} By {latestYear} they made {money(lastPay)}, {isBehind ? 'but keeping up took' : 'and keeping up only took'} {money(neededPay)}.
      </p>
    </div>
  );
};

/**
 * Three made-up pay histories against real prices. The result and chart sit right under the buttons,
 * so picking one always changes something on screen. The chart draws when it comes into view.
 */
export const PayExamples: React.FC<{ country: Country; cpiData: CPIData }> = ({ country, cpiData }) => {
  const [chosenId, setChosenId] = useState(PAY_EXAMPLES[0].id);
  const figure = useRef<HTMLElement>(null);
  const hasBeenSeen = useInView(figure, { once: true, amount: 0.4 });

  const { year: fromYear, oldPay } = LANDING_EXAMPLE[country];
  const latestYear = getLatestYear(cpiData);
  const examples = useMemo(
    () => PAY_EXAMPLES.map(example => {
      const entries = getExamplePay(example, oldPay, fromYear, latestYear)
        .map(({ date, amount }) => yearlyPay(Number(date.slice(0, 4)), amount));
      return {
        ...example,
        points: getChartPoints(entries, cpiData, 'annual-average'),
        summary: getWageSummary(entries, cpiData, 'annual-average')!,
      };
    }),
    [cpiData, oldPay, fromYear, latestYear]
  );
  const chosen = examples.find(({ id }) => id === chosenId)!;
  const money = (amount: number) => formatMoney(amount, country);

  return (
    <section aria-labelledby="examples" className="py-20 sm:py-28">
      <div className="wrap">
        <h2 id="examples" className="display-lg max-w-[18ch]">Three pay histories. Which ones kept up?</h2>
        <p className="mt-6 max-w-[56ch] text-pretty text-lg text-secondary">
          Three people each made {money(oldPay)} in {fromYear}. The people are made up, but the prices are real.
        </p>

        <fieldset className="mt-10">
          <legend className="mb-3 font-semibold">Pick a pay history</legend>
          <div className="grid grid-cols-3 gap-2 sm:flex sm:gap-3">
            {examples.map(({ id, name }) => (
              <label
                key={id}
                className={`${id === chosenId ? 'btn-primary' : 'btn-secondary bg-surface'} relative min-h-12 cursor-pointer px-2 text-center leading-tight sm:px-5 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--primary)`}
              >
                <input type="radio" name="example" className="sr-only" checked={id === chosenId} onChange={() => setChosenId(id)} />
                {name}
              </label>
            ))}
          </div>
        </fieldset>

        {/* Every result takes up the same cell, so the chart holds still when the example changes */}
        <div className="mt-7 grid">
          {examples.map(example => (
            <Result key={example.id} {...example} latestYear={latestYear} money={money} isHidden />
          ))}
          <div aria-live="polite" className="col-start-1 row-start-1">
            <Result {...chosen} latestYear={latestYear} money={money} />
          </div>
        </div>

        <figure ref={figure} className="mt-5 min-w-0">
          <div className="min-h-[18.5rem] sm:min-h-[21rem]">
            {hasBeenSeen && (
              <Suspense fallback={null}>
                <LazyWageChart points={chosen.points} country={country} payLabel="Their pay" />
              </Suspense>
            )}
          </div>
          <figcaption className="mt-3 text-sm text-muted">Example pay. Prices: {COUNTRIES[country].cpiSource}.</figcaption>
        </figure>
      </div>
    </section>
  );
};
