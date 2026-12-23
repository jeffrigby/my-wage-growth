import { describe, expect, it } from 'vitest';
import type { WageEntriesState, WageEntry } from '../../types';
import { addWageEntry, selectIsEntryModeLocked, startWithPay, updateWageEntry, wageEntriesSlice } from './wageEntriesSlice';

const reduce = wageEntriesSlice.reducer;

const entry = (id: string, date: string): WageEntry => ({
  id, date, amount: 1000, entryType: 'point-in-time', payFrequency: 'monthly', createdAt: '',
});

const stateWith = (...entries: WageEntry[]): WageEntriesState => ({
  ...reduce(undefined, { type: 'init' }),
  entryMode: 'paycheck',
  entries,
});

describe('entry dates', () => {
  it('stores the typed date unchanged and keeps entries in date order', () => {
    let state = stateWith(entry('a', '2024-03-15'));
    state = reduce(state, addWageEntry({ date: '2024-03-01', amount: 900 }));
    expect(state.entries.map(e => e.date)).toEqual(['2024-03-01', '2024-03-15']);
  });

  it('keeps the date and frequency when an update omits them', () => {
    const state = reduce(stateWith(entry('a', '2024-03-01')), updateWageEntry({ id: 'a', updates: { amount: 1200 } }));
    expect(state.entries[0]).toMatchObject({ date: '2024-03-01', payFrequency: 'monthly', amount: 1200 });
  });
});

describe('startWithPay', () => {
  const typed = [{ date: '2026-01-01', amount: 64000 }, { date: '2020-01-01', amount: 55000 }];

  it('carries the typed pay over as yearly entries', () => {
    const state = reduce({ ...stateWith(), entryMode: 'paycheck' }, startWithPay(typed));
    expect(state.entryMode).toBe('annual');
    expect(state.entries).toMatchObject([
      { date: '2020-01-01', amount: 55000, entryType: 'annual-simple' },
      { date: '2026-01-01', amount: 64000, entryType: 'annual-simple' },
    ]);
  });

  it('never touches saved entries', () => {
    const saved = stateWith(entry('a', '2024-03-01'));
    expect(reduce(saved, startWithPay(typed))).toEqual(saved);
  });
});

describe('selectIsEntryModeLocked', () => {
  const one = { wageEntries: stateWith(entry('a', '2024-03-01')) };
  const two = { wageEntries: stateWith(entry('a', '2024-03-01'), entry('b', '2024-04-01')) };

  it('locks the type whenever another entry exists', () => {
    expect(selectIsEntryModeLocked(one)).toBe(true);
    expect(selectIsEntryModeLocked(two, 'a')).toBe(true);
  });

  it('allows a change when editing the only entry', () => {
    expect(selectIsEntryModeLocked(one, 'a')).toBe(false);
  });
});
