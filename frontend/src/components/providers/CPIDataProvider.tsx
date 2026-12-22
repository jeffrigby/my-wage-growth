import React from 'react';
import { useAppSelector } from '../../store';
import { useCPIData } from '../../hooks/useCPIData';
import { CPIErrorBanner } from '../ui/CPIErrorBanner';

interface CPIDataProviderProps {
  children: React.ReactNode;
}

/** Loads CPI data for the selected country and reports a failed load. */
export const CPIDataProvider: React.FC<CPIDataProviderProps> = ({ children }) => {
  const country = useAppSelector(state => state.wageEntries.country);
  const { error, retry, hasData } = useCPIData(country);

  return (
    <>
      {error && !hasData && <CPIErrorBanner error={error} onRetry={retry} />}
      {children}
    </>
  );
};
