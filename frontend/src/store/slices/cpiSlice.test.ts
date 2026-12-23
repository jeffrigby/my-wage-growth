import { describe, expect, it } from 'vitest';
import { cpiSlice, fetchCPIData, selectCPIDataByCountry, selectCPIError, selectCPILoading } from './cpiSlice';

const { reducer, getInitialState } = cpiSlice;
const data = { lastUpdated: '2026-12-22', source: 'test', months: { '2026-11': 100 } };
const start = (country: 'US' | 'CA' | 'UK') => fetchCPIData.pending(country, { country });
const succeed = (country: 'US' | 'CA' | 'UK') =>
  fetchCPIData.fulfilled({ country, data, series: 'ALL' }, country, { country });
const fail = (country: 'US' | 'CA' | 'UK') => fetchCPIData.rejected(null, country, { country }, 'HTTP 500');

describe('loading CPI data', () => {
  it('reports a failed load only for the country that failed', () => {
    const cpiData = reducer(undefined, fail('CA'));
    expect(selectCPIError({ cpiData }, 'CA')).toBe('HTTP 500');
    expect(selectCPIError({ cpiData }, 'UK')).toBeNull();
  });

  it('tracks loading per country, so one load does not hold up another', () => {
    let cpiData = reducer(undefined, start('US'));
    expect(selectCPILoading({ cpiData }, 'US')).toBe(true);
    expect(selectCPILoading({ cpiData }, 'UK')).toBe(false);

    cpiData = [start('UK'), succeed('UK')].reduce(reducer, cpiData);
    expect(selectCPILoading({ cpiData }, 'UK')).toBe(false);
    expect(selectCPIDataByCountry({ cpiData }, 'UK')).toEqual(data);
    expect(selectCPILoading({ cpiData }, 'US')).toBe(true);
  });

  it('keeps a failure when another country finishes loading after it', () => {
    const cpiData = [start('US'), start('CA'), fail('CA'), succeed('US')].reduce(reducer, getInitialState());
    expect(selectCPIError({ cpiData }, 'CA')).toBe('HTTP 500');
    expect(selectCPILoading({ cpiData }, 'CA')).toBe(false);
  });
});
