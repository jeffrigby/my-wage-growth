import { format } from 'date-fns';
import type { CPIData, TableSettings, WageEntry } from '../types';
import { DATE_FORMATS } from '../constants';
import { parseDateOnly, toDateOnly } from './dates';
import { describeYears } from './payYears';
import {
  adjustToLatestCPI,
  calculateInflationRate,
  calculatePercentageChange,
  getAnnualizedAmount,
  getCPIForDate,
  getLatestCPI,
  isAnnual,
} from './inflationCalculator';

type CalculationType = TableSettings['cpiCalculationType'];

export interface EntryMetrics {
  entry: WageEntry;
  previousEntry?: WageEntry;
  todaysValue: number | null;
  previousTodaysValue: number | null;
  nominalChange: number | null;
  inflationRate: number | null;
  realChange: number | null;
}

/** Compare each entry with the one before it. Entries must be in date order. */
export const getEntryMetrics = (
  entries: WageEntry[],
  cpiData: CPIData | null,
  calculationType: CalculationType
): EntryMetrics[] => {
  const todaysValues = entries.map(entry =>
    cpiData ? adjustToLatestCPI(getAnnualizedAmount(entry), entry.date, cpiData, isAnnual(entry), calculationType) : null
  );

  return entries.map((entry, index) => {
    const previousEntry = entries[index - 1];
    const todaysValue = todaysValues[index];
    const previousTodaysValue = todaysValues[index - 1] ?? null;

    return {
      entry,
      previousEntry,
      todaysValue,
      previousTodaysValue,
      nominalChange: previousEntry
        ? calculatePercentageChange(getAnnualizedAmount(entry), getAnnualizedAmount(previousEntry))
        : null,
      inflationRate: previousEntry && cpiData
        ? calculateInflationRate(previousEntry.date, entry.date, cpiData, isAnnual(entry), calculationType)
        : null,
      realChange: todaysValue && previousTodaysValue
        ? calculatePercentageChange(todaysValue, previousTodaysValue)
        : null,
    };
  });
};

export interface WageSummary {
  first: WageEntry;
  last: WageEntry;
  lastPay: number; // Per year
  neededPay: number; // Pay per year that would have matched the first entry's buying power
  realChange: number; // Percent
  gapToday: number; // lastPay - neededPay, in the latest month's money
  priceRiseSince: number; // Percent, from the last entry to the latest CPI month
  matchToday: number; // Pay per year with the last entry's buying power now
  isCurrentYear: boolean; // The last entry is a year whose prices are still coming in
}

/** Compare the last entry with the first. Null until there are two entries and CPI data. */
export const getWageSummary = (
  entries: WageEntry[],
  cpiData: CPIData | null,
  calculationType: CalculationType
): WageSummary | null => {
  if (entries.length < 2 || !cpiData) return null;

  const first = entries[0];
  const last = entries[entries.length - 1];
  const firstCPI = getCPIForDate(first.date, cpiData, isAnnual(first), calculationType);
  const lastCPI = getCPIForDate(last.date, cpiData, isAnnual(last), calculationType);
  const latest = getLatestCPI(cpiData);
  if (!firstCPI || !lastCPI || !latest) return null;

  const lastPay = getAnnualizedAmount(last);
  const neededPay = getAnnualizedAmount(first) * (lastCPI / firstCPI);
  const toToday = latest.value / lastCPI;

  return {
    first,
    last,
    lastPay,
    neededPay,
    realChange: (lastPay / neededPay - 1) * 100,
    gapToday: (lastPay - neededPay) * toToday,
    priceRiseSince: (toToday - 1) * 100,
    matchToday: lastPay * toToday,
    isCurrentYear: isAnnual(last) && last.date.slice(0, 4) === latest.date.slice(0, 4) && !latest.date.endsWith('-12'),
  };
};

/** Name an entry's period in a sentence: "2024", or "March 2024" for a paycheck. */
export const describePeriod = (entry: WageEntry): string =>
  format(parseDateOnly(entry.date), isAnnual(entry) ? DATE_FORMATS.DISPLAY_YEAR_ONLY : DATE_FORMATS.DISPLAY_LONG_MONTH);

/** An entry's date on its own: "2024", or "Mar 01, 2024" for a paycheck. */
export const formatEntryDate = (entry: WageEntry): string =>
  format(parseDateOnly(entry.date), isAnnual(entry) ? DATE_FORMATS.DISPLAY_YEAR_ONLY : DATE_FORMATS.DISPLAY);

/** Changes this small round to 0% and read as "about the same" */
const isFlat = (percent: number): boolean => Math.abs(percent) < 0.5;

/** The page's one-sentence answer. */
export const getHeadline = ({ first, last, realChange }: WageSummary): string => {
  const [from, to] = [describePeriod(first), describePeriod(last)];
  const amount = isFlat(realChange)
    ? 'about the same'
    : `${Math.abs(realChange).toFixed(0)}% ${realChange > 0 ? 'more' : 'less'}`;
  const link = isFlat(realChange) ? 'as' : 'than';

  return from === to
    ? `Your latest pay in ${to} bought ${amount} ${link} your first.`
    : `In ${to}, your pay bought ${amount} ${link} it did in ${from}.`;
};

/** The numbers behind the headline. */
export const getExplanation = (summary: WageSummary, money: (amount: number) => string): string => {
  const { lastPay, neededPay, realChange, gapToday, isCurrentYear } = summary;
  const start = `You earned ${money(lastPay)} a year. Keeping up with prices took ${money(neededPay)}`;

  return isFlat(realChange)
    ? `${start}, almost exactly what you earned.`
    : `${start}, so you were ${money(Math.abs(lastPay - neededPay))} a year ${realChange > 0 ? 'ahead' : 'behind'}.${isCurrentYear ? '' : ` In today’s money that is ${money(Math.abs(gapToday))}.`}`;
};

/** What prices have done since the last entry, or null when there is nothing to add. */
export const getSinceThen = (summary: WageSummary, money: (amount: number) => string): string | null =>
  summary.priceRiseSince < 0.5 || summary.isCurrentYear
    ? null
    : `Prices have risen another ${summary.priceRiseSince.toFixed(1)}% since then. Matching that pay now takes ${money(summary.matchToday)}.`;

/** The years prices outran pay, for three or more yearly entries. Null when there is nothing to say. */
export const getHardYears = (metrics: EntryMetrics[]): string | null => {
  const compared = metrics.filter(m => m.realChange !== null);
  if (compared.length < 2 || !compared.every(m => isAnnual(m.entry))) return null;

  const behind = compared.filter(m => m.realChange! < 0 && !isFlat(m.realChange!));
  if (behind.length === 0) return 'Your pay kept up with prices the whole way.';

  const yearOf = (m: EntryMetrics) => parseDateOnly(m.entry.date).getFullYear();
  const worst = behind.reduce((a, b) => (b.realChange! < a.realChange! ? b : a));
  const loss = `${Math.abs(worst.realChange!).toFixed(1)}% of its buying power`;
  return behind.length === 1
    ? `Prices outran your pay once, in ${yearOf(worst)}, when it lost ${loss}.`
    : `Prices outran your pay in ${describeYears(behind.map(yearOf))}. The worst was ${yearOf(worst)}, when it lost ${loss}.`;
};

export interface ChartPoint {
  time: number;
  pay: number;
  needed: number;
  ahead: [number, number];
  behind: [number, number];
  isEntry: boolean;
}

/**
 * Pay against the pay needed to match the first entry's buying power, month by month.
 * Pay holds steady between entries and jumps at each one, so a jump is two points
 * at the same time.
 */
export const getChartPoints = (
  entries: WageEntry[],
  cpiData: CPIData,
  calculationType: CalculationType
): ChartPoint[] => {
  const first = entries[0];
  const last = entries[entries.length - 1];
  const latest = getLatestCPI(cpiData);
  if (entries.length < 2 || !latest) return [];

  const baseCPI = getCPIForDate(first.date, cpiData, isAnnual(first), calculationType);
  if (!baseCPI) return [];
  const basePay = getAnnualizedAmount(first);

  const point = (date: string, pay: number, isEntry = false): ChartPoint => {
    const cpi = cpiData.months[date.slice(0, 7)] ?? getCPIForDate(date, cpiData) ?? baseCPI;
    const needed = basePay * (cpi / baseCPI);
    return {
      time: parseDateOnly(date).getTime(),
      pay,
      needed,
      ahead: [needed, Math.max(pay, needed)],
      behind: [Math.min(pay, needed), needed],
      isEntry,
    };
  };

  // A year's pay covers the whole year, as far as there is CPI data for it
  const yearEnd = `${last.date.slice(0, 4)}-12-01`;
  const latestMonth = `${latest.date}-01`;
  const end = isAnnual(last) ? [last.date, yearEnd < latestMonth ? yearEnd : latestMonth].sort()[1] : last.date;

  const points: ChartPoint[] = [];
  entries.forEach((entry, index) => {
    const pay = getAnnualizedAmount(entry);
    if (index > 0) points.push(point(entry.date, points[points.length - 1].pay));
    points.push(point(entry.date, pay, true));

    const until = entries[index + 1]?.date ?? end;
    const start = parseDateOnly(entry.date);
    for (let month = 1; ; month++) {
      const date = toDateOnly(new Date(start.getFullYear(), start.getMonth() + month, 1));
      // Prices are held flat after the latest CPI month, so no points are needed there.
      // Entries take over on their own date; only the end of the chart is included.
      if (date > latestMonth || date > until || (date === until && entry !== last)) break;
      points.push(point(date, pay));
    }
  });
  return points;
};

/** Tick times: each January, thinned to at most `max`, or quarters when the range is short. */
export const getTimeTicks = (points: ChartPoint[], max: number): number[] => {
  if (points.length === 0) return [];
  const start = new Date(points[0].time);
  const end = new Date(points[points.length - 1].time);
  const months = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth();

  const years = months / 12;
  const step = months < 24 ? Math.max(1, Math.ceil(months / max)) : 12 * Math.max(1, Math.ceil(years / max));
  const ticks: number[] = [];
  for (let i = months < 24 ? start.getMonth() : 0; ; i += step) {
    const tick = new Date(start.getFullYear(), i, 1);
    if (tick > end) return ticks;
    if (tick >= start) ticks.push(tick.getTime());
  }
};

/** Two to seven round amounts that enclose the chart's values. */
export const getMoneyTicks = (points: ChartPoint[]): number[] => {
  const values = points.flatMap(p => [p.pay, p.needed]);
  const [min, max] = [Math.min(...values), Math.max(...values)];
  const rough = (max - min || max) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map(n => n * magnitude).find(size => size >= rough)!;

  const start = Math.floor(min / step);
  const count = Math.max(1, Math.ceil(max / step) - start);
  return Array.from({ length: count + 1 }, (_, i) => (start + i) * step);
};
