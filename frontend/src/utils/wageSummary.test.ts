import { describe, expect, it } from 'vitest';
import type { CPIData, WageEntry } from '../types';
import { formatMoney } from './format';
import {
  getChartPoints,
  getEntryMetrics,
  getExplanation,
  getHardYears,
  getHeadline,
  getMoneyTicks,
  getSinceThen,
  getTimeTicks,
  getWageSummary,
} from './wageSummary';

// Prices: flat at 100 in 2020, 110 in 2021, 121 in 2022, then 133.1 in January 2023
const months: Record<string, number> = { '2023-01': 133.1 };
[100, 110, 121].forEach((value, i) => {
  for (let m = 1; m <= 12; m++) months[`${2020 + i}-${String(m).padStart(2, '0')}`] = value;
});
const cpi: CPIData = { lastUpdated: '', source: 'test', months };

const annual = (year: number, amount: number): WageEntry => ({
  id: `${year}-${amount}`, date: `${year}-01-01`, amount, entryType: 'annual-simple', createdAt: '',
});
const paycheck = (date: string, amount: number): WageEntry => ({
  id: date, date, amount, entryType: 'point-in-time', payFrequency: 'monthly', createdAt: '',
});
const summarize = (...entries: WageEntry[]) => getWageSummary(entries, cpi, 'annual-average')!;
const money = (n: number) => formatMoney(n, 'US');

describe('getWageSummary', () => {
  it('compares the last entry with the first after inflation', () => {
    const s = summarize(annual(2020, 50000), annual(2021, 50000), annual(2022, 66550));
    expect(s.neededPay).toBeCloseTo(60500);
    expect(s.realChange).toBeCloseTo(10);
    expect(s.gapToday).toBeCloseTo(6050 * 1.1);
    expect(s.matchToday).toBeCloseTo(73205);
  });

  it('agrees with the table: yearly real changes compound to the summary', () => {
    const entries = [annual(2020, 50000), annual(2021, 52000), annual(2022, 70000)];
    const compounded = getEntryMetrics(entries, cpi, 'annual-average')
      .slice(1)
      .reduce((total, m) => total * (1 + m.realChange! / 100), 1);
    expect((compounded - 1) * 100).toBeCloseTo(summarize(...entries).realChange);
  });

  it('is null without two entries or CPI data', () => {
    expect(getWageSummary([annual(2020, 1)], cpi, 'annual-average')).toBeNull();
    expect(getWageSummary([annual(2020, 1), annual(2021, 1)], null, 'annual-average')).toBeNull();
  });
});

describe('sentences', () => {
  it.each([
    ['ahead', [annual(2020, 50000), annual(2022, 66550)], 'In 2022, your pay bought 10% more than it did in 2020.'],
    ['behind', [annual(2020, 50000), annual(2022, 54450)], 'In 2022, your pay bought 10% less than it did in 2020.'],
    ['even', [annual(2020, 50000), annual(2022, 60500)], 'In 2022, your pay bought about the same as it did in 2020.'],
    ['paychecks', [paycheck('2020-03-15', 1000), paycheck('2021-06-01', 1210)], 'In June 2021, your pay bought 10% more than it did in March 2020.'],
    ['same year twice', [annual(2020, 50000), annual(2020, 55000)], 'Your latest pay in 2020 bought 10% more than your first.'],
  ])('headline: %s', (_name, entries, expected) => {
    expect(getHeadline(summarize(...entries))).toBe(expected);
  });

  it('explains the gap in dollars, then and now', () => {
    const s = summarize(annual(2020, 50000), annual(2022, 66550));
    expect(getExplanation(s, money)).toBe(
      'You earned $66,550 a year. Keeping up with prices took $60,500, so you were $6,050 a year ahead. In today’s money that is $6,655.'
    );
    expect(getSinceThen(s, money)).toBe('Prices have risen another 10.0% since then. Matching that pay now takes $73,205.');
  });

  it('says nothing about prices since then while the last year is still under way', () => {
    const s = summarize(annual(2020, 50000), annual(2023, 73205));
    expect(getExplanation(s, money)).toMatch(/a year ahead\.$/);
    expect(getSinceThen(s, money)).toBeNull();
  });
});

describe('getChartPoints', () => {
  it('holds pay between entries, jumps at each one, and runs to the end of the last year', () => {
    const points = getChartPoints([annual(2020, 50000), annual(2022, 66550)], cpi, 'annual-average');
    const jump = points.filter(p => p.time === new Date(2022, 0, 1).getTime());
    expect(jump.map(p => p.pay)).toEqual([50000, 66550]);
    expect(points).toHaveLength(37); // 36 months plus the second point of the jump
    expect(points[points.length - 1].time).toBe(new Date(2022, 11, 1).getTime());
    expect(points.filter(p => p.isEntry)).toHaveLength(2);
  });

  it('shades behind when pay is below the pay needed, and ahead when above', () => {
    const points = getChartPoints([annual(2020, 50000), annual(2022, 66550)], cpi, 'annual-average');
    const at = (y: number) => points.filter(p => p.time === new Date(y, 5, 1).getTime())[0];
    expect(at(2021).behind[1] - at(2021).behind[0]).toBeCloseTo(5000);
    expect(at(2021).ahead[1] - at(2021).ahead[0]).toBe(0);
    expect(at(2022).ahead[1] - at(2022).ahead[0]).toBeCloseTo(6050);
  });

  it('ends at the last paycheck, in time order, even past the CPI data', () => {
    const points = getChartPoints([paycheck('2022-11-15', 1000), paycheck('2023-03-10', 1100)], cpi, 'annual-average');
    const times = points.map(p => p.time);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times[times.length - 1]).toBe(new Date(2023, 2, 10).getTime());
    expect(points.every(p => Number.isFinite(p.needed))).toBe(true);
  });

  it('stops a current-year entry at the latest CPI month', () => {
    const points = getChartPoints([annual(2022, 60000), annual(2023, 61000)], cpi, 'annual-average');
    expect(points[points.length - 1].time).toBe(new Date(2023, 0, 1).getTime());
  });

  it('stays small when an entry is dated far in the future', () => {
    const points = getChartPoints([annual(2020, 50000), annual(9999, 60000)], cpi, 'annual-average');
    expect(points.length).toBeLessThan(50);
    expect(points[points.length - 1].time).toBe(new Date(9999, 0, 1).getTime());
    expect(getMoneyTicks(points).length).toBeGreaterThan(1);
  });
});

describe('getTimeTicks', () => {
  const span = (from: Date, to: Date) => [from, to].map(d => ({ time: d.getTime() })) as ReturnType<typeof getChartPoints>;

  it.each([[2020, 2024], [1990, 2026], [1913, 2026]])('keeps %i to %i to the maximum and on January 1', (from, to) => {
    const ticks = getTimeTicks(span(new Date(from, 0, 1), new Date(to, 11, 1)), 6);
    expect(ticks.length).toBeGreaterThan(1);
    expect(ticks.length).toBeLessThanOrEqual(6);
    expect(ticks.every(t => new Date(t).getMonth() === 0)).toBe(true);
  });

  it('uses months for a short range', () => {
    const ticks = getTimeTicks(span(new Date(2024, 2, 15), new Date(2024, 8, 1)), 6);
    expect(new Date(ticks[0])).toEqual(new Date(2024, 3, 1));
  });
});

describe('getMoneyTicks', () => {
  const values = (...pay: number[]) => pay.map(p => ({ pay: p, needed: p })) as ReturnType<typeof getChartPoints>;

  it('uses round steps', () => {
    expect(getMoneyTicks(values(54400, 72000))).toEqual([50000, 55000, 60000, 65000, 70000, 75000]);
  });

  it.each([[50000, 50000], [0.01, 0.02], [30000, 250000], [1, 999999999], [71900, 72000]])('encloses %d to %d', (min, max) => {
    const ticks = getMoneyTicks(values(min, max));
    expect(ticks[0]).toBeLessThanOrEqual(min);
    expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(max);
    expect(ticks.length).toBeGreaterThanOrEqual(2);
    expect(ticks.length).toBeLessThanOrEqual(7);
  });
});

describe('getHardYears', () => {
  const hardYears = (...entries: WageEntry[]) => getHardYears(getEntryMetrics(entries, cpi, 'annual-average'));

  it.each([
    ['names the years and the worst one', [annual(2020, 50000), annual(2021, 50000), annual(2022, 54000)],
      'Prices outran your pay in 2021–2022. The worst was 2021, when it lost 9.1% of its buying power.'],
    ['names a single year', [annual(2020, 50000), annual(2021, 60000), annual(2022, 60000)],
      'Prices outran your pay once, in 2022, when it lost 9.1% of its buying power.'],
    ['says when pay always kept up', [annual(2020, 50000), annual(2021, 55000), annual(2022, 66550)],
      'Your pay kept up with prices the whole way.'],
    ['leaves two entries to the headline', [annual(2020, 50000), annual(2021, 40000)], null],
    ['leaves out paychecks', [paycheck('2020-03-01', 5), paycheck('2021-03-01', 5), paycheck('2022-03-01', 5)], null],
  ])('%s', (_name, entries, expected) => {
    expect(hardYears(...entries)).toBe(expected);
  });
});
