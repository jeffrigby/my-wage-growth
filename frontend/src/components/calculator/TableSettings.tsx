import React from 'react';
import toast from 'react-hot-toast';
import { useAppSelector, useAppDispatch } from '../../store';
import { updateTableSettings } from '../../store/slices/wageEntriesSlice';
import { Modal } from '../ui/Modal';

interface TableSettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

const OPTIONS = [
  {
    value: 'annual-average',
    name: 'Average for the year (recommended)',
    help: 'Matches pay you received throughout the year.',
    confirmation: 'Using average prices for each year',
  },
  {
    value: 'december',
    name: 'December',
    help: 'Matches your buying power at the end of the year.',
    confirmation: 'Using December prices for each year',
  },
] as const;

export const TableSettings: React.FC<TableSettingsProps> = ({ isOpen, onClose }) => {
  const dispatch = useAppDispatch();
  const current = useAppSelector(state => state.wageEntries.tableSettings.cpiCalculationType);

  const handleChange = ({ value, confirmation }: (typeof OPTIONS)[number]) => {
    dispatch(updateTableSettings({ cpiCalculationType: value }));
    toast.success(confirmation);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Calculation settings">
      <fieldset className="space-y-3 px-6 pt-4">
        <legend className="float-left mb-3 text-secondary">Which prices should stand for a year of pay?</legend>
        {OPTIONS.map(option => (
          <label
            key={option.value}
            className="clear-both flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 hover:border-muted has-checked:border-primary has-checked:bg-primary-light"
          >
            <input
              type="radio"
              name="cpiCalculationType"
              checked={current === option.value}
              onChange={() => handleChange(option)}
              className="mt-1.5 accent-(--primary)"
            />
            <span>
              <span className="block font-medium">{option.name}</span>
              <span className="block text-sm text-secondary">{option.help}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="flex items-center justify-between gap-4 px-6 pt-4 pb-6">
        <p className="text-sm text-muted">Paychecks always use prices from their own month.</p>
        <button onClick={onClose} className="btn-primary">Done</button>
      </div>
    </Modal>
  );
};
