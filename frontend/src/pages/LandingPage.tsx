import React, { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router';
import { BlankNote } from '../components/landing/BlankNote';
import { Note } from '../components/landing/Note';
import { PayExamples } from '../components/landing/PayExamples';
import { PaySentence, type Pay } from '../components/landing/PaySentence';
import { ShrinkingMoney } from '../components/landing/ShrinkingMoney';
import { COUNTRIES, DATE_FORMATS, LANDING_EXAMPLE } from '../constants';
import { useAppDispatch, useAppSelector } from '../store';
import { selectCPIDataByCountry, selectCPIDateRangeByCountry, selectCPIError } from '../store/slices/cpiSlice';
import { openWageEntryModal } from '../store/slices/uiSlice';
import { startWithPay } from '../store/slices/wageEntriesSlice';
import { parseDateOnly } from '../utils/dates';
import { formatMoney } from '../utils/format';
import { comparePay, getPriceCurve, getVerdict } from '../utils/landing';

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
  const { currencySymbol } = COUNTRIES[country];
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

  // Only the visitor's own pay goes to the calculator, never the example, and saved entries are left alone
  const hasOwnPay = !!typed.oldPay && !!typed.newPay && !!result;
  const startLabel = hasEntries ? 'Go to my calculator' : hasOwnPay ? 'Continue with my numbers' : 'Add your pay';
  const start = () => {
    navigate('/calculator');
    if (hasEntries) return;
    if (hasOwnPay) {
      dispatch(startWithPay([
        { date: `${pay.year}-01-01`, amount: pay.oldPay },
        { date: `${latestYear}-01-01`, amount: pay.newPay },
      ]));
    } else {
      dispatch(openWageEntryModal());
    }
  };

  return (
    <>
      <title>Real Wage Growth: your raise might be a pay cut</title>

      <section aria-labelledby="hero" className="overflow-x-clip pb-20 pt-6 sm:pb-28 sm:pt-10">
        <div className="wrap">
          <h1 id="hero" className="display-xl max-w-[16ch] sm:text-nowrap sm:[&>span]:block">
            <span>Your raise might</span> <span>be a pay cut.</span>
          </h1>
          <p className="mt-6 text-lg text-secondary sm:text-xl">
            This free calculator shows what your pay is really worth after inflation. Change the numbers and see.
          </p>
          <div className="mt-4">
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

          <div className="relative mt-14 min-h-60">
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
            <button onClick={start} className="btn-primary btn-large mt-7">{startLabel}</button>
          </div>
        </div>
      </section>

      {cpiData && <ShrinkingMoney country={country} cpiData={cpiData} />}

      {cpiData && <PayExamples country={country} cpiData={cpiData} />}

      {moments && (
        <section aria-labelledby="moments" className="pb-20 sm:pb-28">
          <div className="wrap grid gap-x-16 gap-y-12 lg:grid-cols-[2fr_3fr]">
            <div>
              <h2 id="moments" className="display-lg">Know your number before you need it</h2>
              <p className="mt-6 max-w-[44ch] text-lg text-secondary">
                Worked out from the pay at the top of this page: {money(pay.oldPay)} in {pay.year} and {money(pay.newPay)} now.
              </p>
            </div>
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

      <section aria-labelledby="start" className="overflow-x-clip bg-(--marigold) py-20 text-[#06332E] sm:py-28">
        <div className="wrap grid items-center gap-x-16 gap-y-12 lg:grid-cols-2">
          <div>
            <h2 id="start" className="display-xl">Now do yours.</h2>
            <p className="mt-8 max-w-[46ch] text-lg">
              Add what you earned in two or more years, one at a time or from a spreadsheet. It’s free, there’s no account,
              and your pay never leaves this browser.
            </p>
            <button onClick={start} className="btn-large mt-8 inline-flex items-center justify-center rounded-md bg-[#06332E] text-[#EAF6F0] hover:bg-[#0C4A43]">
              {startLabel}
            </button>
            <p className="mt-10 max-w-[56ch] text-sm">
              Prices come from the US Bureau of Labor Statistics, Statistics Canada and the UK Office for National Statistics
              {dateRange && `, and run through ${format(parseDateOnly(dateRange.maxDate), DATE_FORMATS.DISPLAY_LONG_MONTH)}`}.
            </p>
          </div>
          <div className="lg:-mr-[14vw] lg:rotate-[-4deg]">
            <BlankNote curve={curve} symbol={currencySymbol} />
          </div>
        </div>
      </section>
    </>
  );
};
