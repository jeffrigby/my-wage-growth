import React, { useRef, useState } from 'react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { NumericFormat } from 'react-number-format';
import { useAppSelector, useAppDispatch } from '../../store';
import { addWageEntry, updateWageEntry, setEntryMode, selectIsEntryModeLocked } from '../../store/slices/wageEntriesSlice';
import { closeWageEntryModal } from '../../store/slices/uiSlice';
import { selectCPIDateRangeByCountry } from '../../store/slices/cpiSlice';
import { Modal } from '../ui/Modal';
import { COUNTRIES, VALIDATION, ERROR_MESSAGES, DATE_FORMATS, SUCCESS_MESSAGES, PAY_FREQUENCY_OPTIONS, DEFAULT_PAY_FREQUENCY } from '../../constants';
import { annualizeAmount, isAnnual } from '../../utils/inflationCalculator';
import { parseDateOnly } from '../../utils/dates';
import { formatMoney } from '../../utils/format';
import { describeYears, suggestNextYear } from '../../utils/payYears';
import type { EntryMode, PayFrequency } from '../../types';

export const WageEntryModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const isOpen = useAppSelector(state => state.ui.wageEntryModalOpen);
  const editingId = useAppSelector(state => state.ui.editingEntryId);
  const entries = useAppSelector(state => state.wageEntries.entries);
  const country = useAppSelector(state => state.wageEntries.country);
  const globalEntryMode = useAppSelector(state => state.wageEntries.entryMode);
  const dateRange = useAppSelector(state => selectCPIDateRangeByCountry(state, country));

  const countryInfo = COUNTRIES[country];
  const editingEntry = editingId ? entries.find(e => e.id === editingId) : null;

  const entryModeLocked = useAppSelector(state => selectIsEntryModeLocked(state, editingId));

  const [entryMode, setLocalEntryMode] = useState<EntryMode>(globalEntryMode);
  const [date, setDate] = useState('');
  const [amount, setAmount] = useState('');
  const [label, setLabel] = useState('');
  const [payFrequency, setPayFrequency] = useState<PayFrequency>(DEFAULT_PAY_FREQUENCY);
  const [errors, setErrors] = useState<{ date?: string; amount?: string }>({});
  const [lastAdded, setLastAdded] = useState<string | null>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  const money = (value: number) => formatMoney(value, country);
  const isAnnualMode = entryMode === 'annual';
  const latestYear = dateRange?.maxYear ?? VALIDATION.MAX_YEAR;
  const yearsEntered = entries.filter(isAnnual).map(e => parseInt(e.date));
  const amountNum = parseFloat(amount);

  // A second W-2 for the same year belongs in that year's total, not in a row of its own
  const sameYear = isAnnualMode && date.length === 4
    ? entries.find(e => isAnnual(e) && e.id !== editingId && e.date.startsWith(date))
    : undefined;
  const combined = sameYear && amountNum > 0 ? Math.round((sameYear.amount + amountNum) * 100) / 100 : null;

  // Sync form fields from the entry being edited (or reset for a new entry) each
  // time the modal opens. Done during render with a change guard rather than in an
  // effect — React's recommended pattern to avoid setState-triggered cascading renders.
  const [syncedKey, setSyncedKey] = useState<string | null>(null);
  const openKey = isOpen ? (editingId ?? '__new__') : null;

  if (openKey !== syncedKey) {
    setSyncedKey(openKey);
    if (isOpen) {
      if (editingEntry) {
        setLocalEntryMode(isAnnual(editingEntry) ? 'annual' : 'paycheck');
        setDate(isAnnual(editingEntry)
          ? editingEntry.date.split('-')[0]
          : editingEntry.date);
        setAmount(editingEntry.amount.toString());
        setLabel(editingEntry.label || '');
        setPayFrequency(editingEntry.payFrequency ?? DEFAULT_PAY_FREQUENCY);
      } else {
        setLocalEntryMode(globalEntryMode);
        setDate(globalEntryMode === 'annual' ? `${suggestNextYear(yearsEntered, latestYear) ?? ''}` : '');
        setAmount('');
        setLabel('');
        // Default to the most recent existing paycheck entry's frequency (YYYY-MM-DD dates
        // compare lexicographically, so a plain string comparison finds the latest).
        const mostRecent = entries
          .filter(e => !isAnnual(e) && e.payFrequency)
          .reduce<typeof entries[number] | null>(
            (latest, e) => (!latest || e.date > latest.date ? e : latest),
            null
          );
        setPayFrequency(mostRecent?.payFrequency ?? DEFAULT_PAY_FREQUENCY);
      }
      setErrors({});
      setLastAdded(null);
    }
  }

  const handleClose = () => {
    dispatch(closeWageEntryModal());
  };

  const validateForm = (): boolean => {
    const newErrors: typeof errors = {};

    if (!date) {
      newErrors.date = 'Required';
    } else {
      const year = entryMode === 'annual' ? parseInt(date) : parseDateOnly(date).getFullYear();

      // Unreadable dates must never be saved: the table can't render them
      if (isNaN(year) || year < 1000 || year > 9999) {
        newErrors.date = 'Enter a four-digit year';
      } else if (year > VALIDATION.MAX_YEAR + 1) {
        newErrors.date = `Enter ${VALIDATION.MAX_YEAR + 1} or earlier`;
      } else if (editingEntry && sameYear) {
        newErrors.date = `You already have pay for ${year}`;
      } else if (dateRange) {
        if (year < dateRange.minYear) {
          newErrors.date = `CPI data available from ${dateRange.minYear}`;
        }
      } else if (year < VALIDATION.MIN_YEAR) {
        newErrors.date = `Year must be ${VALIDATION.MIN_YEAR} or later`;
      }

      if (entryMode === 'paycheck' && dateRange && !newErrors.date) {
        if (date.slice(0, 7) < dateRange.minDate) {
          const minDateFormatted = format(parseDateOnly(dateRange.minDate), DATE_FORMATS.DISPLAY_MONTH_YEAR);
          newErrors.date = `CPI data available from ${minDateFormatted}`;
        }
      }
    }

    if (!amount || isNaN(amountNum)) {
      newErrors.amount = 'Required';
    } else if (amountNum < VALIDATION.MIN_WAGE_AMOUNT) {
      newErrors.amount = ERROR_MESSAGES.AMOUNT_TOO_LOW;
    } else if (amountNum > VALIDATION.MAX_WAGE_AMOUNT) {
      newErrors.amount = ERROR_MESSAGES.AMOUNT_TOO_HIGH;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  /** Save the form. Adding can keep the window open, ready for the next year or paycheck. */
  const save = ({ keepOpen = false, replace = false } = {}) => {
    if (!validateForm()) return;

    const entryData = {
      date: isAnnualMode ? `${parseInt(date)}-01-01` : date,
      amount: amountNum,
      label: label.trim() || undefined,
      ...(!isAnnualMode && { payFrequency })
    };

    if (entryMode !== globalEntryMode) {
      dispatch(setEntryMode(entryMode));
    }

    if (editingEntry) {
      dispatch(updateWageEntry({ id: editingEntry.id, updates: entryData }));
    } else if (sameYear) {
      dispatch(updateWageEntry({
        id: sameYear.id,
        updates: { amount: replace ? amountNum : combined!, label: entryData.label ?? sameYear.label }
      }));
    } else {
      dispatch(addWageEntry(entryData));
    }

    if (!keepOpen) {
      toast.success(editingEntry || sameYear ? SUCCESS_MESSAGES.ENTRY_UPDATED : SUCCESS_MESSAGES.ENTRY_ADDED);
      handleClose();
      return;
    }

    const total = sameYear && !replace ? combined! : amountNum;
    setLastAdded(isAnnualMode
      ? `${date} saved: ${money(total)}.`
      : `${format(parseDateOnly(date), DATE_FORMATS.DISPLAY)} saved: ${money(amountNum)}.`);
    const nextYear = isAnnualMode ? suggestNextYear([...yearsEntered, parseInt(date)], latestYear, parseInt(date)) : null;
    setDate(nextYear ? `${nextYear}` : '');
    setAmount('');
    setLabel('');
    (nextYear ? amountRef : dateRef).current?.focus();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    save({ keepOpen: !editingEntry });
  };

  const handleEntryModeChange = (mode: EntryMode) => {
    setLocalEntryMode(mode);
    setDate('');
    setErrors({});
  };

  const annualizedPreview =
    entryMode === 'paycheck' && amountNum > 0
      ? annualizeAmount(amountNum, payFrequency)
      : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={`${editingEntry ? 'Edit' : 'Add'} ${isAnnualMode ? 'a year of pay' : 'a paycheck'}`}
    >
      <form onSubmit={handleSubmit} className="px-6 pt-4 pb-6 space-y-5">
        {!editingEntry && entries.length > 0 && (
          <p className="text-sm text-secondary" aria-live="polite">
            {lastAdded && <strong className="block font-semibold text-ink">{lastAdded}</strong>}
            {isAnnualMode
              ? `Years so far: ${describeYears(yearsEntered)}`
              : `${entries.length} ${entries.length === 1 ? 'paycheck' : 'paychecks'} so far`}
          </p>
        )}

        {/* Entry mode, until the first entry settles it */}
        {!entryModeLocked && (
          <div className="space-y-2">
            <p id="entry-type-label" className="text-sm font-medium text-secondary">What do you have?</p>
            <div role="group" aria-labelledby="entry-type-label" className="grid grid-cols-2 gap-2">
              {(['annual', 'paycheck'] as const).map(mode => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => handleEntryModeChange(mode)}
                  aria-pressed={entryMode === mode}
                  className={`p-3 rounded-md border text-sm font-medium transition-all ${
                    entryMode === mode
                      ? 'border-primary bg-primary-light text-primary'
                      : 'border-border hover:border-muted'
                  }`}
                >
                  {mode === 'annual' ? 'Yearly pay' : 'Paychecks'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Date */}
        <div className="space-y-1.5">
          <label htmlFor="date" className="text-sm font-medium text-secondary">
            {entryMode === 'annual' ? 'Year' : 'Date'}
          </label>
          {isAnnualMode ? (
            <input
              id="date"
              ref={dateRef}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={date}
              onChange={(e) => setDate(e.target.value.replace(/\D/g, ''))}
              onFocus={(e) => e.target.select()}
              aria-invalid={!!errors.date}
              placeholder="YYYY"
            />
          ) : (
            <input
              id="date"
              ref={dateRef}
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-invalid={!!errors.date}
              min={dateRange ? `${dateRange.minDate}-01` : undefined}
            />
          )}
          {errors.date && (
            <p className="text-xs text-error">{errors.date}</p>
          )}
        </div>

        {/* Amount */}
        <div className="space-y-1.5">
          <label htmlFor="amount" className="text-sm font-medium text-secondary">
            Gross pay{isAnnualMode && ' for the year'}
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none">
              {countryInfo.currencySymbol}
            </span>
            <NumericFormat
              id="amount"
              getInputRef={amountRef}
              inputMode="decimal"
              autoComplete="off"
              thousandSeparator
              decimalScale={2}
              allowNegative={false}
              value={amount}
              onValueChange={({ value }) => setAmount(value)}
              data-autofocus={date ? '' : undefined}
              aria-invalid={!!errors.amount}
              className={countryInfo.currencySymbol.length > 1 ? 'pl-16' : 'pl-10'}
              placeholder="0"
            />
          </div>
          {errors.amount && (
            <p className="text-xs text-error">{errors.amount}</p>
          )}
          {sameYear && !editingEntry && (
            <p className="text-sm text-warning">
              {date} already has {money(sameYear.amount)}.{' '}
              {combined ? `Added together, that makes ${money(combined)}.` : 'If you had a second job, enter its pay to add it.'}
            </p>
          )}
          <div className="text-xs text-muted">
            <p>
              {entryMode === 'annual' ? (
                <>
                  Everything you were paid before tax, including bonuses.{' '}
                  {country === 'US' && 'On a W-2, use “Gross Pay” if it’s printed there, or Box 5 if not.'}
                  {country === 'CA' && 'On a T4 slip, use Box 14.'}
                  {country === 'UK' && 'On a P60, use the total for the year.'}
                </>
              ) : (
                <>
                  Enter your gross (pre-tax) paycheck amount before any deductions.{' '}
                  {country === 'US' && 'Check the "Gross Pay" line on your pay stub, not the "Net Pay" you receive.'}
                  {country === 'CA' && 'Check the "Gross Earnings" on your pay stub, before CPP/EI deductions.'}
                  {country === 'UK' && 'Check "Gross Pay" on your payslip, before PAYE and NI deductions.'}
                </>
              )}{' '}
              <a
                href="/help/pre-tax"
                target="_blank"
                rel="noopener noreferrer"
                className="link"
              >
                Where to find your pre-tax pay
              </a>
            </p>
          </div>
        </div>

        {/* Pay Frequency (paycheck mode only) */}
        {entryMode === 'paycheck' && (
          <div className="space-y-1.5">
            <p id="pay-frequency-label" className="text-sm font-medium text-secondary">Pay frequency</p>
            <div role="group" aria-labelledby="pay-frequency-label" className="grid grid-cols-2 gap-2">
              {PAY_FREQUENCY_OPTIONS.map(option => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setPayFrequency(option.value)}
                  aria-pressed={payFrequency === option.value}
                  className={`p-3 rounded-md border text-sm font-medium transition-all ${
                    payFrequency === option.value
                      ? 'border-primary bg-primary-light text-primary'
                      : 'border-border hover:border-muted'
                  }`}
                >
                  {option.label}
                  <span className="block text-xs text-muted font-normal">
                    {option.periodsPerYear} / year
                  </span>
                </button>
              ))}
            </div>
            {annualizedPreview !== null && (
              <p className="text-xs text-muted">
                ≈ {formatMoney(annualizedPreview, country)}/yr
              </p>
            )}
          </div>
        )}

        {/* Label */}
        <div className="space-y-1.5">
          <label htmlFor="label" className="text-sm font-medium text-secondary">
            Label <span className="text-muted">(optional)</span>
          </label>
          <input
            id="label"
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={entryMode === 'annual' ? 'e.g., Starting salary' : 'e.g., January paycheck'}
            maxLength={50}
          />
        </div>

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          <button type="submit" className="flex-1 btn-primary px-3 py-2.5">
            {editingEntry ? 'Save changes' : !isAnnualMode ? 'Add paycheck' : `Add ${sameYear ? 'to ' : ''}${date.length === 4 ? date : 'year'}`}
          </button>
          {!editingEntry && amount ? (
            <button type="button" onClick={() => save({ replace: !!sameYear, keepOpen: !!sameYear })} className="flex-1 btn-secondary px-3 py-2.5">
              {sameYear ? `Replace ${date}` : 'Add and close'}
            </button>
          ) : (
            <button type="button" onClick={handleClose} className="flex-1 btn-secondary px-3 py-2.5">
              {lastAdded ? 'Done' : 'Cancel'}
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
};
