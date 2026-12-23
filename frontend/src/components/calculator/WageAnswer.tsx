import React, { Suspense, useEffect, useMemo } from 'react';
import { useAppDispatch, useAppSelector } from '../../store';
import { openWageEntryModal } from '../../store/slices/uiSlice';
import { selectCPIDataByCountry, selectCPIDateRangeByCountry } from '../../store/slices/cpiSlice';
import { formatMoney } from '../../utils/format';
import { isAnnual } from '../../utils/inflationCalculator';
import { LazyWageChart, loadChart } from './lazyWageChart';
import {
  describePeriod,
  getChartPoints,
  getEntryMetrics,
  getExplanation,
  getHeadline,
  getSinceThen,
  getWageSummary,
} from '../../utils/wageSummary';

/** The page's opening: the answer in words, then the chart behind it. */
export const WageAnswer: React.FC = () => {
  const dispatch = useAppDispatch();
  const entries = useAppSelector(state => state.wageEntries.entries);
  const country = useAppSelector(state => state.wageEntries.country);
  const calculationType = useAppSelector(state => state.wageEntries.tableSettings.cpiCalculationType);
  const cpiData = useAppSelector(state => selectCPIDataByCountry(state, country));
  const dateRange = useAppSelector(state => selectCPIDateRangeByCountry(state, country));

  // Fetch the chart code alongside the CPI data instead of after it
  useEffect(() => {
    void loadChart();
  }, []);

  const isEmpty = entries.length === 0;
  const points = useMemo(
    () => (cpiData ? getChartPoints(entries, cpiData, calculationType) : []),
    [entries, cpiData, calculationType]
  );

  const money = (amount: number) => formatMoney(amount, country);
  const summary = getWageSummary(entries, cpiData, calculationType);

  let headline = 'Is your salary keeping up?';
  let body = 'Add what you earned in two or more years. You’ll see whether your raises beat rising prices, and by how much.';
  let aside: string | null = null;

  if (summary) {
    headline = getHeadline(summary);
    body = getExplanation(summary, money);
    aside = getSinceThen(summary, money);
  } else if (entries.length === 1) {
    const [only] = entries;
    const { todaysValue } = getEntryMetrics(entries, cpiData, calculationType)[0];
    headline = `Add one more ${isAnnual(only) ? 'year' : 'paycheck'} to see if your pay kept up.`;
    body = todaysValue
      ? `Your ${describePeriod(only)} pay is worth ${money(todaysValue)} a year in today’s money.`
      : 'Your pay needs a second date to compare with.';
  } else if (!isEmpty) {
    body = dateRange
      ? `Price data for this country starts in ${dateRange.minYear}, after your first entry. Remove earlier entries or switch country to see your results.`
      : 'Your results appear here once inflation data has loaded.';
  }

  return (
    <section aria-labelledby="answer">
      <h1 id="answer" className="max-w-[24ch] text-[2rem] sm:text-5xl sm:leading-[1.08] tracking-[-0.02em]">
        {headline}
      </h1>
      <p className="mt-4 max-w-[62ch] text-lg text-secondary">{body}</p>
      {aside && <p className="mt-1 max-w-[62ch] text-muted">{aside}</p>}

      {isEmpty && (
        <button onClick={() => dispatch(openWageEntryModal())} className="btn-primary mt-6">Add your pay</button>
      )}

      {entries.length > 1 && (points.length > 0 || !cpiData) && (
        <figure className="mt-8 min-h-[17.5rem] sm:min-h-[21rem]" aria-label={`Chart: ${headline}`}>
          {points.length > 0 && (
            <Suspense fallback={null}>
              <LazyWageChart points={points} country={country} />
              <figcaption className="mt-3 text-sm text-muted">
                Pay per year before tax. The chart assumes your pay stayed the same between entries.
              </figcaption>
            </Suspense>
          )}
        </figure>
      )}
    </section>
  );
};
