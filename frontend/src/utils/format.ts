import { COUNTRIES } from '../constants';

/** Format an amount in the country's currency, e.g. "$72,000". */
export const formatMoney = (amount: number, country: string, decimals = 0): string => {
  const digits = Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${amount < 0 ? '-' : ''}${COUNTRIES[country].currencySymbol}${digits}`;
};
