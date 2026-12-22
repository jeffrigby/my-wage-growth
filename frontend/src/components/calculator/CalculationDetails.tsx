import React from 'react';
import { format } from 'date-fns';
import { Modal } from '../ui/Modal';
import { getLatestCPI, getCPIForDate, formatPercentage, getPercentageColorClass, calculateInflationRate, getAnnualizedAmount, getPeriodsPerYear, getEntryPayFrequency } from '../../utils/inflationCalculator';
import { parseDateOnly } from '../../utils/dates';
import { formatMoney } from '../../utils/format';
import { COUNTRIES, DATE_FORMATS, PAY_FREQUENCIES } from '../../constants';
import type { WageEntry, CPIData, TableSettings } from '../../types';

interface CalculationDetailsProps {
  isOpen: boolean;
  onClose: () => void;
  entry: WageEntry;
  previousEntry?: WageEntry;
  cpiData: CPIData | null;
  calculationType: TableSettings['cpiCalculationType'];
  country: string;
}

export const CalculationDetails: React.FC<CalculationDetailsProps> = ({
  isOpen,
  onClose,
  entry,
  previousEntry,
  cpiData,
  calculationType,
  country
}) => {
  if (!cpiData) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} title="How this was calculated">
        <div className="p-6">
          <p className="text-muted">CPI data is not available yet.</p>
        </div>
      </Modal>
    );
  }

  const isAnnualEntry = entry.entryType.includes('annual');
  const entryDate = parseDateOnly(entry.date);
  const entryCPI = getCPIForDate(entry.date, cpiData, isAnnualEntry, calculationType);
  const latestCPIData = getLatestCPI(cpiData);
  const countryInfo = COUNTRIES[country];

  const isPaycheckEntry = entry.entryType === 'point-in-time';
  const annualizedAmount = getAnnualizedAmount(entry);
  const periods = getPeriodsPerYear(entry.payFrequency);
  const previousAnnualized = previousEntry ? getAnnualizedAmount(previousEntry) : null;

  // Calculate today's value
  const todaysValue = entryCPI && latestCPIData
    ? annualizedAmount * (latestCPIData.value / entryCPI)
    : null;

  // Calculate growth percentages if previous entry exists
  let nominalGrowth: number | null = null;
  let realGrowth: number | null = null;
  let inflationRate: number | null = null;
  let previousCPI: number | null = null;
  let previousTodaysValue: number | null = null;

  if (previousEntry && previousAnnualized !== null) {
    const previousIsAnnual = previousEntry.entryType.includes('annual');
    previousCPI = getCPIForDate(previousEntry.date, cpiData, previousIsAnnual, calculationType);

    if (previousCPI && latestCPIData) {
      previousTodaysValue = previousAnnualized * (latestCPIData.value / previousCPI);
    }

    // Nominal growth
    nominalGrowth = ((annualizedAmount - previousAnnualized) / previousAnnualized) * 100;

    // Inflation rate between entries
    inflationRate = calculateInflationRate(
      previousEntry.date,
      entry.date,
      cpiData,
      isAnnualEntry,
      calculationType
    );

    // Real growth
    if (todaysValue && previousTodaysValue) {
      realGrowth = ((todaysValue - previousTodaysValue) / previousTodaysValue) * 100;
    }
  }

  const formatCurrency = (amount: number) => formatMoney(amount, country, 2);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="How this was calculated">
      <div className="p-6 space-y-6">
        {/* Entry */}
        <div>
          <h3 className="font-sans font-semibold mb-2">Entry</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-secondary">Date:</span>
              <span>{format(entryDate, isAnnualEntry ? DATE_FORMATS.DISPLAY_YEAR_ONLY : DATE_FORMATS.DISPLAY)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-secondary">Amount:</span>
              <span>{formatCurrency(entry.amount)}</span>
            </div>
            {isPaycheckEntry && (
              <div className="flex justify-between">
                <span className="text-secondary">Pay frequency:</span>
                <span>{PAY_FREQUENCIES[getEntryPayFrequency(entry)].label}</span>
              </div>
            )}
            {entry.label && (
              <div className="flex justify-between">
                <span className="text-secondary">Label:</span>
                <span>{entry.label}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-secondary">Type:</span>
              <span>{isPaycheckEntry ? 'Paycheck' : 'Annual salary'}</span>
            </div>
          </div>
        </div>

        {/* Price index (CPI) */}
        <div>
          <h3 className="font-sans font-semibold mb-2">Price index (CPI)</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-secondary">
                {isAnnualEntry && calculationType === 'annual-average' 
                  ? `${entryDate.getFullYear()} average:`
                  : isAnnualEntry && calculationType === 'december'
                  ? `${entryDate.getFullYear()} December:`
                  : `${format(entryDate, 'MMMM yyyy')}:`
                }
              </span>
              <span>{entryCPI ? entryCPI.toFixed(2) : 'N/A'}</span>
            </div>
            {latestCPIData && (
              <div className="flex justify-between">
                <span className="text-secondary">
                  Latest ({format(parseDateOnly(latestCPIData.date), DATE_FORMATS.DISPLAY_MONTH_YEAR)}):
                </span>
                <span>{latestCPIData.value.toFixed(2)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Today’s value */}
        {entryCPI && latestCPIData && (
          <div>
            <h3 className="font-sans font-semibold mb-2">Today’s value</h3>
            <div className="bg-subtle p-4 rounded-lg space-y-3">
              {isPaycheckEntry && (
                <div className="text-sm tabular-nums">
                  Annualized: {formatCurrency(entry.amount)} × {periods} = {formatCurrency(annualizedAmount)}/yr
                </div>
              )}
              <div className="text-sm tabular-nums">
                {formatCurrency(annualizedAmount)} × ({latestCPIData.value.toFixed(2)} / {entryCPI.toFixed(2)})
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-secondary">Result:</span>
                <span className="text-lg font-semibold">
                  {todaysValue ? formatCurrency(todaysValue) : 'N/A'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Since the previous entry */}
        {previousEntry && previousAnnualized !== null && (
          <div>
            <h3 className="font-sans font-semibold mb-2">Since the previous entry</h3>
            <div className="space-y-3">
              {/* Nominal Growth */}
              <div className="bg-subtle p-4 rounded-lg">
                <h4 className="font-medium mb-2">Gain/loss</h4>
                {isPaycheckEntry && (
                  <div className="text-sm tabular-nums mb-2 space-y-1">
                    <div>Annualized: {formatCurrency(entry.amount)} × {periods} = {formatCurrency(annualizedAmount)}/yr</div>
                    <div>Previous: {formatCurrency(previousEntry.amount)} × {getPeriodsPerYear(previousEntry.payFrequency)} = {formatCurrency(previousAnnualized)}/yr</div>
                  </div>
                )}
                <div className="text-sm tabular-nums mb-2">
                  ({formatCurrency(annualizedAmount)}{isPaycheckEntry ? '/yr' : ''} - {formatCurrency(previousAnnualized)}{isPaycheckEntry ? '/yr' : ''}) / {formatCurrency(previousAnnualized)}{isPaycheckEntry ? '/yr' : ''} × 100
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-secondary">Result:</span>
                  <span className={`font-semibold ${getPercentageColorClass(nominalGrowth)}`}>
                    {formatPercentage(nominalGrowth)}
                  </span>
                </div>
              </div>

              {/* Inflation Rate */}
              {entryCPI && previousCPI && (
                <div className="bg-subtle p-4 rounded-lg">
                  <h4 className="font-medium mb-2">Inflation</h4>
                  <div className="text-sm tabular-nums mb-2">
                    ({entryCPI.toFixed(2)} - {previousCPI.toFixed(2)}) / {previousCPI.toFixed(2)} × 100
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-secondary">Result:</span>
                    <span className="font-semibold text-secondary">
                      {formatPercentage(inflationRate)}
                    </span>
                  </div>
                </div>
              )}

              {/* Real Growth */}
              {todaysValue && previousTodaysValue && (
                <div className="bg-subtle p-4 rounded-lg">
                  <h4 className="font-medium mb-2">Real gain/loss</h4>
                  <div className="text-sm tabular-nums mb-2">
                    ({formatCurrency(todaysValue)}{isPaycheckEntry ? '/yr' : ''} - {formatCurrency(previousTodaysValue)}{isPaycheckEntry ? '/yr' : ''}) / {formatCurrency(previousTodaysValue)}{isPaycheckEntry ? '/yr' : ''} × 100
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-secondary">Result:</span>
                    <span className={`font-semibold ${getPercentageColorClass(realGrowth)}`}>
                      {formatPercentage(realGrowth)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="space-y-1 border-t border-border pt-4 text-sm text-muted">
          <p>The consumer price index (CPI) tracks the average price of what households buy. Source: {countryInfo.cpiSource}.</p>
          {isPaycheckEntry && <p>Paychecks are multiplied by the number of pay periods in a year, so different pay schedules compare fairly.</p>}
        </div>
      </div>
    </Modal>
  );
};
