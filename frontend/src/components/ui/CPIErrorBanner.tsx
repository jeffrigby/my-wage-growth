import React from 'react';

interface CPIErrorBannerProps {
  error: string;
  onRetry: () => void;
}

/** Entries can still be added without CPI data, so this doesn't block the page. */
export const CPIErrorBanner: React.FC<CPIErrorBannerProps> = ({ error, onRetry }) => (
  <div role="alert" className="border-b border-border bg-surface">
    <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
      <p>
        <strong className="font-semibold">Inflation data didn’t load ({error}).</strong>{' '}
        <span className="text-secondary">Check your connection, then try again. Your entries are safe.</span>
      </p>
      <button onClick={onRetry} className="btn-secondary">Try again</button>
    </div>
  </div>
);
