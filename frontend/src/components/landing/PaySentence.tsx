import React, { useRef } from 'react';
import { NumericFormat } from 'react-number-format';
import { VALIDATION } from '../../constants';

interface AmountProps {
  label: string;
  symbol: string;
  value: number;
  onChange: (value: number) => void;
}

/** A yearly amount, in whole units. */
const Amount: React.FC<AmountProps> = ({ label, symbol, value, onChange }) => {
  const justFocused = useRef(false);

  return (
    <span className="whitespace-nowrap">
      {symbol}
      <NumericFormat
        aria-label={label}
        className="blank"
        // For browsers that can't fit a field to its text
        style={{ '--fallback-width': `${Math.max(2, value.toLocaleString('en-US').length) + 0.35}ch` } as React.CSSProperties}
        inputMode="numeric"
        autoComplete="off"
        value={value || ''}
        thousandSeparator
        decimalScale={0}
        allowNegative={false}
        isAllowed={({ floatValue = 0 }) => floatValue <= VALIDATION.MAX_WAGE_AMOUNT}
        // The first click or tab selects the amount, so typing replaces it. A click places
        // the caret after focus and would undo the selection, so select again once it ends.
        onMouseDown={event => {
          justFocused.current = document.activeElement !== event.currentTarget;
        }}
        onClick={event => {
          const field = event.currentTarget;
          if (justFocused.current && field.selectionStart === field.selectionEnd) field.select();
        }}
        onFocus={(event: React.FocusEvent<HTMLInputElement>) => event.target.select()}
        onValueChange={({ floatValue = 0 }, { source }) => {
          if (source === 'event') onChange(floatValue);
        }}
      />
    </span>
  );
};

interface YearSelectProps {
  label: string;
  value: number;
  from: number;
  to: number;
  onChange: (year: number) => void;
}

export const YearSelect: React.FC<YearSelectProps> = ({ label, value, from, to, onChange }) => (
  <span className="relative inline-block">
    <select aria-label={label} className="blank" value={value} onChange={event => onChange(Number(event.target.value))}>
      {Array.from({ length: to - from + 1 }, (_, i) => to - i).map(year => <option key={year}>{year}</option>)}
    </select>
    <svg viewBox="0 0 12 8" className="pointer-events-none absolute right-[0.15em] top-1/2 w-[0.5em] -translate-y-1/3" aria-hidden="true">
      <path d="M1 1l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2.4" />
    </svg>
  </span>
);

export interface Pay {
  oldPay: number;
  year: number;
  newPay: number;
}

interface PaySentenceProps {
  pay: Pay;
  symbol: string;
  latestYear: number;
  onChange: (change: Partial<Pay>) => void;
}

/** The calculator's smallest version: two amounts and a year, in a sentence. */
export const PaySentence: React.FC<PaySentenceProps> = ({ pay, symbol, latestYear, onChange }) => (
  <p className="text-[clamp(1.375rem,2.5vw,2.25rem)] leading-[1.6]">
    I made <Amount label="Your old yearly pay" symbol={symbol} value={pay.oldPay} onChange={oldPay => onChange({ oldPay })} /> in{' '}
    <YearSelect label="The year you earned it" value={pay.year} from={VALIDATION.MIN_YEAR} to={latestYear - 1} onChange={year => onChange({ year })} />.{' '}
    Now I make <Amount label="Your yearly pay now" symbol={symbol} value={pay.newPay} onChange={newPay => onChange({ newPay })} />.
  </p>
);
