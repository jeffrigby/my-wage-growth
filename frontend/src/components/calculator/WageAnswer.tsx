import React, { lazy, Suspense, useEffect, useMemo } from 'react';
import { useAppDispatch, useAppSelector } from '../../store';
import { openWageEntryModal } from '../../store/slices/uiSlice';
import { loadSampleData } from '../../store/slices/wageEntriesSlice';
import { selectCPIDataByCountry, selectCPIDateRangeByCountry } from '../../store/slices/cpiSlice';
import { SAMPLE_DATA } from '../../constants';
import type { WageEntry } from '../../types';
import { formatMoney } from '../../utils/format';
import {
  describePeriod,
  getChartPoints,
  getEntryMetrics,
  getExplanation,
  getHeadline,
  getSinceThen,
  getWageSummary,
} from '../../utils/wageSummary';

// Recharts is large, so the page can render its text before the chart code arrives
// Without the catch, a failed download would take the whole page down
const loadChart = () => import('./WageChart').catch(() => ({
  default: () => <p className="text-muted">The chart didn’t load. Reload the page to see it.</p>,
}));
const WageChart = lazy(loadChart);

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

  const isExample = entries.length === 0;
  const sample = SAMPLE_DATA[country];

  const charted = useMemo<WageEntry[]>(
    () => isExample
      ? sample.map(({ date, amount }) => ({ id: date, date, amount, entryType: 'annual-simple', createdAt: '' }))
      : entries,
    [isExample, sample, entries]
  );
  const points = useMemo(
    () => (cpiData ? getChartPoints(charted, cpiData, calculationType) : []),
    [charted, cpiData, calculationType]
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
    headline = 'Add one more entry to see if your pay kept up.';
    body = todaysValue
      ? `Your ${describePeriod(only)} pay is worth ${money(todaysValue)} a year in today’s money.`
      : 'Your pay needs a second date to compare with.';
  } else if (!isExample) {
    body = dateRange
      ? `Price data for this country starts in ${dateRange.minYear}, after your first entry. Remove earlier entries or switch country to see your results.`
      : 'Your results appear here once inflation data has loaded.';
  }

  const [from, to] = [sample[0], sample[sample.length - 1]];

  return (
    <section aria-labelledby="answer">
      <h1 id="answer" className="max-w-[24ch] text-[2rem] sm:text-5xl sm:leading-[1.08] tracking-[-0.02em]">
        {headline}
      </h1>
      <p className="mt-4 max-w-[62ch] text-lg text-secondary">{body}</p>
      {aside && <p className="mt-1 max-w-[62ch] text-muted">{aside}</p>}

      {isExample && (
        <div className="mt-6 flex flex-wrap gap-3">
          <button onClick={() => dispatch(openWageEntryModal())} className="btn-primary">Add your pay</button>
          <button onClick={() => dispatch(loadSampleData([...sample]))} className="btn-secondary">Try sample data</button>
        </div>
      )}

      {entries.length !== 1 && (points.length > 0 || !cpiData) && (
        <figure className="mt-8 min-h-[17.5rem] sm:min-h-[21rem]" aria-label={summary ? `Chart: ${headline}` : 'Example chart'}>
          {points.length > 0 && (
            <Suspense fallback={null}>
              <WageChart points={points} country={country} />
              <figcaption className="mt-3 text-sm text-muted">
                {isExample
                  ? `Example: a ${money(from.amount)} salary in ${from.date.slice(0, 4)}, raised each year to ${money(to.amount)} in ${to.date.slice(0, 4)}.`
                  : 'Pay per year before tax. The chart assumes your pay stayed the same between entries.'}
              </figcaption>
            </Suspense>
          )}
        </figure>
      )}
    </section>
  );
};
