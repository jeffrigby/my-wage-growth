import { describe, expect, it } from 'vitest';
import type { CPIData } from '../types';
import { sampleCurve } from './guilloche';
import { comparePay, getExamplePay, getLengthAt, getMoneyLeft, getNoteShape, getPayAnswers, getPriceCurve, getVerdict, PAY_EXAMPLES } from './landing';

// Prices: 100 in 2020, 110 in 2021, then 125 for the first months of 2022
const months: Record<string, number> = { '2022-01': 125, '2022-02': 125 };
[100, 110].forEach((value, i) => {
  for (let m = 1; m <= 12; m++) months[`${2020 + i}-${String(m).padStart(2, '0')}`] = value;
});
const cpi: CPIData = { lastUpdated: '', source: 'test', months };

const verdict = (oldPay: number, newPay: number) => getVerdict(comparePay(oldPay, 2020, newPay, cpi)!);

describe('comparePay', () => {
  it('compares with the latest year there are prices for', () => {
    const result = comparePay(50000, 2020, 60000, cpi)!;
    expect(result.neededPay).toBeCloseTo(62500);
    expect(result.realChange).toBeCloseTo(-4);
  });

  it('is null while an amount is blank or prices are missing', () => {
    expect(comparePay(0, 2020, 60000, cpi)).toBeNull();
    expect(comparePay(50000, 2020, 0, cpi)).toBeNull();
    expect(comparePay(50000, 2020, 60000, null)).toBeNull();
  });
});

describe('getVerdict', () => {
  it('sets the raise against what it was worth', () => {
    expect(verdict(50000, 55000)).toEqual(['A 10% raise.', 'A 12% pay cut.']);
    expect(verdict(50000, 75000)).toEqual(['A 50% raise.', 'A 20% raise after prices.']);
    expect(verdict(50000, 62500)).toEqual(['A 25% raise.', 'Prices took all of it.']);
  });

  it('handles pay that stood still or fell', () => {
    expect(verdict(50000, 50000)).toEqual(['The same pay.', 'A 20% pay cut.']);
    expect(verdict(50000, 40000)).toEqual(['Your pay fell 20%.', 'It buys 36% less.']);
  });

  it('writes "an" where the number is said with a vowel', () => {
    expect(verdict(50000, 54000)[0]).toBe('An 8% raise.');
    expect(verdict(50000, 59000)[0]).toBe('An 18% raise.');
    expect(verdict(50000, 55500)[0]).toBe('An 11% raise.');
    expect(verdict(50000, 109000)[0]).toBe('A 118% raise.');
    expect(verdict(1000, 12000)[0]).toBe('A 1,100% raise.');
    expect(verdict(1000, 111000)[0]).toBe('An 11,000% raise.');
  });
});

describe('getPayAnswers', () => {
  const answers = (newPay: number) =>
    getPayAnswers(comparePay(50000, 2020, newPay, cpi)!, 2020, amount => `$${Math.round(amount)}`);

  it('says how far behind the pay is and what to ask for', () => {
    const [prices, worth, ask] = answers(55000);
    expect(prices).toMatchObject({ answer: '25%', why: 'Your pay only went up 10%, so you fell behind.' });
    expect(worth).toMatchObject({ answer: 'No, it buys less', tone: 'behind' });
    expect(worth.why).toContain('$55000 today buys what $44000 did in 2020.');
    expect(ask.answer).toBe('More than $62500');
  });

  it('asks for more than the present pay when it is already ahead', () => {
    const [prices, worth, ask] = answers(75000);
    expect(prices.why).toBe('Your pay went up 50%, so you came out ahead.');
    expect(worth).toMatchObject({ answer: 'Yes, it buys more', tone: 'ahead' });
    expect(ask).toMatchObject({ answer: 'More than $75000' });
    expect(ask.why).toContain('$62500');
  });

  it('handles pay that kept pace, stood still or fell', () => {
    expect(answers(62500)[1].answer).toBe('It buys the same');
    expect(answers(50000)[0].why).toBe('Your pay stayed the same, so you fell behind.');
    expect(answers(40000)[0].why).toBe('Your pay went down 20%, so you fell behind.');
  });
});

describe('getMoneyLeft', () => {
  it('follows 100 from the first year to the latest', () => {
    const left = getMoneyLeft(2020, cpi);
    expect(left.map(row => row.year)).toEqual([2020, 2021, 2022]);
    expect(left[0].left).toBe(100);
    expect(left[2].left).toBeCloseTo(80);
  });

  it('is empty when prices start later', () => {
    expect(getMoneyLeft(2010, cpi)).toEqual([]);
  });
});

describe('getLengthAt', () => {
  const strips = [{ year: 2020, left: 100 }, { year: 2021, left: 90 }, { year: 2022, left: 80 }];

  it('moves evenly from one year to the next', () => {
    expect([0, 0.5, 1, 1.5, 2].map(at => getLengthAt(strips, at))).toEqual([100, 95, 90, 85, 80]);
  });

  it('holds at both ends', () => {
    expect(getLengthAt(strips, -1)).toBe(100);
    expect(getLengthAt(strips, 9)).toBe(80);
  });
});

describe('getExamplePay', () => {
  const payFor = (id: string) =>
    getExamplePay(PAY_EXAMPLES.find(example => example.id === id)!, 55000, 2020, 2026).map(({ amount }) => amount);

  it('gives each example one amount a year', () => {
    expect(payFor('steady')).toEqual([55000, 56700, 58300, 60100, 61900, 63800, 65700]);
    expect(payFor('once')).toEqual([55000, 55000, 66000, 66000, 66000, 66000, 66000]);
    expect(payFor('moved')).toEqual([55000, 56700, 58300, 70000, 72100, 74300, 76500]);
  });
});

describe('getNoteShape', () => {
  it('cuts the note when pay is behind', () => {
    expect(getNoteShape(0.9)).toEqual({ kept: 0.9, mark: null });
  });

  it('marks break-even when pay is ahead', () => {
    expect(getNoteShape(1.25)).toEqual({ kept: 1, mark: 0.8 });
  });

  it('leaves the note whole when pay kept up exactly', () => {
    expect(getNoteShape(1)).toEqual({ kept: 1, mark: null });
  });
});

describe('the engraving curve', () => {
  it('runs from 0 to 1 over the chosen years', () => {
    const curve = getPriceCurve(2020, cpi);
    expect(curve).toHaveLength(26);
    expect(curve[0]).toBe(0);
    expect(curve[25]).toBe(1);
    expect(getPriceCurve(2022, cpi)).toEqual([0, 0]);
  });

  it('is read between its points and held at its ends', () => {
    expect(sampleCurve([0, 1], 0.25)).toBe(0.25);
    expect(sampleCurve([0, 1], 2)).toBe(1);
    expect(sampleCurve([], 0.5)).toBe(0.5);
  });
});
