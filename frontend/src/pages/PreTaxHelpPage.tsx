import React from 'react';
import { Link } from 'react-router';
import { useAppSelector } from '../store';
import { COUNTRIES } from '../constants';
import type { Country } from '../types';

interface Source {
  name: string;
  where: string;
  note: string;
}

const CONTRACT: Source = {
  name: 'Employment contract or offer letter',
  where: 'Your stated annual salary',
  note: 'This is base salary only. Add bonuses and other pay yourself.',
};

const SOURCES: Record<Country, { yearly: Source[]; paycheck: Source }> = {
  US: {
    yearly: [
      {
        name: 'W-2',
        where: '“Gross Pay” if it’s printed, otherwise Box 5',
        note: 'Many payroll companies print a Gross Pay line beside or below the boxes. It is the best figure, because it includes everything. Box 5 (Medicare wages) includes your 401(k) contributions but usually leaves out health premiums and HSA contributions, so it can drop in a year when your pay went up. Boxes 1 and 3 leave out more.',
      },
      {
        name: 'Form 1040',
        where: 'Line 1a, wages from your W-2s',
        note: 'Use this only if you have lost your W-2. It leaves out 401(k) contributions, and a joint return includes your spouse’s pay.',
      },
    ],
    paycheck: {
      name: 'Pay stub',
      where: '“Gross pay” or “Total earnings”',
      note: 'This is the figure before taxes, 401(k) and health insurance come out.',
    },
  },
  CA: {
    yearly: [
      {
        name: 'T4 slip',
        where: 'Box 14, employment income',
        note: 'Your employer issues it by the end of February for the year before.',
      },
    ],
    paycheck: {
      name: 'Pay stub',
      where: '“Gross earnings” or “Total pay”',
      note: 'This is the figure before CPP, EI and income tax come out.',
    },
  },
  UK: {
    yearly: [
      {
        name: 'P60',
        where: '“Total for year” in the pay section',
        note: 'Your employer issues it by 31 May. It covers the tax year, which ends on 5 April.',
      },
      {
        name: 'P45, if you left a job',
        where: '“Total pay to date”',
        note: 'It shows your pay from that job up to the day you left.',
      },
    ],
    paycheck: {
      name: 'Payslip',
      where: '“Gross pay”',
      note: 'This is the figure before PAYE tax and National Insurance come out.',
    },
  },
};

const SourceList: React.FC<{ sources: Source[] }> = ({ sources }) => (
  <dl>
    {sources.map(({ name, where, note }) => (
      <React.Fragment key={name}>
        <dt>{name}: {where}</dt>
        <dd>{note}</dd>
      </React.Fragment>
    ))}
  </dl>
);

export const PreTaxHelpPage: React.FC = () => {
  const country = useAppSelector(state => state.wageEntries.country);
  const { yearly, paycheck } = SOURCES[country];

  return (
    <article className="prose-page">
      <title>Find your pre-tax pay | Real Wage Growth</title>
      <h1>Where to find your pre-tax pay</h1>
      <p className="mt-4">
        Use pay before tax, also called gross pay. Take-home pay moves when tax rules change, even if your salary
        doesn’t, so it can hide what happened to your pay.
      </p>
      <p>These are the places to look in {country === 'CA' ? 'Canada' : `the ${COUNTRIES[country].name}`}. To see another country, change it at the top of the page.</p>

      <h2>For a full year</h2>
      <SourceList sources={[...yearly, CONTRACT]} />

      <h2>For one paycheck</h2>
      <SourceList sources={[paycheck]} />

      <h2>What to count</h2>
      <p>
        Count everything your employer paid you: salary or hourly pay, overtime, bonuses, commissions, tips, and
        stock at its value when you received it.
      </p>
      <p>
        <strong>Count the same things every time.</strong> If one year includes bonuses, include them in every year.
        A good estimate is fine when you don’t have the exact figure.
      </p>
      <p>If you had more than one job, add them together, or track one job on its own.</p>

      <Link to="/calculator" className="btn-primary mt-8">Back to the calculator</Link>
    </article>
  );
};
