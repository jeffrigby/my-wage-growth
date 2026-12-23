import type { CPIData, WageEntry, YearlyPayPayload } from '../types';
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

export interface PayAnswer {
  question: string;
  answer: string;
  why: string;
  tone?: 'behind' | 'ahead';
}

/** The three things to know before talking about pay, each as a question with a plain answer. */
export const getPayAnswers = (
  { first, lastPay, neededPay, realChange }: WageSummary,
  year: number,
  money: (amount: number) => string
): PayAnswer[] => {
  const prices = Math.round((neededPay / first.amount - 1) * 100);
  const raise = Math.round((lastPay / first.amount - 1) * 100);
  const [result, isMore, tone]: [string, string, PayAnswer['tone']] = isFlat(realChange)
    ? ['so you’re about even', 'It buys the same', undefined]
    : realChange < 0
      ? ['so you fell behind', 'No, it buys less', 'behind']
      : ['so you came out ahead', 'Yes, it buys more', 'ahead'];
  const paper = raise === 0 ? 'Your pay stayed the same' : `Your pay ${raise > 0 && tone === 'behind' ? 'only ' : ''}went ${raise > 0 ? 'up' : 'down'} ${Math.abs(raise)}%`;

  return [
    {
      question: `How much have prices gone up since ${year}?`,
      answer: `${prices}%`,
      why: `${paper}, ${result}.`,
    },
    {
      question: `Is ${money(lastPay)} now better than ${money(first.amount)} then?`,
      answer: isMore,
      why: `${money(lastPay)} today buys what ${money((lastPay * first.amount) / neededPay)} did in ${year}. Check a job offer the same way.`,
      tone,
    },
    tone === 'ahead'
      ? {
          question: 'What should I ask for next?',
          answer: `More than ${money(lastPay)}`,
          why: `Keeping up only took ${money(neededPay)}, and you’re already past it.`,
        }
      : {
          question: 'What should I ask for next?',
          answer: `More than ${money(neededPay)}`,
          why: `That much only buys what ${money(first.amount)} did in ${year}. Anything above it is a real raise.`,
        },
  ];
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

/** What is left of the 100 at a moment between years. `at` counts years from the first. */
export const getLengthAt = (strips: MoneyLeft[], at: number): number => {
  const position = Math.min(strips.length - 1, Math.max(0, at));
  const year = Math.floor(position);
  const next = strips[Math.min(strips.length - 1, year + 1)];
  return strips[year].left + (next.left - strips[year].left) * (position - year);
};

export interface PayExample {
  id: string;
  name: string;
  detail: string;
  /** Pay in a year, as a multiple of pay in the first year */
  payIn: (yearsLater: number) => number;
}

/** Made-up pay histories for the landing page. They never reach the calculator. */
export const PAY_EXAMPLES: PayExample[] = [
  {
    id: 'steady',
    name: '3% every year',
    detail: 'A raise each January, like clockwork.',
    payIn: years => 1.03 ** years,
  },
  {
    id: 'once',
    name: 'One big raise, then nothing',
    detail: '20% more after two years, then the same pay since.',
    payIn: years => (years < 2 ? 1 : 1.2),
  },
  {
    id: 'moved',
    name: 'Changed jobs',
    detail: 'Small raises, then 20% more at a new employer.',
    payIn: years => 1.03 ** (years < 3 ? years : years - 1) * (years < 3 ? 1 : 1.2),
  },
];

/** An example's pay for each year, rounded to whole hundreds. */
export const getExamplePay = (example: PayExample, firstPay: number, fromYear: number, toYear: number): YearlyPayPayload[] =>
  Array.from({ length: toYear - fromYear + 1 }, (_, years) => ({
    date: `${fromYear + years}-01-01`,
    amount: Math.round((firstPay * example.payIn(years)) / 100) * 100,
  }));
