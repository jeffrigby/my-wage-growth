import { describe, it, expect, vi, beforeEach, beforeAll, afterAll } from 'vitest';
import { createMockLambdaContext, createMockFetchResponse } from '../lib/test-helpers';

// Mock Lambda Powertools and AWS services
const mockGetAppConfig = vi.fn();
const mockPutS3Object = vi.fn();

vi.mock('@aws-lambda-powertools/parameters/appconfig', () => ({
  getAppConfig: mockGetAppConfig,
}));

vi.mock('@/lib/aws.s3', () => ({
  putS3Object: mockPutS3Object,
}));

// Serve ONS time series by ID (the path segment before /mm23/data)
function mockOnsSeries(seriesById: Record<string, unknown[]>) {
  return (url: string) => {
    const id = url.match(/timeseries\/(\w+)\/mm23\/data$/)?.[1] ?? '';
    return createMockFetchResponse({ months: seriesById[id] ?? [] });
  };
}

const january = (value: string) => ({ date: '2024 JAN', value, year: '2024', month: 'January' });
const february = (value: string) => ({ date: '2024 FEB', value, year: '2024', month: 'February' });

describe('get-uk-cpi-data handler - unit tests', () => {
  let handler: (event: unknown, context: unknown) => Promise<{ status: string; [key: string]: unknown }>;
  let fetchSpy: ReturnType<typeof vi.spyOn>;
  const mockContext = createMockLambdaContext();

  afterAll(() => {
    vi.useRealTimers();
  });

  beforeAll(async () => {
    // Set up fetch spy
    fetchSpy = vi.spyOn(global, 'fetch') as ReturnType<typeof vi.spyOn>;

    // Import handler after mocks are set up
    const handlerModule = await import('@/handlers/get-uk-cpi-data');
    handler = handlerModule.handler;
  });

  beforeEach(() => {
    // Fixture data must count as current
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2024-03-15T12:00:00Z') });
    vi.clearAllMocks();

    // Default successful mocks
    mockGetAppConfig.mockResolvedValue({});
    mockPutS3Object.mockResolvedValue({});

    fetchSpy.mockImplementation(mockOnsSeries({}));
  });

  describe('successful execution', () => {
    it('should successfully fetch and process UK CPI data', async () => {
      fetchSpy.mockImplementation(
        mockOnsSeries({ l522: [january('105.7'), february('106.2')], l523: [january('120.5'), february('121.0')] }),
      );

      const event = { seriesIds: ['CPI_UK_ALL', 'CPI_UK_FOOD'] };
      const result = await handler(event, mockContext);

      expect(result).toMatchObject({
        status: 'success',
        message: expect.stringContaining('2 series'),
        bucket: 'test-bucket',
      });

      expect(result.keys).toHaveLength(2);
      expect(result.rawKeys).toHaveLength(2);

      // Verify S3 uploads were called (2 raw + 2 processed)
      expect(mockPutS3Object).toHaveBeenCalledTimes(4);
    });

    it('refreshes every series when none are specified, as the schedule does', async () => {
      fetchSpy.mockImplementation(() => createMockFetchResponse({ months: [january('105.7'), february('106.2')] }));

      const result = await handler({}, mockContext);

      expect(result.keys).toHaveLength(13);
    });

    it('should upload data to correct S3 paths', async () => {
      fetchSpy.mockImplementation(mockOnsSeries({ l522: [january('105.7')] }));

      const event = { seriesIds: ['CPI_UK_ALL'] };
      const result = await handler(event, mockContext);

      expect(result.status).toBe('success');

      // Check S3 upload calls for correct paths
      const s3Calls = mockPutS3Object.mock.calls;
      expect(s3Calls).toHaveLength(2); // 1 raw + 1 processed

      // Check raw data path
      const rawCall = s3Calls.find((call) => call[0].Key?.includes('cpi/raw/uk/'));
      expect(rawCall).toBeTruthy();
      expect(rawCall?.[0].Key).toBe('cpi/raw/uk/CPI_UK_ALL.json');

      // Check processed data path
      const processedCall = s3Calls.find((call) => call[0].Key?.includes('cpi/processed/uk/'));
      expect(processedCall).toBeTruthy();
      expect(processedCall?.[0].Key).toBe('cpi/processed/uk/CPI_UK_ALL.json');

      // Without these a browser may reuse an old copy for weeks, and CloudFront won't compress it
      expect(processedCall?.[0]).toMatchObject({
        ContentType: 'application/json',
        CacheControl: 'max-age=0, s-maxage=86400',
      });
    });

    it('should handle empty observations gracefully', async () => {
      await expect(handler({ seriesIds: ['CPI_UK_ALL'] }, mockContext)).rejects.toThrow('No CPI data returned');
    });
  });

  describe('incomplete refresh', () => {
    const event = { seriesIds: ['CPI_UK_ALL', 'CPI_UK_FOOD'] };
    const uploadedKeys = () => mockPutS3Object.mock.calls.map((call) => call[0].Key);

    it('publishes good series, keeps the existing file for an empty one, and fails the run', async () => {
      fetchSpy.mockImplementation(mockOnsSeries({ l522: [february('105.7')] }));

      await expect(handler(event, mockContext)).rejects.toThrow('Missing series: L523. Stale series: none');

      expect(uploadedKeys()).toContain('cpi/processed/uk/CPI_UK_ALL.json');
      expect(uploadedKeys()).not.toContain('cpi/processed/uk/CPI_UK_FOOD.json');
    });

    it('fails the run when a series has stopped updating', async () => {
      const old = { date: '2023 JAN', value: '100.0', year: '2023', month: 'January' };
      fetchSpy.mockImplementation(mockOnsSeries({ l522: [february('105.7')], l523: [old] }));

      await expect(handler(event, mockContext)).rejects.toThrow('Missing series: none. Stale series: L523');
    });
  });

  describe('error handling', () => {
    it('should handle API errors gracefully', async () => {
      fetchSpy.mockImplementation(() => createMockFetchResponse({}, false, 500));

      const event = { seriesIds: ['CPI_UK_ALL'] };
      await expect(handler(event, mockContext)).rejects.toThrow('500');
    }, 10000);

    it('should handle network errors', async () => {
      fetchSpy.mockRejectedValue(new Error('Network error'));

      const event = { seriesIds: ['CPI_UK_ALL'] };
      await expect(handler(event, mockContext)).rejects.toThrow('Network error');
    }, 10000);

    it('should handle S3 upload errors', async () => {
      fetchSpy.mockImplementation(mockOnsSeries({ l522: [january('105.7')] }));

      mockPutS3Object.mockRejectedValue(new Error('S3 Access Denied'));

      const event = { seriesIds: ['CPI_UK_ALL'] };
      await expect(handler(event, mockContext)).rejects.toThrow('S3 Access Denied');
    });

    it('should handle AppConfig errors', async () => {
      mockGetAppConfig.mockRejectedValue(new Error('Configuration not found'));

      const event = { seriesIds: ['CPI_UK_ALL'] };
      await expect(handler(event, mockContext)).rejects.toThrow('Configuration not found');
    });
  });

  describe('input validation', () => {
    it('should reject invalid series IDs', async () => {
      const event = { seriesIds: ['INVALID_SERIES_ID'] };
      // Parser middleware returns generic "Failed to parse schema" for Zod validation errors
      await expect(handler(event, mockContext)).rejects.toThrow('Failed to parse schema');
    });

    it('should reject too many series IDs', async () => {
      const event = { seriesIds: Array(51).fill('CPI_UK_ALL') };
      // Parser middleware returns generic "Failed to parse schema" for Zod validation errors
      await expect(handler(event, mockContext)).rejects.toThrow('Failed to parse schema');
    });

    it('should reject empty series IDs array', async () => {
      const event = { seriesIds: [] };
      // Parser middleware returns generic "Failed to parse schema" for Zod validation errors
      await expect(handler(event, mockContext)).rejects.toThrow('Failed to parse schema');
    });
  });
});
