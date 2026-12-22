// Application constants and configuration

import type { CountryMetadata, PayFrequency } from '../types';

// Country metadata with icons and settings
export const COUNTRIES: Record<string, CountryMetadata> = {
  US: {
    code: 'US',
    name: 'United States',
    currency: 'USD',
    currencySymbol: '$',
    flag: '🇺🇸',
    cpiSource: 'Bureau of Labor Statistics',
    cpiDescription: 'Consumer Price Index for All Urban Consumers (CPI-U)'
  },
  CA: {
    code: 'CA',
    name: 'Canada',
    currency: 'CAD',
    currencySymbol: 'Can$',
    flag: '🇨🇦',
    cpiSource: 'Statistics Canada',
    cpiDescription: 'Consumer Price Index (CPI)'
  },
  UK: {
    code: 'UK',
    name: 'United Kingdom',
    currency: 'GBP',
    currencySymbol: '£',
    flag: '🇬🇧',
    cpiSource: 'Office for National Statistics',
    cpiDescription: "Consumer Prices Index including owner occupiers' housing costs (CPIH)"
  }
} as const;

// Theme options
export const THEME_OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' }
] as const;

// Pay frequency (paycheck mode only): periods-per-year used to annualize amounts
export const DEFAULT_PAY_FREQUENCY: PayFrequency = 'bi-weekly';

export const PAY_FREQUENCIES: Record<PayFrequency, { label: string; periodsPerYear: number }> = {
  weekly: { label: 'Weekly', periodsPerYear: 52 },
  'bi-weekly': { label: 'Bi-weekly', periodsPerYear: 26 },
  'semi-monthly': { label: 'Semi-monthly', periodsPerYear: 24 },
  monthly: { label: 'Monthly', periodsPerYear: 12 }
};

export const PAY_FREQUENCY_OPTIONS: ReadonlyArray<{
  value: PayFrequency;
  label: string;
  periodsPerYear: number;
}> = [
  { value: 'weekly', label: 'Weekly', periodsPerYear: 52 },
  { value: 'bi-weekly', label: 'Bi-weekly', periodsPerYear: 26 },
  { value: 'semi-monthly', label: 'Semi-monthly', periodsPerYear: 24 },
  { value: 'monthly', label: 'Monthly', periodsPerYear: 12 }
];

// Date format constants
export const DATE_FORMATS = {
  DISPLAY: 'MMM dd, yyyy',
  DISPLAY_YEAR_ONLY: 'yyyy',
  DISPLAY_MONTH_YEAR: 'MMM yyyy',
  ISO: 'yyyy-MM-dd',
  API_MONTH: 'yyyy-MM',
  CHART_LABEL: 'MMM yy'
} as const;

// Currency formatting options
export const CURRENCY_FORMAT_OPTIONS: Record<string, Intl.NumberFormatOptions> = {
  USD: {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  },
  CAD: {
    style: 'currency',
    currency: 'CAD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  },
  GBP: {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }
} as const;

// Validation constants
export const VALIDATION = {
  MIN_WAGE_AMOUNT: 0.01,
  MAX_WAGE_AMOUNT: 999999999,
  MIN_YEAR: 1990,
  MAX_YEAR: new Date().getFullYear(),
  MIN_ENTRIES_FOR_CALCULATION: 2,
  MAX_ENTRIES: 50
} as const;

// localStorage keys
export const STORAGE_KEYS = {
  APP_STATE: 'wage-growth-state',
  CPI_CACHE: 'cpi-data-cache',
  USER_PREFERENCES: 'user-preferences'
} as const;

// API configuration
export const API_CONFIG = {
  CPI_BASE_URL: `https://${import.meta.env.VITE_CPI_DOMAIN}/cpi/processed`,
  CACHE_DURATION: 3600000, // 1 hour in milliseconds
  REQUEST_TIMEOUT: 30000,   // 30 seconds
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000        // 1 second
} as const;

// CPI filename mapping for each country
// US uses CPI_U_ALL instead of CPI_US_ALL
export const CPI_SERIES_MAPPING: Record<string, string> = {
  US: 'CPI_U_ALL',
  CA: 'CPI_CA_ALL', 
  UK: 'CPI_UK_ALL'
} as const;

// Breakpoint values (should match Tailwind config)
export const BREAKPOINTS = {
  SM: 640,
  MD: 768,
  LG: 1024,
  XL: 1280,
  '2XL': 1536
} as const;

// Error messages
export const ERROR_MESSAGES = {
  NETWORK_ERROR: 'Unable to connect to the server. Please check your internet connection.',
  CPI_FETCH_ERROR: 'Failed to load inflation data. Please try again.',
  INVALID_DATE: 'Please enter a valid date.',
  INVALID_AMOUNT: 'Please enter a valid wage amount.',
  INVALID_FREQUENCY: 'Frequency must be weekly, bi-weekly, semi-monthly, or monthly',
  AMOUNT_TOO_LOW: `Wage amount must be at least $${VALIDATION.MIN_WAGE_AMOUNT}.`,
  AMOUNT_TOO_HIGH: `Wage amount cannot exceed $${VALIDATION.MAX_WAGE_AMOUNT.toLocaleString()}.`,
  DATE_TOO_EARLY: `Date must be ${VALIDATION.MIN_YEAR} or later.`,
  DATE_TOO_LATE: 'Date cannot be in the future.',
  INSUFFICIENT_ENTRIES: `You need at least ${VALIDATION.MIN_ENTRIES_FOR_CALCULATION} wage entries to calculate growth.`,
  TOO_MANY_ENTRIES: `You can have a maximum of ${VALIDATION.MAX_ENTRIES} wage entries.`,
  CPI_DATA_UNAVAILABLE: 'Inflation data is not available for the selected date.',
  GENERIC_ERROR: 'An unexpected error occurred. Please try again.'
} as const;

// Success messages
export const SUCCESS_MESSAGES = {
  ENTRY_ADDED: 'Entry added',
  ENTRY_UPDATED: 'Entry saved',
  ENTRY_DELETED: 'Entry deleted',
  ALL_ENTRIES_CLEARED: 'All entries cleared',
  DATA_SHARED: 'Share link copied to clipboard.',
  SAMPLE_DATA_LOADED: 'Sample data loaded. You can now see how the calculator works!',
  THEME_CHANGED: 'Theme updated successfully.',
  CSV_IMPORTED: 'Wage entries imported successfully.'
} as const;

// Sample wage data for different countries
export const SAMPLE_DATA = {
  US: [
    { date: '2020-01-01', amount: 55000 },
    { date: '2021-01-01', amount: 58000 },
    { date: '2022-01-01', amount: 62000 },
    { date: '2023-01-01', amount: 67000 },
    { date: '2024-01-01', amount: 72000 }
  ],
  CA: [
    { date: '2020-01-01', amount: 65000 },
    { date: '2021-01-01', amount: 68000 },
    { date: '2022-01-01', amount: 72000 },
    { date: '2023-01-01', amount: 77000 },
    { date: '2024-01-01', amount: 82000 }
  ],
  UK: [
    { date: '2020-01-01', amount: 35000 },
    { date: '2021-01-01', amount: 37000 },
    { date: '2022-01-01', amount: 40000 },
    { date: '2023-01-01', amount: 43000 },
    { date: '2024-01-01', amount: 46000 }
  ]
} as const;

// Feature flags for development
export const FEATURE_FLAGS = {
  ENABLE_ADVANCED_CHARTS: false,
  ENABLE_CSV_IMPORT: true,
  ENABLE_CSV_EXPORT: false,
  ENABLE_PDF_REPORTS: false,
  ENABLE_MULTIPLE_CURRENCIES: false,
  ENABLE_BETA_FEATURES: false
} as const;