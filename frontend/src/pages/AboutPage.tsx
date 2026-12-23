import React from 'react';
import { Link } from 'react-router';
import { COUNTRIES } from '../constants';
import { useAppSelector } from '../store';
import { selectCPIDataByCountry } from '../store/slices/cpiSlice';
import { formatMoney } from '../utils/format';
import { getAnnualAverageCPI } from '../utils/inflationCalculator';
import { comparePay } from '../utils/landing';
import { describePeriod } from '../utils/wageSummary';

const EXAMPLE = { year: 2020, oldPay: 50000, newPay: 60000 };

export const AboutPage: React.FC = () => {
  const country = useAppSelector(state => state.wageEntries.country);
  const cpiData = useAppSelector(state => selectCPIDataByCountry(state, country));
  const example = comparePay(EXAMPLE.oldPay, EXAMPLE.year, EXAMPLE.newPay, cpiData);
  const money = (amount: number) => formatMoney(amount, country);
  const latestYear = example ? describePeriod(example.last) : '';

  return (
  <article className="prose-page">
    <title>About | Real Wage Growth</title>
    <h1>A raise only counts if it beats prices</h1>
    <p className="mt-4">
      Your pay can go up every year and still buy less. This calculator compares what you earned with what
      you would have needed to earn to keep up with inflation, and shows you the difference.
    </p>

    {example && (
      <>
        <h2>An example</h2>
        <p>
          Say you earned {money(EXAMPLE.oldPay)} in {EXAMPLE.year} and {money(EXAMPLE.newPay)} in {latestYear}. That is
          a {((EXAMPLE.newPay / EXAMPLE.oldPay - 1) * 100).toFixed(0)}% raise. Prices
          rose about {((example.neededPay / EXAMPLE.oldPay - 1) * 100).toFixed(0)}% over the same years, so you needed{' '}
          {money(example.neededPay)} to buy the same things.
          Your {money(EXAMPLE.newPay)} bought about {Math.abs(example.realChange).toFixed(0)}% {example.realChange < 0 ? 'less' : 'more'} than
          your {money(EXAMPLE.oldPay)} did.
        </p>
      </>
    )}

    <h2>How it works</h2>
    <p>
      Every month, each country’s statistics office publishes a consumer price index (CPI), which tracks the
      average price of what households buy. Dividing one period’s index by another’s shows how much prices moved:
    </p>
    {example && cpiData && (
      <p className="my-5 rounded-md bg-subtle px-5 py-4 text-ink tabular-nums">
        {money(EXAMPLE.oldPay)} × ({getAnnualAverageCPI(Number(latestYear), cpiData)?.toFixed(1)} in {latestYear} ÷{' '}
        {getAnnualAverageCPI(EXAMPLE.year, cpiData)?.toFixed(1)} in {EXAMPLE.year}) = {money(example.neededPay)}
      </p>
    )}
    <p>
      Yearly entries use the average index for that year, or December’s if you change the setting. Paychecks use the
      index for their own month, and are converted to yearly pay so different pay schedules compare fairly.
    </p>

    <h2>Where the prices come from</h2>
    <dl>
      {Object.values(COUNTRIES).map(({ code, name, cpiSource, cpiDescription }) => (
        <React.Fragment key={code}>
          <dt>{name}</dt>
          <dd>{cpiSource}. {cpiDescription}.</dd>
        </React.Fragment>
      ))}
    </dl>
    <p>The data is checked every weekday. New figures usually come out once a month.</p>

    <h2>What to keep in mind</h2>
    <dl>
      <dt>Enter pay before tax</dt>
      <dd>
        Tax rules change over time, which would blur the comparison.{' '}
        <Link to="/help/pre-tax" className="link">Where to find your pre-tax pay</Link>
      </dd>
      <dt>Your own inflation may differ</dt>
      <dd>The index covers an average household. If your rent rose faster than most, your real change is worse than shown.</dd>
      <dt>Your entries stay with you</dt>
      <dd>They are saved in this browser only. Clearing your browser data deletes them.</dd>
    </dl>

    <Link to="/calculator" className="btn-primary mt-4">Check your pay</Link>
  </article>
  );
};
