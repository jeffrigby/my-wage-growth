import React from 'react';
import { format } from 'date-fns';
import { Modal } from '../ui/Modal';
import {
  formatPercentage,
  getAnnualizedAmount,
  getCPIForDate,
  getEntryPayFrequency,
  getLatestCPI,
  getPercentageColorClass,
  getPeriodsPerYear,
  isAnnual,
} from '../../utils/inflationCalculator';
import { parseDateOnly } from '../../utils/dates';
import { formatMoney } from '../../utils/format';
import { formatEntryDate, type EntryMetrics } from '../../utils/wageSummary';
import { COUNTRIES, DATE_FORMATS, PAY_FREQUENCIES } from '../../constants';
import type { WageEntry, CPIData, TableSettings } from '../../types';

interface CalculationDetailsProps {
  onClose: () => void;
  metrics: EntryMetrics;
  cpiData: CPIData;
  calculationType: TableSettings['cpiCalculationType'];
  country: string;
}

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex justify-between gap-4">
    <dt className="text-secondary">{label}</dt>
    <dd className="text-right">{children}</dd>
  </div>
);

const Formula: React.FC<{ title?: string; result: string; color?: string; children: React.ReactNode }> = ({
  title,
  result,
  color = '',
  children,
}) => (
  <div className="rounded-lg bg-subtle p-4 text-sm tabular-nums">
    {title && <h4 className="mb-1 text-base font-medium">{title}</h4>}
    {children}
    <p className="mt-2 flex items-baseline justify-between gap-4">
      <span className="text-secondary">Result</span>
      <span className={`text-base font-semibold ${color}`}>{result}</span>
    </p>
  </div>
);

export const CalculationDetails: React.FC<CalculationDetailsProps> = ({
  onClose,
  metrics,
  cpiData,
  calculationType,
  country,
}) => {
  const { entry, previousEntry, todaysValue, previousTodaysValue, nominalChange, inflationRate, realChange } = metrics;
  const annual = isAnnual(entry);
  const pay = getAnnualizedAmount(entry);
  const latest = getLatestCPI(cpiData);
  const cpiOf = (of: WageEntry) => getCPIForDate(of.date, cpiData, isAnnual(of), calculationType);
  const entryCPI = cpiOf(entry);
  const previousCPI = previousEntry ? cpiOf(previousEntry) : null;

  const money = (amount: number) => formatMoney(amount, country, 2);
  const perYear = (amount: number) => `${money(amount)}${annual ? '' : '/yr'}`;
  const annualized = (of: WageEntry) =>
    `${money(of.amount)} × ${getPeriodsPerYear(of.payFrequency)} = ${perYear(getAnnualizedAmount(of))}`;

  const entryDate = parseDateOnly(entry.date);
  const cpiPeriod = annual
    ? `${entryDate.getFullYear()} ${calculationType === 'december' ? 'December' : 'average'}`
    : format(entryDate, DATE_FORMATS.DISPLAY_MONTH_YEAR);

  const heading = 'mb-2 font-sans font-semibold';

  return (
    <Modal isOpen onClose={onClose} title="How this was calculated">
      <div className="space-y-6 px-6 pt-4 pb-6">
        <section>
          <h3 className={heading}>Entry</h3>
          <dl className="space-y-1.5 text-sm">
            <Row label="Date">{formatEntryDate(entry)}</Row>
            <Row label="Amount">{money(entry.amount)}</Row>
            {!annual && <Row label="Pay frequency">{PAY_FREQUENCIES[getEntryPayFrequency(entry)].label}</Row>}
            {entry.label && <Row label="Label">{entry.label}</Row>}
            <Row label="Type">{annual ? 'Annual salary' : 'Paycheck'}</Row>
          </dl>
        </section>

        <section>
          <h3 className={heading}>Price index (CPI)</h3>
          <dl className="space-y-1.5 text-sm">
            <Row label={cpiPeriod}>{entryCPI?.toFixed(2) ?? 'Not available'}</Row>
            {latest && (
              <Row label={`Latest (${format(parseDateOnly(latest.date), DATE_FORMATS.DISPLAY_MONTH_YEAR)})`}>
                {latest.value.toFixed(2)}
              </Row>
            )}
          </dl>
        </section>

        {todaysValue !== null && entryCPI && latest && (
          <section>
            <h3 className={heading}>Today’s value</h3>
            <Formula result={perYear(todaysValue)}>
              {!annual && <p>{annualized(entry)}</p>}
              <p>{perYear(pay)} × ({latest.value.toFixed(2)} / {entryCPI.toFixed(2)})</p>
            </Formula>
          </section>
        )}

        {previousEntry && (
          <section className="space-y-3">
            <h3 className={heading}>Since the previous entry</h3>
            <Formula title="Gain/loss" result={formatPercentage(nominalChange)} color={getPercentageColorClass(nominalChange)}>
              {!annual && (
                <>
                  <p>Now: {annualized(entry)}</p>
                  <p>Before: {annualized(previousEntry)}</p>
                </>
              )}
              <p>
                ({perYear(pay)} − {perYear(getAnnualizedAmount(previousEntry))}) / {perYear(getAnnualizedAmount(previousEntry))}
              </p>
            </Formula>
            {entryCPI && previousCPI && (
              <Formula title="Inflation" result={formatPercentage(inflationRate)}>
                <p>({entryCPI.toFixed(2)} − {previousCPI.toFixed(2)}) / {previousCPI.toFixed(2)}</p>
              </Formula>
            )}
            {todaysValue !== null && previousTodaysValue !== null && (
              <Formula title="Real gain/loss" result={formatPercentage(realChange)} color={getPercentageColorClass(realChange)}>
                <p>({perYear(todaysValue)} − {perYear(previousTodaysValue)}) / {perYear(previousTodaysValue)}</p>
              </Formula>
            )}
          </section>
        )}

        <div className="space-y-1 border-t border-border pt-4 text-sm text-muted">
          <p>
            The consumer price index (CPI) tracks the average price of what households buy.
            Source: {COUNTRIES[country].cpiSource}.
          </p>
          {!annual && <p>Paychecks are multiplied by the number of pay periods in a year, so different pay schedules compare fairly.</p>}
        </div>
      </div>
    </Modal>
  );
};
