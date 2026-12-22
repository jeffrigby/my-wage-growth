interface OnsConfig {
  baseUrl?: string;
  retryAttempts?: number;
}

interface OnsTimeSeries {
  months: Array<{
    date: string; // "2026 NOV"
    value: string;
    year: string;
    month: string; // "November"
  }>;
}

export interface CpiDataPoint {
  seriesId: string;
  year: number;
  period: string;
  periodName: string;
  value: number;
  date: Date;
  footnotes?: string[];
}

/**
 * ONS time series IDs (CDIDs) for the CPIH indices, 2015=100, in the MM23 dataset.
 * The cpih01 dataset on the ONS beta API holds the same data but stopped updating in February 2026.
 */
export enum CpiSeriesIdUK {
  CPI_UK_ALL = 'L522',
  CPI_UK_FOOD = 'L523',
  CPI_UK_ALCOHOL_TOBACCO = 'L524',
  CPI_UK_CLOTHING = 'L525',
  CPI_UK_HOUSING = 'L5PG',
  CPI_UK_HOUSEHOLD = 'L527',
  CPI_UK_HEALTH = 'L528',
  CPI_UK_TRANSPORT = 'L529',
  CPI_UK_COMMUNICATION = 'L52A',
  CPI_UK_RECREATION = 'L52B',
  CPI_UK_EDUCATION = 'L52C',
  CPI_UK_RESTAURANTS = 'L52D',
  CPI_UK_MISCELLANEOUS = 'L52E',
}

/**
 * Creates a complete configuration object with defaults for optional properties
 */
function getConfig(config: OnsConfig = {}): Required<OnsConfig> {
  return {
    baseUrl: 'https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries',
    // With the 10 s request timeout, one hung series fails well inside the 60 s function timeout
    retryAttempts: 2,
    ...config,
  };
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/**
 * Fetches the full monthly history of one ONS time series, with retries
 */
async function fetchSeries(config: Required<OnsConfig>, seriesId: CpiSeriesIdUK): Promise<CpiDataPoint[]> {
  const { default: pRetry } = await import('p-retry');

  return pRetry(
    async () => {
      const response = await fetch(`${config.baseUrl}/${seriesId.toLowerCase()}/mm23/data`, {
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) {
        throw new Error(`ONS series ${seriesId}: HTTP ${response.status}: ${response.statusText}`);
      }

      const { months } = (await response.json()) as OnsTimeSeries;
      const dataPoints: CpiDataPoint[] = [];

      for (const { date: label, value: rawValue, year: rawYear, month } of months ?? []) {
        const value = parseFloat(rawValue);
        const year = parseInt(rawYear);
        const monthIndex = MONTH_NAMES.indexOf(month);
        if (isNaN(value) || isNaN(year) || monthIndex === -1) continue;

        dataPoints.push({
          seriesId,
          year,
          period: label,
          periodName: label,
          value,
          date: new Date(year, monthIndex, 1),
          footnotes: [],
        });
      }

      return dataPoints;
    },
    {
      retries: config.retryAttempts,
      onFailedAttempt: ({ attemptNumber, retriesLeft }) => {
        console.warn(`Attempt ${attemptNumber} failed. ${retriesLeft} retries left.`);
      },
    },
  );
}

/**
 * Fetches all available CPIH history for the given series from ONS
 */
export async function fetchAllCpiData(seriesIds: CpiSeriesIdUK[]): Promise<CpiDataPoint[]> {
  const config = getConfig();
  const allData: CpiDataPoint[] = [];

  // One request per series, in sequence to be respectful to the ONS site
  for (const seriesId of seriesIds) {
    allData.push(...(await fetchSeries(config, seriesId)));
  }

  // Return data sorted chronologically
  return allData.sort((a, b) => a.date.getTime() - b.date.getTime());
}
