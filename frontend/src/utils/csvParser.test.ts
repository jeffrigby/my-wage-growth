import { describe, expect, it } from 'vitest';
import { VALIDATION } from '../constants';
import {
  checkEntryModeConflict,
  convertToWageEntries,
  generateTemplateCSV,
  mergeYears,
  parseCSV,
} from './csvParser';

const BOM = '\uFEFF';

/** Date, amount and label of every row, for files where only the reading matters */
const read = (content: string) =>
  parseCSV(content).rows.map(({ date, amount, label }) => [date, amount, label]);

/** The errors on a one-row file */
const errorsFor = (row: string, header = 'date,amount,label,frequency') =>
  parseCSV(`${header}\n${row}`).rows[0].errors;

describe('parseCSV reading', () => {
  const expected = [
    ['2020', 50000, 'Start'],
    ['2021', 52000, 'Raise'],
  ];

  it('reads a plain file', () => {
    expect(parseCSV('date,amount,label\n2020,50000,Start')).toEqual({
      rows: [{
        rowNumber: 2,
        date: '2020',
        amount: 50000,
        label: 'Start',
        payFrequency: undefined,
        errors: [],
        isValid: true,
        detectedMode: 'annual',
      }],
      detectedMode: 'annual',
      validCount: 1,
      errorCount: 0,
      globalErrors: [],
    });
  });

  it.each([
    ['Windows line endings', 'date,amount,label\r\n2020,50000,Start\r\n2021,52000,Raise\r\n'],
    ['old Mac line endings', 'date,amount,label\r2020,50000,Start\r2021,52000,Raise'],
    ['mixed line endings', 'date,amount,label\r\n2020,50000,Start\n2021,52000,Raise\r\n'],
    ['a byte order mark', `${BOM}date,amount,label\n2020,50000,Start\n2021,52000,Raise`],
    ['a byte order mark before a quoted header', `${BOM}"date","amount","label"\n2020,50000,Start\n2021,52000,Raise`],
    ['semicolons', 'date;amount;label\n2020;50,000;Start\n2021;52,000;Raise'],
    ['tabs', 'date\tamount\tlabel\n2020\t50000\tStart\n2021\t52000\tRaise'],
    ['spaces around values', ' date , amount , label \n 2020 , 50000 , Start \n 2021 , 52000 , Raise '],
    ['every value quoted', '"date","amount","label"\n"2020","50000","Start"\n"2021","52000","Raise"'],
    ['spaces around quotes', 'date, amount, label\n2020, "50,000", "Start"\n2021 , "52,000" , "Raise" '],
  ])('reads %s', (_name, content) => {
    expect(read(content)).toEqual(expected);
  });

  it('keeps delimiters and doubled quotes inside quoted values', () => {
    expect(read('date,amount,label\n2020,"$50,000.50","Raise, ""big"" one"')).toEqual([
      ['2020', 50000.5, 'Raise, "big" one'],
    ]);
  });

  it('reads empty quoted values, with or without spaces around them', () => {
    expect(read('date, amount, label\n2020, 50000, ""\n2021,52000,""')).toEqual([
      ['2020', 50000, undefined],
      ['2021', 52000, undefined],
    ]);
  });

  it('skips blank lines and numbers the rows that are left', () => {
    const { rows } = parseCSV('\n\ndate,amount\n\n2020,50000\n   \n2021,52000\n\n');
    expect(rows.map(r => [r.rowNumber, r.date])).toEqual([[2, '2020'], [3, '2021']]);
  });

  it('skips rows of empty cells in a tab-separated file', () => {
    expect(read('date\tamount\tlabel\n2020\t50000\tStart\n\t\t\n2021\t52000\tRaise\n\t\t')).toEqual(expected);
  });

  it('reports a row of empty values instead of skipping it', () => {
    expect(errorsFor(',,')).toEqual(['Date is required', 'Invalid amount']);
  });

  it('ignores extra values and allows missing ones', () => {
    expect(read('date,amount,label\n2020,50000,Start,extra,values\n2021,52000')).toEqual([
      ['2020', 50000, 'Start'],
      ['2021', 52000, undefined],
    ]);
  });

  it('keeps the rows after a quote that never closes', () => {
    expect(read('date,amount,label\n2020,50000,"Start\n2021,52000,Raise')).toEqual(expected);
  });

  it('reads a line break inside a quoted value', () => {
    expect(read('date,amount,label\n2020,50000,"New job,\nnew city"\n2021,52000,Raise')).toEqual([
      ['2020', 50000, 'New job,\nnew city'],
      ['2021', 52000, 'Raise'],
    ]);
  });

  it.each(['', '\n \r\n', BOM])('reports an empty file: %j', content => {
    expect(parseCSV(content)).toMatchObject({ rows: [], detectedMode: null, globalErrors: ['CSV file is empty'] });
  });

  it('reports a file with only a header', () => {
    expect(parseCSV('date,amount\n\n')).toMatchObject({
      rows: [],
      detectedMode: null,
      globalErrors: ['No data rows found (only header row)'],
    });
  });
});

describe('parseCSV columns', () => {
  it('finds columns by name, in any order and case', () => {
    const { rows } = parseCSV('Pay Frequency,NOTES,Salary,Period\nmonthly,Start,2500,2026-01-15');
    expect(rows[0]).toMatchObject({ date: '2026-01-15', amount: 2500, label: 'Start', payFrequency: 'monthly', isValid: true });
  });

  it('falls back to position when the names are unknown', () => {
    expect(read('a,b,c\n2020,50000,Start')).toEqual([['2020', 50000, 'Start']]);
  });

  it('does not read the frequency column as a label', () => {
    const { rows } = parseCSV('date,amount,frequency\n2026-01-15,2500,weekly');
    expect(rows[0]).toMatchObject({ label: undefined, payFrequency: 'weekly' });
  });
});

describe('parseCSV row checks', () => {
  it.each([
    ['1/15/2026,100', 'Invalid date format. Use YYYY for annual or YYYY-MM-DD for paycheck'],
    ['2026-02-31,100', 'Invalid date'],
    [`${VALIDATION.MIN_YEAR - 1},100`, `Year must be ${VALIDATION.MIN_YEAR} or later`],
    [`${VALIDATION.MAX_YEAR + 2},100`, 'Year cannot be more than 1 year in the future'],
    ['2020,abc', 'Invalid amount'],
    ['2020,0', 'Amount must be at least 0.01'],
    ['2020,-5', 'Amount must be at least 0.01'],
    ['2020,1000000000', 'Amount cannot exceed 999,999,999'],
    ['2026-01-15,100,,yearly', 'Frequency must be weekly, bi-weekly, semi-monthly, or monthly'],
  ])('rejects %s', (row, error) => {
    expect(errorsFor(row)).toEqual([error]);
  });

  it('allows next year', () => {
    expect(errorsFor(`${VALIDATION.MAX_YEAR + 1},100`)).toEqual([]);
  });

  it.each([['£1,234.50', 1234.5], ['€ 99', 99], ['$1 000', 1000]])('reads the amount %s', (amount, value) => {
    expect(parseCSV(`date,amount\n2020,"${amount}"`).rows[0].amount).toBe(value);
  });

  it('cuts labels to 50 characters', () => {
    expect(parseCSV(`date,amount,label\n2020,1,${'x'.repeat(60)}`).rows[0].label).toHaveLength(50);
  });

  it.each([['', 'bi-weekly'], ['BiWeekly', 'bi-weekly'], ['semimonthly', 'semi-monthly'], ['Weekly', 'weekly']])(
    'reads the paycheck frequency %j',
    (value, payFrequency) => {
      expect(parseCSV(`date,amount,frequency\n2026-01-15,100,${value}`).rows[0].payFrequency).toBe(payFrequency);
    }
  );

  it('ignores frequency on annual rows', () => {
    expect(parseCSV('date,amount,frequency\n2020,100,yearly').rows[0]).toMatchObject({ payFrequency: undefined, isValid: true });
  });

  it('rejects every row when date formats are mixed', () => {
    const result = parseCSV('date,amount\n2020,100\n2026-01-15,100\nbad,100');
    expect(result).toMatchObject({ detectedMode: 'mixed', validCount: 0, errorCount: 3 });
    expect(result.globalErrors).toEqual([
      'CSV contains mixed date formats. All dates must use the same format (YYYY for annual or YYYY-MM-DD for paycheck)',
    ]);
    expect(result.rows[0].errors).toEqual(['Mixed date formats in file']);
    expect(result.rows[2].errors).toEqual(['Invalid date format. Use YYYY for annual or YYYY-MM-DD for paycheck']);
  });
});

describe('templates', () => {
  it.each(['annual', 'paycheck'] as const)('imports the %s template without errors', mode => {
    const { rows, detectedMode, errorCount } = parseCSV(generateTemplateCSV(mode));
    expect({ detectedMode, errorCount }).toEqual({ detectedMode: mode, errorCount: 0 });
    expect(convertToWageEntries(rows, mode)).toHaveLength(rows.length);
  });
});

describe('convertToWageEntries', () => {
  it('converts valid annual rows and drops the rest', () => {
    const { rows } = parseCSV('date,amount,label\n2020,50000,Start\n2021,abc,Raise');
    expect(convertToWageEntries(rows, 'annual')).toEqual([
      { date: '2020-01-01', amount: 50000, label: 'Start', entryType: 'annual-simple' },
    ]);
  });

  it('converts paycheck rows with their frequency', () => {
    const { rows } = parseCSV('date,amount,frequency\n2026-01-15,2500,monthly');
    expect(convertToWageEntries(rows, 'paycheck')).toEqual([
      { date: '2026-01-15', amount: 2500, label: undefined, entryType: 'point-in-time', payFrequency: 'monthly' },
    ]);
  });
});

describe('checkEntryModeConflict', () => {
  it('allows a matching mode, or any mode when there are no entries', () => {
    expect(checkEntryModeConflict('annual', 'annual', true)).toBeNull();
    expect(checkEntryModeConflict('paycheck', 'annual', false)).toBeNull();
  });

  it('explains a mismatch', () => {
    expect(checkEntryModeConflict('paycheck', 'annual', true)).toMatch(/^Your existing entries use annual mode/);
    expect(checkEntryModeConflict('mixed', 'annual', true)).toBe('CSV contains mixed date formats');
  });
});

describe('mergeYears', () => {
  const rows = (content: string) => convertToWageEntries(parseCSV(`date,amount,label\n${content}`).rows, 'annual');

  it('adds up rows for the same year, as with two jobs', () => {
    const { entries, combined } = mergeYears(rows('2020,30000.10,Cafe\n2020,20000.20,Bar\n2021,52000,'), []);
    expect(entries).toMatchObject([
      { date: '2020-01-01', amount: 50000.3, label: 'Cafe, Bar' },
      { date: '2021-01-01', amount: 52000 },
    ]);
    expect(combined).toEqual([2020]);
  });

  it('skips years already in the history', () => {
    const { entries, skipped } = mergeYears(rows('2020,50000,\n2021,52000,'), [{ date: '2020-01-01' }]);
    expect(entries.map(e => e.date)).toEqual(['2021-01-01']);
    expect(skipped).toEqual([2020]);
  });
});
