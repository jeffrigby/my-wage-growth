import { describe, expect, it } from 'vitest';
import type { CPIData } from '../types';
import { adjustToLatestCPI, calculateInflationRate, getAnnualizedAmount, getCPIForDate } from './inflationCalculator';
import { parseDateOnly } from './dates';

const cpi: CPIData = {
  lastUpdated: '',
  source: 'test',
  months: { '2024-02': 100, '2024-03': 110, '2024-05': 130, '2024-12': 150, '2025-01': 200 },
};

describe('getCPIForDate', () => {
  it('uses the month of a paycheck dated on the 1st', () => {
    expect(getCPIForDate(parseDateOnly('2024-03-01'), cpi)).toBe(110);
  });

  it('interpolates a missing month between its neighbors', () => {
    const value = getCPIForDate(parseDateOnly('2024-04-01'), cpi)!;
    expect(value).toBeCloseTo(110 + 20 * (31 / 61), 1);
  });

  it('uses the latest month for future dates', () => {
    expect(getCPIForDate(parseDateOnly('2030-06-15'), cpi)).toBe(200);
  });

  it('uses the average or December for annual entries', () => {
    const year = parseDateOnly('2024-01-01');
    expect(getCPIForDate(year, cpi, true, 'annual-average')).toBe(122.5);
    expect(getCPIForDate(year, cpi, true, 'december')).toBe(150);
  });
});

describe('wage math', () => {
  it('adjusts pay to the latest CPI', () => {
    expect(adjustToLatestCPI(50000, parseDateOnly('2024-02-10'), cpi)).toBe(100000);
  });

  it('measures inflation between two dates', () => {
    expect(calculateInflationRate(parseDateOnly('2024-02-01'), parseDateOnly('2024-03-01'), cpi)).toBeCloseTo(10);
  });

  it('annualizes paychecks but not annual entries', () => {
    expect(getAnnualizedAmount({ amount: 1000, entryType: 'point-in-time', payFrequency: 'semi-monthly' })).toBe(24000);
    expect(getAnnualizedAmount({ amount: 1000, entryType: 'annual-simple' })).toBe(1000);
  });
});
