import { describe, expect, it } from 'vitest';
import { normalizeStoredDate, parseDateOnly, toDateOnly } from './dates';

describe('date-only handling', () => {
  it('runs in a US time zone, where UTC parsing shifts the day', () => {
    expect(new Date('2024-03-01').getDate()).toBe(29);
  });

  it('round-trips every day across a leap year and both DST changes', () => {
    for (let i = 0; i < 366; i++) {
      const day = toDateOnly(new Date(2024, 0, 1 + i));
      expect(toDateOnly(parseDateOnly(day))).toBe(day);
    }
  });

  it('parses a CPI month as the first of that month', () => {
    expect(toDateOnly(parseDateOnly('2026-05'))).toBe('2026-05-01');
  });
});

describe('normalizeStoredDate', () => {
  it.each([
    ['typed paycheck date, saved as midnight UTC', '2024-03-01T00:00:00.000Z', '2024-03-01'],
    ['annual entry, saved as local midnight', '2024-01-01T05:00:00.000Z', '2024-01-01'],
    ['CSV paycheck in summer, saved as local midnight', '2024-07-15T04:00:00.000Z', '2024-07-15'],
    ['already migrated', '2024-03-01', '2024-03-01'],
  ])('%s', (_name, stored, expected) => {
    expect(normalizeStoredDate(stored)).toBe(expected);
  });
});
