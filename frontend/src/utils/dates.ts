/**
 * Wage entry dates are calendar days, not instants, so they are stored as plain
 * "YYYY-MM-DD" strings. `new Date('2024-03-01')` parses as midnight UTC, which is
 * the previous day in US time zones; use these helpers instead.
 */

const DATE_ONLY = /^\d{4,}-\d{2}-\d{2}$/;

/** Format a Date's local calendar day as "YYYY-MM-DD". */
export const toDateOnly = (date: Date): string => {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/** Parse "YYYY-MM-DD" or "YYYY-MM" (first of the month) as a local date. */
export const parseDateOnly = (value: string): Date => {
  const [year, month, day = 1] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
};

/** Compare two "YYYY-MM-DD" dates chronologically. */
export const compareDateOnly = (a: string, b: string): number =>
  parseDateOnly(a).getTime() - parseDateOnly(b).getTime();

/**
 * Convert a date saved by an older version (an ISO timestamp) to "YYYY-MM-DD".
 * Paycheck dates typed in the entry form were saved as midnight UTC, so their UTC
 * day is the day the user typed. Everything else was saved as local midnight.
 */
export const normalizeStoredDate = (value: string): string => {
  if (DATE_ONLY.test(value)) return value;
  if (value.endsWith('T00:00:00.000Z')) return value.slice(0, 10);
  return toDateOnly(new Date(value));
};
