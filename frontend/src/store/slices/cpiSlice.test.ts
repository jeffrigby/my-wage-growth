import { describe, expect, it } from 'vitest';
import { cpiSlice, fetchCPIData, selectCPIError } from './cpiSlice';

describe('selectCPIError', () => {
  it('reports a failed load only for the country that failed', () => {
    const cpiData = cpiSlice.reducer(undefined, fetchCPIData.rejected(null, '1', { country: 'CA' }, 'HTTP 500'));
    expect(selectCPIError({ cpiData }, 'CA')).toBe('HTTP 500');
    expect(selectCPIError({ cpiData }, 'UK')).toBeNull();
  });
});
