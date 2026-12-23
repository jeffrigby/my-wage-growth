import { describe, expect, it } from 'vitest';
import { describeYears, suggestNextYear } from './payYears';

describe('suggestNextYear', () => {
  it.each([
    ['nothing entered yet', [], undefined, null],
    ['the gap after the first year', [2011, 2026], undefined, 2012],
    ['the year after the one just added', [2011, 2012, 2016, 2026], 2016, 2017],
    ['an earlier gap once later years are full', [2011, 2013, 2025, 2026], 2025, 2012],
    ['nothing when every year is in', [2025, 2026], undefined, null],
  ])('%s', (_name, years, after, expected) => {
    expect(suggestNextYear(years, 2026, after)).toBe(expected);
  });
});

describe('describeYears', () => {
  it('joins years in a row and keeps gaps visible', () => {
    expect(describeYears([2018, 2011, 2012, 2013, 2026])).toBe('2011–2013, 2018, 2026');
  });
});
