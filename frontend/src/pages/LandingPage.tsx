import React, { Suspense, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router';
import { LazyWageChart } from '../components/calculator/lazyWageChart';
import { Note } from '../components/landing/Note';
import { PaySentence, type Pay } from '../components/landing/PaySentence';
import { ShrinkingMoney } from '../components/landing/ShrinkingMoney';
import { COUNTRIES, DATE_FORMATS, LANDING_EXAMPLE, SAMPLE_DATA } from '../constants';
import { useAppDispatch, useAppSelector } from '../store';
import { selectCPIDataByCountry, selectCPIDateRangeByCountry, selectCPIError } from '../store/slices/cpiSlice';
import { openWageEntryModal } from '../store/slices/uiSlice';
import { startWithPay } from '../store/slices/wageEntriesSlice';
import { parseDateOnly } from '../utils/dates';
import { formatMoney } from '../utils/format';
import { comparePay, getPriceCurve, getVerdict, yearlyPay } from '../utils/landing';
import { getChartPoints } from '../utils/wageSummary';

const PLAIN_CURVE: number[] = [];

export const LandingPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const country = useAppSelector(state => state.wageEntries.country);
  const hasEntries = useAppSelector(state => state.wageEntries.entries.length > 0);
  const cpiData = useAppSelector(state => selectCPIDataByCountry(state, country));
  const dateRange = useAppSelector(state => selectCPIDateRangeByCountry(state, country));

  const hasFailed = useAppSelector(state => selectCPIError(state, country)) !== null;

  // What the visitor typed. Anything untouched follows the country's example.
  const [typed, setTyped] = useState<Partial<Pay>>({});
  const pay: Pay = { ...LANDING_EXAMPLE[country], ...typed };
  const latestYear = dateRange?.maxYear ?? new Date().getFullYear();

  // Without prices the note still prints, in a plain pattern
  const curve = useMemo(
    () => (cpiData ? getPriceCurve(pay.year, cpiData) : hasFailed ? PLAIN_CURVE : null),
    [cpiData, pay.year, hasFailed]
  );
  const samplePoints = useMemo(
    () => cpiData
      ? getChartPoints(SAMPLE_DATA[country].map(({ date, amount }) => yearlyPay(Number(date.slice(0, 4)), amount)), cpiData, 'annual-average')
      : [],
    [cpiData, country]
  );

  const { currencySymbol, cpiSource } = COUNTRIES[country];
  const money = (amount: number) => formatMoney(amount, country);
  const result = comparePay(pay.oldPay, pay.year, pay.newPay, cpiData);
  const verdict = result && getVerdict(result);
  const gap = result ? result.lastPay - result.neededPay : 0;

  const moments = result && [
    {
      when: 'Asking for a raise',
      figure: money(result.neededPay),
      text: `This only gets you back to what you had in ${pay.year}. ${gap < 0
        ? 'A real raise starts above it.'
        : 'You’re already past it, so the next raise can be a real one.'}`,
    },
    {
      when: 'Weighing an offer',
      figure: money((pay.newPay * pay.oldPay) / result.neededPay),
      text: `An offer of ${money(pay.newPay)} today buys what this did in ${pay.year}. Compare offers by what they buy.`,
    },
    {
      when: 'Looking back',
      figure: `${((result.neededPay / pay.oldPay - 1) * 100).toFixed(0)}%`,
      text: `How much prices rose from ${pay.year} to ${latestYear}. Add each year’s pay to see which raises beat them.`,
    },
  ];

  const openCalculator = () => {
    if (!hasEntries && result) {
      dispatch(startWithPay([
        { date: `${pay.year}-01-01`, amount: pay.oldPay },
        { date: `${latestYear}-01-01`, amount: pay.newPay },
      ]));
    }
    navigate('/calculator');
  };

  const addPay = () => {
    navigate('/calculator');
    if (!hasEntries) dispatch(openWageEntryModal());
  };

  return (
    <>
      <title>Real Wage Growth: your raise might be a pay cut</title>

      <section aria-labelledby="hero" className="overflow-x-clip pb-20 pt-6 sm:pb-28 sm:pt-10">
        <div className="wrap">
          <h1 id="hero" className="display-xl max-w-[16ch] sm:text-nowrap sm:[&>span]:block">
            <span>Your raise might</span> <span>be a pay cut.</span>
          </h1>
          <div className="mt-8">
            <PaySentence pay={pay} symbol={currencySymbol} latestYear={latestYear} onChange={change => setTyped({ ...typed, ...change })} />
          </div>

          <div className="mt-6 pr-[4%]">
            <Note
              ratio={result ? result.lastPay / result.neededPay : null}
              curve={curve}
              pay={pay.newPay ? money(pay.newPay) : ''}
              lost={money(Math.abs(gap))}
              breakEven={money(result?.neededPay ?? 0)}
            />
          </div>

          <div className="mt-14 min-h-60">
            <div aria-live="polite">
              {result && verdict ? (
                <>
                  <p className="display-lg">
                    <span className="block">{verdict[0]}</span>
                    <span className={`block ${result.realChange < -0.5 ? 'text-negative' : result.realChange > 0.5 ? 'text-positive' : ''}`}>{verdict[1]}</span>
                  </p>
                  <p className="mt-4 text-lg text-secondary">
                    Keeping up with prices since {pay.year} took {money(result.neededPay)}. You’re{' '}
                    {money(Math.abs(gap))} a year {gap < 0 ? 'short' : 'ahead'}.
                  </p>
                </>
              ) : (cpiData || hasFailed) && (
                <p className="text-lg text-secondary">
                  {cpiData
                    ? 'Fill in both amounts to see what your raise was worth.'
                    : 'Your result appears here once inflation data has loaded.'}
                </p>
              )}
            </div>
            <button onClick={openCalculator} className="btn-primary btn-large mt-7">
              {hasEntries ? 'Open your pay history' : 'See it year by year'}
            </button>
          </div>
        </div>
      </section>

      {cpiData && <ShrinkingMoney country={country} cpiData={cpiData} />}

      {moments && (
        <section aria-labelledby="moments" className="py-20 sm:py-28">
          <div className="wrap grid gap-x-16 gap-y-12 lg:grid-cols-[2fr_3fr]">
            <h2 id="moments" className="display-lg">Know your number before you need it</h2>
            {/* Set like a payslip: what it is on the left, the amount on the right */}
            <dl className="border-t-2 border-ink">
              {moments.map(({ when, figure, text }) => (
                <div key={when} className="grid items-baseline gap-x-8 gap-y-1 border-b border-border py-6 sm:grid-cols-[1fr_auto]">
                  <dt className="text-xl font-semibold">{when}</dt>
                  <dd className="font-display text-3xl font-bold tracking-tight sm:text-right sm:text-4xl">{figure}</dd>
                  <dd className="max-w-[52ch] text-lg text-secondary">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      )}

      {samplePoints.length > 0 && (
        <section aria-labelledby="chart" className="pb-20 sm:pb-28">
          <div className="wrap grid items-center gap-x-16 gap-y-8 lg:grid-cols-[2fr_3fr]">
            <div>
              <h2 id="chart" className="display-lg">Every raise, against every price rise</h2>
              <p className="mt-6 max-w-[48ch] text-lg text-secondary">
                Add your pay by year or by paycheck, or import a spreadsheet. The chart shows when you pulled ahead of
                prices, when you fell behind, and by how much.
              </p>
            </div>
            <figure className="min-h-[21rem] min-w-0">
              <Suspense fallback={null}>
                <LazyWageChart points={samplePoints} country={country} />
              </Suspense>
              <figcaption className="mt-3 text-sm text-muted">Example pay from {SAMPLE_DATA[country][0].date.slice(0, 4)}. Prices: {cpiSource}.</figcaption>
            </figure>
          </div>
        </section>
      )}

      <section aria-labelledby="start" className="bg-(--marigold) py-20 text-[#06332E] sm:py-28">
        <div className="wrap">
          <h2 id="start" className="display-xl max-w-[15ch]">Find out what you really earn.</h2>
          <div className="mt-10 grid items-end gap-x-16 gap-y-8 md:grid-cols-[1fr_auto]">
            <p className="max-w-[60ch] text-lg">
              Free, with no account. Your pay never leaves this browser. Prices come from the US Bureau of Labor
              Statistics, Statistics Canada and the UK Office for National Statistics
              {dateRange && `, and run through ${format(parseDateOnly(dateRange.maxDate), DATE_FORMATS.DISPLAY_LONG_MONTH)}`}.
            </p>
            <button onClick={addPay} className="btn-large inline-flex items-center justify-center rounded-md bg-[#06332E] text-[#EAF6F0] hover:bg-[#0C4A43]">
              {hasEntries ? 'Open your pay history' : 'Add your pay'}
            </button>
          </div>
        </div>
      </section>
    </>
  );
};
