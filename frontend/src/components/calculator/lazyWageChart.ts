import { lazy, createElement } from 'react';

// Recharts is large, so the page can render its text before the chart code arrives
// Without the catch, a failed download would take the whole page down
export const loadChart = () => import('./WageChart').catch(() => ({
  default: () => createElement('p', { className: 'text-muted' }, 'The chart didn’t load. Reload the page to see it.'),
}));

export const LazyWageChart = lazy(loadChart);
