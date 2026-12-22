import React from 'react';
import { format } from 'date-fns';
import { Modal } from '../ui/Modal';
import { getLatestCPI, getCPIForDate, formatPercentage, getPercentageColorClass, calculateInflationRate, getAnnualizedAmount, getPeriodsPerYear, getEntryPayFrequency } from '../../utils/inflationCalculator';
import { parseDateOnly } from '../../utils/dates';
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
      <Modal isOpen={isOpen} onClose={onClose} title="Calculation Details">
        <div className="p-6">
          <p className="text-muted">CPI data is not available yet.</p>
        </div>
      </Modal>
    );
  }

  const isAnnualEntry = entry.entryType.includes('annual');
  const entryDate = parseDateOnly(entry.date);
  const entryCPI = getCPIForDate(entryDate, cpiData, isAnnualEntry, calculationType);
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
    previousCPI = getCPIForDate(parseDateOnly(previousEntry.date), cpiData, previousIsAnnual, calculationType);

    if (previousCPI && latestCPIData) {
      previousTodaysValue = previousAnnualized * (latestCPIData.value / previousCPI);
    }

    // Nominal growth
    nominalGrowth = ((annualizedAmount - previousAnnualized) / previousAnnualized) * 100;

    // Inflation rate between entries
    inflationRate = calculateInflationRate(
      parseDateOnly(previousEntry.date),
      entryDate,
      cpiData,
      isAnnualEntry,
      calculationType
    );

    // Real growth
    if (todaysValue && previousTodaysValue) {
      realGrowth = ((todaysValue - previousTodaysValue) / previousTodaysValue) * 100;
    }
  }

  const formatCurrency = (amount: number) => {
    const formatted = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
    return `${countryInfo.currencySymbol}${formatted}`;
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Calculation Details">
      <div className="p-6 space-y-6">
        {/* Entry Information */}
        <div>
          <h3 className="text-sm font-semibold text-muted mb-3">Entry Information</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-secondary">Date:</span>
              <span>{format(entryDate, DATE_FORMATS.DISPLAY)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-secondary">Amount:</span>
              <span>{formatCurrency(entry.amount)}</span>
            </div>
            {isPaycheckEntry && (
              <div className="flex justify-between">
                <span className="text-secondary">Pay Frequency:</span>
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
              <span className="text-secondary">Entry Type:</span>
              <span className="capitalize">{entry.entryType.replace('-', ' ')}</span>
            </div>
          </div>
        </div>

        {/* CPI Values */}
        <div>
          <h3 className="text-sm font-semibold text-muted mb-3">CPI Values</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-secondary">
                {isAnnualEntry && calculationType === 'annual-average' 
                  ? `${entryDate.getFullYear()} Annual Average CPI:`
                  : isAnnualEntry && calculationType === 'december'
                  ? `${entryDate.getFullYear()} December CPI:`
                  : `${format(entryDate, 'MMMM yyyy')} CPI:`
                }
              </span>
              <span>{entryCPI ? entryCPI.toFixed(2) : 'N/A'}</span>
            </div>
            {latestCPIData && (
              <div className="flex justify-between">
                <span className="text-secondary">
                  Latest CPI ({format(parseDateOnly(latestCPIData.date), 'MMM yyyy')}):
                </span>
                <span>{latestCPIData.value.toFixed(2)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Today's Value Calculation */}
        {entryCPI && latestCPIData && (
          <div>
            <h3 className="text-sm font-semibold text-muted mb-3">Today's Value Calculation</h3>
            <div className="bg-surface-secondary p-4 rounded-lg space-y-3">
              {isPaycheckEntry && (
                <div className="text-sm font-mono">
                  Annualized: {formatCurrency(entry.amount)} × {periods} = {formatCurrency(annualizedAmount)}/yr
                </div>
              )}
              <div className="text-sm font-mono">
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

        {/* Growth Calculations */}
        {previousEntry && previousAnnualized !== null && (
          <div>
            <h3 className="text-sm font-semibold text-muted mb-3">Growth Calculations</h3>
            <div className="space-y-3">
              {/* Nominal Growth */}
              <div className="bg-surface-secondary p-4 rounded-lg">
                <h4 className="text-xs font-medium text-muted mb-2">Change (Nominal Growth)</h4>
                {isPaycheckEntry && (
                  <div className="text-sm font-mono mb-2 space-y-1">
                    <div>Annualized: {formatCurrency(entry.amount)} × {periods} = {formatCurrency(annualizedAmount)}/yr</div>
                    <div>Previous: {formatCurrency(previousEntry.amount)} × {getPeriodsPerYear(previousEntry.payFrequency)} = {formatCurrency(previousAnnualized)}/yr</div>
                  </div>
                )}
                <div className="text-sm font-mono mb-2">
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
                <div className="bg-surface-secondary p-4 rounded-lg">
                  <h4 className="text-xs font-medium text-muted mb-2">Inflation (CPI Change)</h4>
                  <div className="text-sm font-mono mb-2">
                    ({entryCPI.toFixed(2)} - {previousCPI.toFixed(2)}) / {previousCPI.toFixed(2)} × 100
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-secondary">Result:</span>
                    <span className="font-semibold text-[var(--text-secondary)]">
                      {formatPercentage(inflationRate)}
                    </span>
                  </div>
                </div>
              )}

              {/* Real Growth */}
              {todaysValue && previousTodaysValue && (
                <div className="bg-surface-secondary p-4 rounded-lg">
                  <h4 className="text-xs font-medium text-muted mb-2">Real Growth (Buying Power Change)</h4>
                  <div className="text-sm font-mono mb-2">
                    ({formatCurrency(todaysValue)}{isPaycheckEntry ? '/yr' : ''} - {formatCurrency(previousTodaysValue)}{isPaycheckEntry ? '/yr' : ''}) / {formatCurrency(previousTodaysValue)}{isPaycheckEntry ? '/yr' : ''} × 100
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-secondary">Result:</span>
                    <span className={`font-semibold ${getPercentageColorClass(realGrowth)}`}>
                      {formatPercentage(realGrowth)}
                    </span>
                  </div>
                  <div className="text-xs text-secondary mt-2 pt-2 border-t border-border">
                    {realGrowth !== null && realGrowth > 0 ? (
                      <span className="text-green-600 dark:text-green-400">Your buying power increased</span>
                    ) : realGrowth !== null && realGrowth < 0 ? (
                      <span className="text-red-600 dark:text-red-400">Your buying power decreased</span>
                    ) : (
                      <span>Your buying power stayed the same</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Info Section */}
        <div className="border-t border-border pt-4">
          <div className="flex items-start space-x-2">
            <i className="fas fa-info-circle text-accent mt-0.5 text-sm"></i>
            <div className="text-xs text-secondary space-y-1">
              <p>
                <strong>CPI (Consumer Price Index)</strong> measures the average change in prices 
                over time that consumers pay for goods and services.
              </p>
              <p>
                Data source: {countryInfo.cpiSource}
              </p>
              {isAnnualEntry && calculationType === 'annual-average' && (
                <p>
                  Annual average CPI is calculated by averaging all 12 monthly CPI values for the year.
                </p>
              )}
              {isPaycheckEntry && (
                <p>
                  Paycheck amounts are annualized (amount × pay periods per year) before comparison, so entries with different pay frequencies can be compared fairly.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};