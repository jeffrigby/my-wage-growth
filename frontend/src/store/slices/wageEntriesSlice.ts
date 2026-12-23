import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { v4 as uuidv4 } from 'uuid';
import type {
  WageEntriesState,
  WageEntry,
  AddWageEntryPayload,
  UpdateWageEntryPayload,
  SetCountryPayload,
  EntryMode,
  SampleEntry,
  ImportWageEntryPayload
} from '../../types';
import { DEFAULT_PAY_FREQUENCY } from '../../constants';
import { compareDateOnly } from '../../utils/dates';

const initialState: WageEntriesState = {
  entries: [],
  country: 'US',
  currency: 'USD',
  entryMode: 'annual',
  tableSettings: {
    cpiCalculationType: 'annual-average'
  }
};

const sortByDate = (entries: WageEntry[]) =>
  entries.sort((a, b) => compareDateOnly(a.date, b.date));

const replaceWithYearlyPay = (state: WageEntriesState, entries: SampleEntry[]) => {
  state.entryMode = 'annual';
  state.entries = entries.map(({ date, amount }) => ({
    id: uuidv4(),
    date,
    amount,
    entryType: 'annual-simple',
    createdAt: new Date().toISOString()
  }));
  sortByDate(state.entries);
};

const wageEntriesSlice = createSlice({
  name: 'wageEntries',
  initialState,
  reducers: {
    addWageEntry: (state, action: PayloadAction<AddWageEntryPayload>) => {
      const { date, amount, label } = action.payload;
      
      // Determine entry type based on current mode
      let entryType: WageEntry['entryType'];
      if (state.entryMode === 'annual') {
        entryType = 'annual-simple'; // Default to simple for now
      } else {
        entryType = 'point-in-time';
      }
      
      const newEntry: WageEntry = {
        id: uuidv4(),
        date,
        amount,
        entryType,
        // payFrequency is meaningful only for paycheck entries
        ...(entryType === 'point-in-time' && {
          payFrequency: action.payload.payFrequency ?? DEFAULT_PAY_FREQUENCY
        }),
        label,
        createdAt: new Date().toISOString()
      };

      state.entries.push(newEntry);
      // Sort entries by date
      sortByDate(state.entries);
    },
    
    updateWageEntry: (state, action: PayloadAction<UpdateWageEntryPayload>) => {
      const { id, updates } = action.payload;
      const entryIndex = state.entries.findIndex(entry => entry.id === id);
      
      if (entryIndex !== -1) {
        state.entries[entryIndex] = { ...state.entries[entryIndex], ...updates };
        // Re-sort after update if date changed
        if (updates.date) {
          sortByDate(state.entries);
        }
      }
    },
    
    deleteWageEntry: (state, action: PayloadAction<string>) => {
      state.entries = state.entries.filter(entry => entry.id !== action.payload);
    },
    
    setCountry: (state, action: PayloadAction<SetCountryPayload>) => {
      const { country, currency } = action.payload;
      state.country = country;
      state.currency = currency;
      // Update currency on all existing entries to match new country
      state.entries = state.entries.map(entry => ({
        ...entry,
        currency
      }));
    },
    
    setEntryMode: (state, action: PayloadAction<EntryMode>) => {
      state.entryMode = action.payload;
      // Update existing entries' entry types
      state.entries.forEach(entry => {
        if (action.payload === 'annual') {
          entry.entryType = 'annual-simple';
        } else {
          entry.entryType = 'point-in-time';
          entry.payFrequency = entry.payFrequency ?? DEFAULT_PAY_FREQUENCY;
        }
      });
    },
    
    loadSampleData: (state, action: PayloadAction<SampleEntry[]>) => {
      replaceWithYearlyPay(state, action.payload);
    },
    
    /** Carry pay typed on the landing page into the calculator. Never replaces saved entries. */
    startWithPay: (state, action: PayloadAction<SampleEntry[]>) => {
      if (state.entries.length > 0) return;
      replaceWithYearlyPay(state, action.payload);
    },
    
    clearAllEntries: (state) => {
      state.entries = [];
    },
    
    duplicateEntry: (state, action: PayloadAction<string>) => {
      const entryToDuplicate = state.entries.find(entry => entry.id === action.payload);
      if (entryToDuplicate) {
        const duplicatedEntry: WageEntry = {
          ...entryToDuplicate,
          id: uuidv4(),
          label: entryToDuplicate.label ? `${entryToDuplicate.label} (Copy)` : undefined,
          createdAt: new Date().toISOString()
        };
        state.entries.push(duplicatedEntry);
        sortByDate(state.entries);
      }
    },
    
    // Bulk operations
    updateAllEntryTypes: (state, action: PayloadAction<WageEntry['entryType']>) => {
      state.entries.forEach(entry => {
        entry.entryType = action.payload;
        if (action.payload === 'point-in-time') {
          entry.payFrequency = entry.payFrequency ?? DEFAULT_PAY_FREQUENCY;
        }
      });
    },
    
    // Import/export helpers
    importEntries: (state, action: PayloadAction<ImportWageEntryPayload[]>) => {
      // Validate and add imported entries
      const validEntries = action.payload.filter(entry =>
        entry.date && entry.amount && entry.amount > 0
      );

      const newEntries: WageEntry[] = validEntries.map(entry => ({
        id: uuidv4(),
        date: entry.date,
        amount: entry.amount,
        entryType: entry.entryType,
        // payFrequency is meaningful only for paycheck entries
        ...(entry.entryType === 'point-in-time' && {
          payFrequency: entry.payFrequency ?? DEFAULT_PAY_FREQUENCY
        }),
        label: entry.label,
        createdAt: new Date().toISOString()
      }));

      state.entries = [...state.entries, ...newEntries];
      sortByDate(state.entries);
    },
    
    // Table settings
    updateTableSettings: (state, action: PayloadAction<Partial<WageEntriesState['tableSettings']>>) => {
      state.tableSettings = {
        ...state.tableSettings,
        ...action.payload
      };
    }
  }
});

export const {
  addWageEntry,
  updateWageEntry,
  deleteWageEntry,
  setCountry,
  setEntryMode,
  loadSampleData,
  startWithPay,
  clearAllEntries,
  duplicateEntry,
  updateAllEntryTypes,
  importEntries,
  updateTableSettings
} = wageEntriesSlice.actions;

// Selectors
/**
 * All entries share one mode, and changing it reinterprets every amount, so it can
 * change only when no entry other than the one being edited exists.
 */
export const selectIsEntryModeLocked = (
  state: { wageEntries: WageEntriesState },
  editingId: string | null = null
) => {
  return state.wageEntries.entries.some(entry => entry.id !== editingId);
};

export const selectLockedEntryMode = (state: { wageEntries: WageEntriesState }) => {
  if (state.wageEntries.entries.length === 0) return null;
  // Determine mode from first entry
  const firstEntry = state.wageEntries.entries[0];
  return firstEntry.entryType.includes('annual') ? 'annual' : 'paycheck';
};

export { wageEntriesSlice };