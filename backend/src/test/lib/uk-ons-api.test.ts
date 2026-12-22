import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fetchAllCpiData, CpiSeriesIdUK } from '@/lib/uk-ons-api';
import { createMockFetchResponse } from './test-helpers';

const mockFetch = vi.fn();
global.fetch = mockFetch;

const onsResponse = (months: unknown[]) => createMockFetchResponse({ months });

describe('UK ONS API', () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  it('requests each series and tags its data points with the series ID', async () => {
    mockFetch
      .mockResolvedValueOnce(
        onsResponse([
          { date: '2026 OCT', value: '144.6', year: '2026', month: 'October' },
          { date: '2026 NOV', value: '144.4', year: '2026', month: 'November' },
        ]),
      )
      .mockResolvedValueOnce(onsResponse([{ date: '2026 NOV', value: '145.5', year: '2026', month: 'November' }]));

    const result = await fetchAllCpiData([CpiSeriesIdUK.CPI_UK_ALL, CpiSeriesIdUK.CPI_UK_FOOD]);

    expect(mockFetch.mock.calls.map((call) => call[0])).toEqual([
      'https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries/l522/mm23/data',
      'https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries/l523/mm23/data',
    ]);
    expect(result.map((p) => [p.seriesId, p.date.getFullYear(), p.date.getMonth(), p.value])).toEqual([
      ['L522', 2026, 9, 144.6],
      ['L522', 2026, 10, 144.4],
      ['L523', 2026, 10, 145.5],
    ]);
  });

  it('skips observations with a missing value or unknown month', async () => {
    mockFetch.mockResolvedValueOnce(
      onsResponse([
        { date: '2026 SEP', value: '', year: '2026', month: 'September' },
        { date: '2026 Q3', value: '144.0', year: '2026', month: '' },
        { date: '2026 NOV', value: '144.4', year: '2026', month: 'November' },
      ]),
    );

    const result = await fetchAllCpiData([CpiSeriesIdUK.CPI_UK_ALL]);

    expect(result.map((p) => p.value)).toEqual([144.4]);
  });
});
