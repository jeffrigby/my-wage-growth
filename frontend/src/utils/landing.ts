import type { CPIData, WageEntry } from '../types';
import { getAnnualAverageCPI, getLatestCPI } from './inflationCalculator';
import { getWageSummary, type WageSummary } from './wageSummary';

/** A year's pay as an entry, for comparisons that are never saved. */
export const yearlyPay = (year: number, amount: number): WageEntry => ({
  id: String(year), date: `${year}-01-01`, amount, entryType: 'annual-simple', createdAt: '',
});

export const getLatestYear = (cpiData: CPIData): number => Number(getLatestCPI(cpiData)!.date.slice(0, 4));

/** Compare pay in one year with pay in the latest year there are prices for. */
export const comparePay = (
  oldPay: number,
  year: number,
  newPay: number,
  cpiData: CPIData | null
): WageSummary | null =>
  cpiData && oldPay > 0 && newPay > 0
    ? getWageSummary([yearlyPay(year, oldPay), yearlyPay(getLatestYear(cpiData), newPay)], cpiData, 'annual-average')
    : null;

/** "a 16%", but "an 8%", "an 11%", "an 18%" and "an 80%". */
const withArticle = (percent: number): string => {
  const digits = Math.round(percent).toLocaleString('en-US');
  const spoken = digits.split(',')[0];
  return `${spoken.startsWith('8') || spoken === '11' || spoken === '18' ? 'An' : 'A'} ${digits}%`;
};

/** Changes this small round to 0% */
const isFlat = (percent: number): boolean => Math.abs(percent) < 0.5;

/** The result in two short sentences: what the pay did on paper, then what it did after prices. */
export const getVerdict = ({ first, lastPay, realChange }: WageSummary): [paper: string, real: string] => {
  const raise = (lastPay / first.amount - 1) * 100;

  if (raise <= -0.5) {
    const size = Math.round(Math.abs(realChange));
    return [
      `Your pay fell ${Math.round(-raise)}%.`,
      isFlat(realChange) ? 'It buys about the same.' : `It buys ${size}% ${realChange < 0 ? 'less' : 'more'}.`,
    ];
  }
  const paper = isFlat(raise) ? 'The same pay.' : `${withArticle(raise)} raise.`;
  if (isFlat(realChange)) return [paper, isFlat(raise) ? 'The same prices.' : 'Prices took all of it.'];
  return [paper, `${withArticle(Math.abs(realChange))} ${realChange < 0 ? 'pay cut.' : 'raise after prices.'}`];
};

export interface MoneyLeft {
  year: number;
  left: number; // What 100 from the first year still buys
}

/** What 100 from `fromYear` still buys, each year up to the latest. Years without prices are skipped. */
export const getMoneyLeft = (fromYear: number, cpiData: CPIData): MoneyLeft[] => {
  const base = getAnnualAverageCPI(fromYear, cpiData);
  if (!base) return [];
  const years = Array.from({ length: getLatestYear(cpiData) - fromYear + 1 }, (_, i) => fromYear + i);
  return years.flatMap(year => {
    const cpi = getAnnualAverageCPI(year, cpiData);
    return cpi ? [{ year, left: (100 * base) / cpi }] : [];
  });
};

/** The monthly price index from January of `fromYear`, scaled to run from 0 to 1. It shapes the note's engraving. */
export const getPriceCurve = (fromYear: number, cpiData: CPIData): number[] => {
  const values = Object.keys(cpiData.months)
    .filter(month => month >= `${fromYear}-01`)
    .sort()
    .map(month => cpiData.months[month]);
  const [min, max] = [Math.min(...values), Math.max(...values)];
  return values.map(value => (max > min ? (value - min) / (max - min) : 0));
};

export interface NoteShape {
  kept: number; // Share of the drawn note that is still there
  mark: number | null; // Where break-even falls on the note, when pay is ahead of prices
}

/**
 * How the note is drawn for a ratio of actual pay to the pay that keeps up.
 * Behind: the note is as wide as keeping up, less the part that was lost.
 * Ahead: the note is as wide as the pay, with break-even marked on it.
 */
export const getNoteShape = (ratio: number): NoteShape =>
  ratio < 1 ? { kept: ratio, mark: null } : { kept: 1, mark: ratio > 1.005 ? 1 / ratio : null };
