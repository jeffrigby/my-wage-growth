import { useEffect, useCallback } from 'react';
import { useAppSelector, useAppDispatch } from '../store';
import { 
  fetchCPIData, 
  selectCPIDataByCountry, 
  selectCPILoading, 
  selectCPIError,
  selectCPIDateRangeByCountry,
  clearError
} from '../store/slices/cpiSlice';
import type { Country } from '../types';

export const useCPIData = (country: Country) => {
  const dispatch = useAppDispatch();
  
  // Select relevant data from Redux store
  const cpiData = useAppSelector(state => selectCPIDataByCountry(state, country));
  const dateRange = useAppSelector(state => selectCPIDateRangeByCountry(state, country));
  const loading = useAppSelector(state => selectCPILoading(state, country));
  const error = useAppSelector(state => selectCPIError(state, country));
  
  // Fetch CPI data for the country if not already loaded
  useEffect(() => {
    // Only fetch if we don't have data, not loading, and no error
    if (!cpiData && !loading && !error) {
      dispatch(fetchCPIData({ country }));
    }
  }, [country, cpiData, loading, error, dispatch]);
  
  // Retry function for failed requests
  const retry = useCallback(() => {
    dispatch(clearError());
    dispatch(fetchCPIData({ country }));
  }, [country, dispatch]);

  // Check if data is stale (older than 24 hours)
  const isStale = useCallback(() => {
    if (!cpiData?.lastUpdated) return true;
    
    const lastUpdated = new Date(cpiData.lastUpdated);
    const now = new Date();
    const hoursSinceUpdate = (now.getTime() - lastUpdated.getTime()) / (1000 * 60 * 60);
    
    return hoursSinceUpdate > 24;
  }, [cpiData]);
  
  // Refresh data if stale
  const refresh = useCallback(() => {
    if (isStale() || error) {
      retry();
    }
  }, [isStale, error, retry]);
  
  return {
    cpiData,
    dateRange,
    error,
    retry,
    refresh,
    isStale: isStale(),
    hasData: !!cpiData && !!cpiData.months && Object.keys(cpiData.months).length > 0
  };
};
