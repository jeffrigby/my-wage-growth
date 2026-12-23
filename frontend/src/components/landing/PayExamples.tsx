import React, { Suspense, useMemo, useRef, useState } from 'react';
import { useInView } from 'motion/react';
import { COUNTRIES, LANDING_EXAMPLE } from '../../constants';
import type { Country, CPIData } from '../../types';
import { formatMoney } from '../../utils/format';
import { getExamplePay, getLatestYear, PAY_EXAMPLES, yearlyPay } from '../../utils/landing';
import { getChartPoints, getWageSummary } from '../../utils/wageSummary';
import { LazyWageChart } from '../calculator/lazyWageChart';

/** Three made-up pay histories against real prices. The chart draws when it comes into view. */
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
        <p className="mt-6 max-w-[56ch] text-lg text-secondary">
          Each of these made-up people earned {money(oldPay)} in {fromYear}. Prices are real. Pick one to see their raises
          against what it took to keep up.
        </p>

        <div className="mt-12 grid gap-x-16 gap-y-10 lg:grid-cols-[2fr_3fr]">
          <fieldset>
            <legend className="sr-only">Example pay history</legend>
            {examples.map(({ id, name, detail, summary: { realChange } }) => (
              <label
                key={id}
                className="grid cursor-pointer grid-cols-[1fr_auto] items-baseline gap-x-6 border-l-4 border-border py-4 pl-5 pr-3 hover:bg-subtle has-checked:border-(--marigold) has-checked:bg-surface has-focus-visible:outline-2 has-focus-visible:outline-(--primary)"
              >
                <input type="radio" name="example" className="sr-only" checked={id === chosenId} onChange={() => setChosenId(id)} />
                <span className="text-xl font-semibold">{name}</span>
                <span className={`font-semibold tabular-nums ${realChange < 0 ? 'text-negative' : 'text-positive'}`}>
                  {Math.abs(realChange).toFixed(0)}% {realChange < 0 ? 'behind' : 'ahead'}
                </span>
                <span className="col-span-2 mt-1 text-secondary">{detail}</span>
              </label>
            ))}
          </fieldset>

          <figure ref={figure} className="min-h-[24rem] min-w-0">
            {hasBeenSeen && (
              <Suspense fallback={null}>
                <LazyWageChart points={chosen.points} country={country} payLabel="Their pay" />
              </Suspense>
            )}
            <figcaption className="mt-4 text-secondary" aria-live="polite">
              By {latestYear} they earned {money(chosen.summary.lastPay)}. Keeping up took {money(chosen.summary.neededPay)}.{' '}
              <span className="text-sm text-muted">Example pay. Prices: {COUNTRIES[country].cpiSource}.</span>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
};
