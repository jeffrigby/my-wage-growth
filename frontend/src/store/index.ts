import { configureStore, combineReducers } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import { cpiSlice } from './slices/cpiSlice';
import { wageEntriesSlice } from './slices/wageEntriesSlice';
import { uiSlice } from './slices/uiSlice';
import { STORAGE_KEYS, DEFAULT_PAY_FREQUENCY } from '../constants';
import { normalizeStoredDate } from '../utils/dates';

// Load initial state from localStorage
const loadState = () => {
  try {
    const serializedState = localStorage.getItem(STORAGE_KEYS.APP_STATE);
    if (!serializedState) return undefined;
    
    const parsedState = JSON.parse(serializedState);
    
    // Migration: Add tableSettings if missing from old localStorage data
    if (parsedState.wageEntries && !parsedState.wageEntries.tableSettings) {
      parsedState.wageEntries.tableSettings = {
        cpiCalculationType: 'annual-average'
      };
    }

    // Migrations: dates saved as ISO timestamps become YYYY-MM-DD, and paycheck
    // entries saved without a payFrequency get the default
    if (parsedState.wageEntries && Array.isArray(parsedState.wageEntries.entries)) {
      for (const entry of parsedState.wageEntries.entries) {
        if (typeof entry?.date === 'string') {
          entry.date = normalizeStoredDate(entry.date);
        }
        if (entry && entry.entryType === 'point-in-time' && entry.payFrequency == null) {
          entry.payFrequency = DEFAULT_PAY_FREQUENCY;
        }
      }
    }

    return parsedState;
  } catch (err) {
    console.warn('Failed to load state from localStorage:', err);
    return undefined;
  }
};

// Create root reducer
const rootReducer = combineReducers({
  cpiData: cpiSlice.reducer,
  wageEntries: wageEntriesSlice.reducer,
  ui: uiSlice.reducer
});

// Configure the store
export const store = configureStore({
  reducer: rootReducer,
  preloadedState: loadState(),
  devTools: import.meta.env.DEV
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

// Save state to localStorage (selective persistence)
const saveState = (state: RootState) => {
  try {
    const stateToSave = {
      wageEntries: state.wageEntries,
      ui: {
        theme: state.ui.theme,
        sampleDataLoaded: state.ui.sampleDataLoaded
      }
    };
    
    const serializedState = JSON.stringify(stateToSave);
    localStorage.setItem(STORAGE_KEYS.APP_STATE, serializedState);
  } catch (err) {
    console.warn('Failed to save state to localStorage:', err);
  }
};

// Simple subscription for persistence
let saveTimeout: number;

const handleStateChange = () => {
  clearTimeout(saveTimeout);
  saveTimeout = window.setTimeout(() => {
    saveState(store.getState());
  }, 500); // 500ms debounce
};

// Subscribe to store changes
store.subscribe(handleStateChange);

// Cleanup listener for page unload (immediate save)
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    clearTimeout(saveTimeout);
    saveState(store.getState());
  });
}

// Typed hooks for use throughout the app
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();