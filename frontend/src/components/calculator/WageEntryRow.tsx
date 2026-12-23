import React from 'react';
import { PAY_FREQUENCIES } from '../../constants';
import { Icon } from '../ui/Icon';
import { formatMoney } from '../../utils/format';
import { formatPercentage, getAnnualizedAmount, getEntryPayFrequency, getPercentageColorClass, isAnnual } from '../../utils/inflationCalculator';
import { formatEntryDate, type EntryMetrics } from '../../utils/wageSummary';

interface WageEntryRowProps {
  metrics: EntryMetrics;
  country: string;
  isExpanded: boolean;
  onToggle: () => void;
  onShowDetails?: () => void; // Absent until CPI data has loaded
  onEdit: () => void;
  onDelete: () => void;
}

const describe = ({ metrics: { entry, previousEntry, todaysValue }, country }: WageEntryRowProps) => {
  const annual = isAnnual(entry);
  const skipsYears = annual && previousEntry && parseInt(entry.date) - parseInt(previousEntry.date) > 1;
  return {
    date: formatEntryDate(entry),
    // Its changes then cover more than the one year
    since: skipsYears ? `Compared with ${formatEntryDate(previousEntry)}` : null,
    pay: formatMoney(entry.amount, country),
    payNote: annual
      ? null
      : `${PAY_FREQUENCIES[getEntryPayFrequency(entry)].label}, ${formatMoney(getAnnualizedAmount(entry), country)} a year`,
    today: todaysValue === null ? '—' : `${formatMoney(todaysValue, country)}${annual ? '' : '/yr'}`,
  };
};

const EntryActions: React.FC<WageEntryRowProps> = ({ onShowDetails, onEdit, onDelete }) => (
  <div className="flex justify-end gap-1">
    {onShowDetails && (
      <button onClick={onShowDetails} className="btn-ghost"><Icon name="details" />Details</button>
    )}
    <button onClick={onEdit} className="btn-ghost"><Icon name="edit" />Edit</button>
    <button onClick={onDelete} className="btn-ghost text-error hover:text-error"><Icon name="trash" />Delete</button>
  </div>
);

const ToggleIcon: React.FC<{ isExpanded: boolean }> = ({ isExpanded }) => (
  <Icon name="chevron" className={`text-muted transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
);

/** One entry as a table row, with a drawer of actions below it. */
export const WageEntryTableRow: React.FC<WageEntryRowProps> = props => {
  const { metrics, isExpanded, onToggle } = props;
  const { entry, nominalChange, inflationRate, realChange } = metrics;
  const { date, since, pay, payNote, today } = describe(props);
  const cell = 'py-3.5 pl-4 text-right align-top tabular-nums';

  return (
    <>
      <tr
        className={`cursor-pointer border-t border-border ${isExpanded ? 'bg-subtle' : 'hover:bg-subtle'}`}
        onClick={onToggle}
      >
        <th scope="row" className="py-3.5 pl-2 text-left align-top font-medium">
          {/* The click bubbles to the row, which toggles */}
          <button className="flex items-center gap-2" aria-expanded={isExpanded} aria-label={`${date}, show actions`}>
            <ToggleIcon isExpanded={isExpanded} />
            {date}
          </button>
          {entry.label && <span className="ml-6 block text-sm font-normal text-muted">{entry.label}</span>}
          {since && <span className="ml-6 block text-sm font-normal text-muted">{since}</span>}
        </th>
        <td className={cell}>
          {pay}
          {payNote && <span className="block text-sm text-muted">{payNote}</span>}
        </td>
        <td className={`${cell} ${getPercentageColorClass(nominalChange)}`}>{formatPercentage(nominalChange)}</td>
        <td className={`${cell} text-secondary`}>{formatPercentage(inflationRate)}</td>
        <td className={`${cell} font-semibold ${getPercentageColorClass(realChange)}`}>{formatPercentage(realChange)}</td>
        <td className={`${cell} pr-2`}>{today}</td>
      </tr>
      {isExpanded && (
        <tr className="bg-subtle">
          <td colSpan={6} className="pb-2"><EntryActions {...props} /></td>
        </tr>
      )}
    </>
  );
};

/** One entry stacked for narrow screens, showing the same figures as the table row. */
export const WageEntryListItem: React.FC<WageEntryRowProps> = props => {
  const { metrics, isExpanded, onToggle } = props;
  const { entry, previousEntry, nominalChange, inflationRate, realChange } = metrics;
  const { date, since, pay, payNote, today } = describe(props);

  const figure = (label: string, value: string, color = '') => (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className={`tabular-nums ${color}`}>{value}</dd>
    </div>
  );

  return (
    <li className="border-t border-border py-4">
      <button className="flex w-full items-start gap-2 text-left" aria-expanded={isExpanded} onClick={onToggle}>
        <span className="flex-1">
          <span className="block font-medium">{date}</span>
          {entry.label && <span className="block text-sm text-muted">{entry.label}</span>}
          {since && <span className="block text-sm text-muted">{since}</span>}
        </span>
        <span className="text-right">
          <span className="block font-medium tabular-nums">{pay}</span>
          {payNote && <span className="block text-sm text-muted">{payNote}</span>}
        </span>
        <span className="mt-1"><ToggleIcon isExpanded={isExpanded} /></span>
        <span className="sr-only">Show actions</span>
      </button>
      <dl className="mt-2 mr-6 text-[0.9375rem]">
        {previousEntry && (
          <>
            {figure('Gain/loss', formatPercentage(nominalChange), getPercentageColorClass(nominalChange))}
            {figure('Inflation', formatPercentage(inflationRate), 'text-secondary')}
            {figure('Real gain/loss', formatPercentage(realChange), `font-semibold ${getPercentageColorClass(realChange)}`)}
          </>
        )}
        {figure('Today’s value', today)}
      </dl>
      {isExpanded && <div className="mt-2 -mr-2"><EntryActions {...props} /></div>}
    </li>
  );
};
