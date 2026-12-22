import React, { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { useAppSelector, useAppDispatch } from '../../store';
import { openWageEntryModal } from '../../store/slices/uiSlice';
import { deleteWageEntry, clearAllEntries } from '../../store/slices/wageEntriesSlice';
import { fetchCPIData, clearError, selectCPIDataByCountry, selectCPIDateRangeByCountry, selectCPILoading } from '../../store/slices/cpiSlice';
import { COUNTRIES, DATE_FORMATS, SUCCESS_MESSAGES } from '../../constants';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { parseDateOnly } from '../../utils/dates';
import { formatMoney } from '../../utils/format';
import { describePeriod, getEntryMetrics } from '../../utils/wageSummary';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Icon } from '../ui/Icon';
import { Tooltip } from '../ui/Tooltip';
import { CalculationDetails } from './CalculationDetails';
import { CSVImportModal } from './CSVImportModal';
import { TableSettings } from './TableSettings';
import { WageEntryListItem, WageEntryTableRow, type WageEntryRowProps } from './WageEntryRow';

const COLUMNS = [
  { name: 'Gross pay', help: 'Your pay before tax, as entered. Paychecks also show the yearly equivalent.' },
  { name: 'Gain/loss', help: 'Change in pay since the previous entry. Paychecks are compared per year.' },
  { name: 'Inflation', help: 'How much prices rose since the previous entry.' },
  { name: 'Real gain/loss', help: 'Change in what your pay can buy since the previous entry.' },
  { name: 'Today’s value', help: 'What this pay is worth in today’s money, per year.' },
];

export const WageEntriesTable: React.FC = () => {
  const dispatch = useAppDispatch();
  const entries = useAppSelector(state => state.wageEntries.entries);
  const country = useAppSelector(state => state.wageEntries.country);
  const entryMode = useAppSelector(state => state.wageEntries.entryMode);
  const calculationType = useAppSelector(state => state.wageEntries.tableSettings.cpiCalculationType);
  const cpiData = useAppSelector(state => selectCPIDataByCountry(state, country));
  const cpiDateRange = useAppSelector(state => selectCPIDateRangeByCountry(state, country));
  const cpiLoading = useAppSelector(selectCPILoading);
  const isWide = useMediaQuery('(min-width: 768px)');

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [openDialog, setOpenDialog] = useState<'clear' | 'settings' | 'import' | null>(null);
  const closeDialog = () => setOpenDialog(null);

  const metrics = useMemo(
    () => getEntryMetrics(entries, cpiData, calculationType),
    [entries, cpiData, calculationType]
  );
  const details = metrics.find(m => m.entry.id === detailsId);
  const deleting = entries.find(entry => entry.id === deletingId);
  const hasEntries = entries.length > 0;

  useEffect(() => {
    if (!expandedId) return;
    const handleEscape = (event: KeyboardEvent) => {
      // An open dialog handles Escape itself, and returns focus to a button in this row
      if (event.key === 'Escape' && !document.querySelector('[aria-modal="true"]')) setExpandedId(null);
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [expandedId]);

  const handleDelete = () => {
    if (deletingId) dispatch(deleteWageEntry(deletingId));
    setDeletingId(null);
    toast.success(SUCCESS_MESSAGES.ENTRY_DELETED);
  };

  const handleClearAll = () => {
    dispatch(clearAllEntries());
    closeDialog();
    toast.success(SUCCESS_MESSAGES.ALL_ENTRIES_CLEARED);
  };

  const handleRefreshCPIData = () => {
    const loadingToast = toast.loading('Refreshing inflation data');
    dispatch(fetchCPIData({ country, forceRefresh: true }))
      .unwrap()
      .then(() => {
        toast.success('Inflation data refreshed', { id: loadingToast });
      })
      .catch(() => {
        // The rejected thunk sets the shared cpi `error`; clear it so a later
        // country switch isn't blocked by this failed refresh. Surface the
        // failure to the user via the toast instead.
        dispatch(clearError());
        toast.error('Couldn’t refresh inflation data', { id: loadingToast });
      });
  };

  const rows = metrics.map((entryMetrics): WageEntryRowProps & { key: string } => {
    const { id } = entryMetrics.entry;
    return {
      key: id,
      metrics: entryMetrics,
      country,
      isExpanded: expandedId === id,
      onToggle: () => setExpandedId(expandedId === id ? null : id),
      onShowDetails: cpiData ? () => setDetailsId(id) : undefined,
      onEdit: () => dispatch(openWageEntryModal(id)),
      onDelete: () => setDeletingId(id),
    };
  });

  return (
    <section aria-labelledby="history">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h2 id="history" className="text-2xl">{hasEntries ? 'Your pay history' : 'Have a spreadsheet?'}</h2>
        <div className="no-print flex items-center gap-1">
          {hasEntries && (
            <>
              {entryMode === 'annual' && (
                <button onClick={() => setOpenDialog('settings')} className="btn-ghost" title="Calculation settings" aria-label="Calculation settings">
                  <Icon name="settings" size={18} />
                </button>
              )}
              <button onClick={() => setOpenDialog('clear')} className="btn-ghost" title="Clear all" aria-label="Clear all entries">
                <Icon name="trash" size={18} />
              </button>
            </>
          )}
          <button onClick={() => setOpenDialog('import')} className={`btn-secondary ${hasEntries ? 'ml-1' : ''}`} title="Import from CSV">
            <Icon name="import" />Import
          </button>
          {hasEntries && (
            <button onClick={() => dispatch(openWageEntryModal())} className="btn-primary ml-1">Add entry</button>
          )}
        </div>
      </div>

      {!hasEntries && (
        <p className="max-w-[62ch] text-secondary">Import a CSV file with a date and an amount on each row. The import window has templates.</p>
      )}

      {hasEntries && (isWide ? (
        <table className="w-full">
          <thead>
            <tr className="text-sm text-muted">
              <th scope="col" className="pb-2 pl-8 text-left font-normal">Date</th>
              {COLUMNS.map(({ name, help }, i) => (
                <th key={name} scope="col" className={`pb-2 pl-4 text-right font-normal ${i === COLUMNS.length - 1 ? 'pr-2' : ''}`}>
                  <Tooltip content={help}>{name}</Tooltip>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{rows.map(({ key, ...row }) => <WageEntryTableRow key={key} {...row} />)}</tbody>
        </table>
      ) : (
        <ul>{rows.map(({ key, ...row }) => <WageEntryListItem key={key} {...row} />)}</ul>
      ))}

      <div className="mt-6 flex items-start justify-between gap-4 border-t border-border pt-4 text-sm text-muted">
        <p>
          Prices: {COUNTRIES[country].cpiSource}
          {cpiDateRange && `, through ${format(parseDateOnly(cpiDateRange.maxDate), 'MMMM yyyy')}`}.
          {hasEntries && entryMode === 'annual' &&
            ` Years use ${calculationType === 'annual-average' ? 'average prices for the year' : 'December prices'}.`}
        </p>
        <button
          onClick={handleRefreshCPIData}
          disabled={cpiLoading}
          className="no-print flex items-center gap-1.5 hover:text-ink disabled:opacity-50"
          aria-label="Refresh inflation data"
        >
          <Icon name="refresh" size={14} className={cpiLoading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      <ConfirmDialog
        isOpen={openDialog === 'clear'}
        onConfirm={handleClearAll}
        onCancel={closeDialog}
        title="Clear all entries?"
        message={`This deletes ${entries.length === 1 ? 'your entry' : `all ${entries.length} entries`}. You can’t undo it.`}
        confirmText="Clear all"
      />
      <ConfirmDialog
        isOpen={!!deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeletingId(null)}
        title="Delete this entry?"
        message={deleting
          ? `${formatMoney(deleting.amount, country)} from ${entryMode === 'annual' ? describePeriod(deleting) : format(parseDateOnly(deleting.date), DATE_FORMATS.DISPLAY)}. You can’t undo it.`
          : ''}
        confirmText="Delete"
      />
      <TableSettings isOpen={openDialog === 'settings'} onClose={closeDialog} />
      <CSVImportModal isOpen={openDialog === 'import'} onClose={closeDialog} />
      {details && (
        <CalculationDetails
          isOpen
          onClose={() => setDetailsId(null)}
          entry={details.entry}
          previousEntry={details.previousEntry}
          cpiData={cpiData}
          calculationType={calculationType}
          country={country}
        />
      )}
    </section>
  );
};
