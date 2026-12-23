import React, { useState, useCallback, useRef } from 'react';
import toast from 'react-hot-toast';
import { useAppSelector, useAppDispatch } from '../../store';
import { importEntries, setEntryMode } from '../../store/slices/wageEntriesSlice';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { VALIDATION, PAY_FREQUENCIES } from '../../constants';
import {
  parseCSV,
  checkEntryModeConflict,
  convertToWageEntries,
  mergeYears,
  generateTemplateCSV,
  downloadCSV,
  type ParseResult,
  type ParsedRow
} from '../../utils/csvParser';
import { formatMoney } from '../../utils/format';
import { describeYears } from '../../utils/payYears';

interface CSVImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CSVImportModal: React.FC<CSVImportModalProps> = ({ isOpen, onClose }) => {
  const dispatch = useAppDispatch();
  const entries = useAppSelector(state => state.wageEntries.entries);
  const country = useAppSelector(state => state.wageEntries.country);
  const entryMode = useAppSelector(state => state.wageEntries.entryMode);

  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasExistingEntries = entries.length > 0;
  const modeConflict = parseResult?.detectedMode
    ? checkEntryModeConflict(parseResult.detectedMode, entryMode, hasExistingEntries)
    : null;

  const remainingSlots = VALIDATION.MAX_ENTRIES - entries.length;
  const mode = parseResult?.detectedMode;
  const converted = parseResult && !modeConflict && (mode === 'annual' || mode === 'paycheck')
    ? convertToWageEntries(parseResult.rows, mode)
    : [];
  const { entries: toImport, skipped, combined } = mode === 'annual'
    ? mergeYears(converted, entries)
    : { entries: converted, skipped: [], combined: [] };
  const importableCount = Math.min(toImport.length, remainingSlots);
  const wouldExceedLimit = toImport.length > remainingSlots;

  const handleFile = useCallback((file: File) => {
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      const result = parseCSV(content);
      setParseResult(result);
    };
    reader.onerror = () => {
      toast.error('Failed to read file');
      setParseResult(null);
    };
    reader.readAsText(file);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const file = e.dataTransfer.files[0];
    if (file && (file.type === 'text/csv' || file.name.endsWith('.csv'))) {
      handleFile(file);
    } else {
      toast.error('Please drop a CSV file');
    }
  }, [handleFile]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFile(file);
    }
  }, [handleFile]);

  const handleBrowseClick = () => {
    fileInputRef.current?.click();
  };

  const handleDownloadTemplate = (mode: 'annual' | 'paycheck') => {
    const content = generateTemplateCSV(mode);
    const filename = mode === 'annual' ? 'wage-template-annual.csv' : 'wage-template-paycheck.csv';
    downloadCSV(content, filename);
    toast.success('Template downloaded');
  };

  const handleImport = () => {
    if (importableCount === 0 || (mode !== 'annual' && mode !== 'paycheck')) return;

    if (!hasExistingEntries) {
      dispatch(setEntryMode(mode));
    }
    dispatch(importEntries(toImport.slice(0, remainingSlots)));
    toast.success(`Imported ${countLabel}`);
    handleClose();
  };

  const handleClose = () => {
    setParseResult(null);
    setFileName(null);
    setIsDragging(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onClose();
  };

  const handleReset = () => {
    setParseResult(null);
    setFileName(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const isSkipped = (row: ParsedRow) => row.isValid && skipped.includes(parseInt(row.date));
  const unit = mode === 'annual' ? 'year' : 'paycheck';
  const countLabel = `${importableCount} ${unit}${importableCount === 1 ? '' : 's'}`;
  const formatAmount = (amount: number) => formatMoney(amount, country, Number.isInteger(amount) ? 0 : 2);

  const getModeLabel = (mode: 'annual' | 'paycheck' | 'mixed' | null) => {
    if (mode === 'annual') return 'Yearly pay';
    if (mode === 'paycheck') return 'Paychecks';
    if (mode === 'mixed') return 'Mixed date formats (invalid)';
    return 'Unknown';
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Import from CSV"
      className="max-w-lg"
    >
      <div className="px-6 pt-4 pb-6 space-y-5">
        {/* Template Downloads */}
        {!parseResult && (
          <div className="space-y-2">
            <p className="text-sm text-secondary">
              Download a template to see the expected format:
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => handleDownloadTemplate('annual')}
                className="btn-secondary"
              >
                <Icon name="download" />
                Annual template
              </button>
              <button
                type="button"
                onClick={() => handleDownloadTemplate('paycheck')}
                className="btn-secondary"
              >
                <Icon name="download" />
                Paycheck template
              </button>
            </div>
          </div>
        )}

        {/* File Upload Zone */}
        {!parseResult ? (
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              isDragging
                ? 'border-primary bg-primary-light'
                : 'border-border hover:border-muted'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileSelect}
              className="hidden"
            />
            <svg className="w-10 h-10 mx-auto mb-3 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            <p className="text-secondary mb-2">
              Drag and drop a CSV file here
            </p>
            <button
              type="button"
              onClick={handleBrowseClick}
              className="btn-primary"
            >
              Choose file
            </button>
            <p className="text-xs text-muted mt-3">
              CSV with columns: date, amount, label (optional), frequency (optional, paycheck only)
            </p>
          </div>
        ) : (
          /* Preview Section */
          <div className="space-y-4">
            {/* File Info */}
            <div className="flex items-center justify-between bg-subtle rounded-lg p-3">
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <div>
                  <p className="text-sm font-medium">{fileName}</p>
                  <p className="text-xs text-muted">
                    {parseResult.validCount} valid, {parseResult.errorCount} with errors
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="text-sm text-muted hover:text-ink"
              >
                Change file
              </button>
            </div>

            {/* Detected Mode */}
            {parseResult.detectedMode && (
              <p className="text-sm text-secondary">
                Detected: <span className="font-medium">{getModeLabel(parseResult.detectedMode)}</span>
              </p>
            )}

            {/* Global Errors */}
            {parseResult.globalErrors.length > 0 && (
              <div className="border border-error/40 bg-error/5 rounded-lg p-3">
                {parseResult.globalErrors.map((error, i) => (
                  <p key={i} className="text-sm text-negative">{error}</p>
                ))}
              </div>
            )}

            {/* Mode Conflict Warning */}
            {modeConflict && (
              <div className="border border-warning/40 bg-warning/5 rounded-lg p-3">
                <p className="text-sm text-warning">{modeConflict}</p>
              </div>
            )}

            {/* Limit Warning */}
            {wouldExceedLimit && (
              <div className="border border-warning/40 bg-warning/5 rounded-lg p-3">
                <p className="text-sm text-warning">
                  Only {remainingSlots} {remainingSlots === 1 ? 'entry' : 'entries'} can be imported (max {VALIDATION.MAX_ENTRIES} total).
                </p>
              </div>
            )}

            {/* How repeated years are handled */}
            {(skipped.length > 0 || combined.length > 0) && (
              <div className="space-y-1 rounded-lg bg-subtle p-3 text-sm">
                {skipped.length > 0 && (
                  <p>You already have pay for {describeYears(skipped)}, so {skipped.length === 1 ? 'that year is' : 'those years are'} skipped.</p>
                )}
                {combined.length > 0 && (
                  <p>{describeYears(combined)} {combined.length === 1 ? 'has' : 'have'} more than one row. The amounts are added together.</p>
                )}
              </div>
            )}

            {/* Preview Table */}
            {parseResult.rows.length > 0 && (
              <div className="border border-border rounded-lg overflow-hidden">
                <div className="max-h-64 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-subtle sticky top-0">
                      <tr>
                        <th className="text-left px-2 py-2 font-medium text-secondary">#</th>
                        <th className="text-left px-2 py-2 font-medium text-secondary">Date</th>
                        <th className="text-right px-2 py-2 font-medium text-secondary">Gross pay</th>
                        {parseResult.detectedMode === 'paycheck' && (
                          <th className="text-left px-2 py-2 font-medium text-secondary">Frequency</th>
                        )}
                        <th className="hidden sm:table-cell text-left px-2 py-2 font-medium text-secondary">Label</th>
                        <th className="text-center px-2 py-2 font-medium text-secondary"><span className="sr-only">Status</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {parseResult.rows.map((row: ParsedRow) => (
                        <tr
                          key={row.rowNumber}
                          className={`border-t border-border ${
                            !row.isValid ? 'bg-error/5' : isSkipped(row) ? 'text-muted' : ''
                          }`}
                        >
                          <td className="px-2 py-2 text-muted">{row.rowNumber}</td>
                          <td className="px-2 py-2">{row.date || '-'}</td>
                          <td className="px-2 py-2 text-right tabular-nums">
                            {row.amount > 0 ? formatAmount(row.amount) : '-'}
                          </td>
                          {parseResult.detectedMode === 'paycheck' && (
                            <td className="px-2 py-2 text-muted">
                              {row.payFrequency ? PAY_FREQUENCIES[row.payFrequency].label : '-'}
                            </td>
                          )}
                          <td className="hidden sm:table-cell px-2 py-2 text-muted truncate max-w-24">
                            {row.label || '-'}
                          </td>
                          <td className="px-2 py-2 text-center">
                            {isSkipped(row) ? 'Skipped' : row.isValid ? (
                              <span className="inline-flex items-center text-positive">
                                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center text-error"
                                title={row.errors.join(', ')}
                              >
                                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                                </svg>
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Row Errors */}
            {parseResult.rows.some(r => !r.isValid) && (
              <div className="text-xs text-muted space-y-1">
                {parseResult.rows
                  .filter(r => !r.isValid)
                  .slice(0, 3)
                  .map(row => (
                    <p key={row.rowNumber}>
                      Row {row.rowNumber}: {row.errors.join(', ')}
                    </p>
                  ))}
                {parseResult.rows.filter(r => !r.isValid).length > 3 && (
                  <p>...and {parseResult.rows.filter(r => !r.isValid).length - 3} more errors</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          {parseResult ? (
            <>
              <button
                type="button"
                onClick={handleImport}
                disabled={importableCount === 0}
                className="flex-1 btn-primary px-3 py-2.5"
              >
                {importableCount === 0 ? 'Nothing to import' : `Import ${countLabel}`}
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="flex-1 btn-secondary px-3 py-2.5"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 btn-secondary px-3 py-2.5"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
};
