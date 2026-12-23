import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { CPIDataState, CPIData, Country, CPIDateRange } from '../../types';
import { API_CONFIG, CPI_SERIES_MAPPING } from '../../constants';

const initialState: CPIDataState = {
  us: null,
  ca: null,
  uk: null,
  dateRanges: {
    us: null,
    ca: null,
    uk: null
  },
  loading: { US: false, CA: false, UK: false },
  error: null,
  errorCountry: null
};

// Helper function to calculate date range from CPI data
const calculateDateRange = (cpiData: CPIData): CPIDateRange => {
  const months = Object.keys(cpiData.months).sort();
  const minDate = months[0];
  const maxDate = months[months.length - 1];
  
  return {
    minDate,
    maxDate,
    minYear: parseInt(minDate.split('-')[0]),
    maxYear: parseInt(maxDate.split('-')[0])
  };
};

// Async thunk for fetching CPI data with optional series support
export const fetchCPIData = createAsyncThunk(
  'cpi/fetchCPIData',
  async ({ country, series }: { country: Country; series?: string }, { rejectWithValue }) => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), API_CONFIG.REQUEST_TIMEOUT);

      const countryCode = country.toLowerCase();
      // Default to country-specific CPI series if no series specified
      const seriesName = series || CPI_SERIES_MAPPING[country];
      const url = `${API_CONFIG.CPI_BASE_URL}/${countryCode}/${seriesName}.json`;

      const response = await fetch(url, {
        signal: controller.signal,
        headers: { 'Accept': 'application/json' }
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const data: CPIData = await response.json();
      
      // Validate data structure. Reject an empty `months` object too: it passes
      // the type check but leaves calculateDateRange dereferencing an undefined date.
      if (!data.months || typeof data.months !== 'object' || Object.keys(data.months).length === 0) {
        throw new Error('Invalid CPI data format');
      }
      
      return { country, data, series: seriesName };
    } catch (error) {
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          return rejectWithValue('Request timeout');
        }
        return rejectWithValue(error.message);
      }
      return rejectWithValue('Unknown error occurred');
    }
  }
);

const cpiSlice = createSlice({
  name: 'cpi',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    }
  },
  
  extraReducers: (builder) => {
    builder
      .addCase(fetchCPIData.pending, (state, action) => {
        state.loading[action.meta.arg.country] = true;
        state.error = null;
      })
      .addCase(fetchCPIData.fulfilled, (state, action) => {
        const { country, data } = action.payload;
        const countryKey = country.toLowerCase() as 'us' | 'ca' | 'uk';
        
        state.loading[country] = false;
        state[countryKey] = data;
        state.dateRanges[countryKey] = calculateDateRange(data);
        // Another country's load may have failed in the meantime: keep that error
        if (state.errorCountry === country) state.error = null;
      })
      .addCase(fetchCPIData.rejected, (state, action) => {
        const { country } = action.meta.arg;
        state.loading[country] = false;
        state.error = action.payload as string || 'Failed to fetch CPI data';
        state.errorCountry = country;
      });
  }
});

export const { clearError } = cpiSlice.actions;

// Selectors
export const selectCPIDataByCountry = (state: { cpiData: CPIDataState }, country: Country) => {
  const countryKey = country.toLowerCase() as 'us' | 'ca' | 'uk';
  return state.cpiData[countryKey];
};

export const selectCPIDateRangeByCountry = (state: { cpiData: CPIDataState }, country: Country) => {
  const countryKey = country.toLowerCase() as 'us' | 'ca' | 'uk';
  return state.cpiData.dateRanges[countryKey];
};

export const selectCPILoading = (state: { cpiData: CPIDataState }, country: Country) => state.cpiData.loading[country];

/** The last failed load, if it was for this country. */
export const selectCPIError = (state: { cpiData: CPIDataState }, country: Country) =>
  state.cpiData.errorCountry === country ? state.cpiData.error : null;

export { cpiSlice };
