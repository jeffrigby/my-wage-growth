import React from 'react';
import { Link } from 'react-router';
import { COUNTRIES } from '../constants';

export const AboutPage: React.FC = () => (
  <article className="prose-page">
    <title>About | Real Wage Growth</title>
    <h1>A raise only counts if it beats prices</h1>
    <p className="mt-4">
      Your pay can go up every year and still buy less. This calculator compares what you earned with what
      you would have needed to earn to keep up with inflation, and shows you the difference.
    </p>

    <h2>An example</h2>
    <p>
      Say you earned $50,000 in 2020 and $55,000 in 2024. That is a 10% raise. Prices in the US rose about 21% over
      the same years, so you needed $60,607 to buy the same things. Your $55,000 bought about 9% less than your
      $50,000 did.
    </p>

    <h2>How it works</h2>
    <p>
      Every month, each country’s statistics office publishes a consumer price index (CPI), which tracks the
      average price of what households buy. Dividing one period’s index by another’s shows how much prices moved:
    </p>
    <p className="my-5 rounded-md bg-subtle px-5 py-4 text-ink tabular-nums">
      $50,000 × (313.7 in 2024 ÷ 258.8 in 2020) = $60,607
    </p>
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

    <Link to="/" className="btn-primary mt-4">Check your pay</Link>
  </article>
);
