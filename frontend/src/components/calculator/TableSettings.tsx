import React from 'react';
import toast from 'react-hot-toast';
import { useAppSelector, useAppDispatch } from '../../store';
import { updateTableSettings } from '../../store/slices/wageEntriesSlice';
import { Modal } from '../ui/Modal';
import type { TableSettings as TableSettingsType } from '../../types';

interface TableSettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TableSettings: React.FC<TableSettingsProps> = ({ isOpen, onClose }) => {
  const dispatch = useAppDispatch();
  const currentSettings = useAppSelector(state => state.wageEntries.tableSettings);

  const handleChange = (value: TableSettingsType['cpiCalculationType']) => {
    dispatch(updateTableSettings({ cpiCalculationType: value }));
    toast.success(value === 'annual-average' ? 'Using average prices for each year' : 'Using December prices for each year');
    setTimeout(() => onClose(), 300); // Brief delay for user feedback
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Calculation settings"
    >
      <div className="px-6 pt-4 pb-6 space-y-5">
        {/* CPI Calculation Method */}
        <div className="space-y-3">
          <p id="cpi-method" className="text-secondary">Which prices should stand for a year of pay?</p>
          <div role="radiogroup" aria-labelledby="cpi-method" className="space-y-2">
            <label className="flex items-start space-x-3 p-3 rounded-lg border border-border hover:border-muted has-checked:border-primary has-checked:bg-primary-light transition-colors cursor-pointer">
              <input
                type="radio"
                name="cpiCalculationType"
                value="annual-average"
                checked={currentSettings.cpiCalculationType === 'annual-average'}
                onChange={() => handleChange('annual-average')}
                className="mt-1.5 accent-(--primary)"
              />
              <div className="flex-1">
                <div className="font-medium">Average for the year (recommended)</div>
                <div className="text-sm text-secondary">
                  Matches pay you received throughout the year.
                </div>
              </div>
            </label>

            <label className="flex items-start space-x-3 p-3 rounded-lg border border-border hover:border-muted has-checked:border-primary has-checked:bg-primary-light transition-colors cursor-pointer">
              <input
                type="radio"
                name="cpiCalculationType"
                value="december"
                checked={currentSettings.cpiCalculationType === 'december'}
                onChange={() => handleChange('december')}
                className="mt-1.5 accent-(--primary)"
              />
              <div className="flex-1">
                <div className="font-medium">December</div>
                <div className="text-sm text-secondary">
                  Matches your buying power at the end of the year.
                </div>
              </div>
            </label>
          </div>
        </div>

        <p className="text-sm text-muted">Paychecks always use the price index for their own month.</p>
      </div>
    </Modal>
  );
};