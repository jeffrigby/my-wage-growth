import React from 'react';
import { format } from 'date-fns';
import { Area, CartesianGrid, ComposedChart, Line, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts';
import { DATE_FORMATS } from '../../constants';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { formatMoney } from '../../utils/format';
import { getMoneyTicks, getTimeTicks, type ChartPoint } from '../../utils/wageSummary';

interface WageChartProps {
  points: ChartPoint[];
  country: string;
  payLabel?: string;
}

const LINE = 'inline-block w-5 h-0.5 rounded-full shrink-0';
const SWATCH = 'inline-block w-3 h-3 rounded-sm opacity-30 shrink-0';

const LegendItem: React.FC<{ mark: string; color: string; children: React.ReactNode }> = ({ mark, color, children }) => (
  <li className="flex items-center gap-2">
    <span className={mark} style={{ background: `var(${color})` }} aria-hidden="true" />
    {children}
  </li>
);

const compact = (amount: number, country: string) => {
  if (amount >= 1e6) return `${formatMoney(amount / 1e6, country, amount % 1e6 ? 1 : 0)}M`;
  if (amount >= 10000) return `${formatMoney(amount / 1000, country, amount % 1000 ? 1 : 0)}K`;
  return formatMoney(amount, country);
};

const ChartTooltip: React.FC<Partial<TooltipContentProps> & { country: string; payLabel: string }> = ({ active, payload, country, payLabel }) => {
  const point = payload?.[0]?.payload as ChartPoint | undefined;
  if (!active || !point) return null;
  const gap = point.pay - point.needed;

  const row = (mark: React.ReactNode, label: string, value: string) => (
    <div className="flex items-center justify-between gap-6">
      <dt className="flex items-center gap-2 text-secondary">{mark}{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );

  return (
    <div className="rounded-md border border-border bg-surface px-3.5 py-2.5 text-sm shadow-(--shadow)">
      <p className="mb-1 font-medium">{format(point.time, DATE_FORMATS.DISPLAY_LONG_MONTH)}</p>
      <dl>
        {row(<span className={LINE} style={{ background: 'var(--chart-pay)' }} />, payLabel, formatMoney(point.pay, country))}
        {row(<span className={LINE} style={{ background: 'var(--chart-prices)' }} />, 'Needed', formatMoney(point.needed, country))}
        {row(
          <span className={`${SWATCH} mx-1`} style={{ background: `var(${gap < 0 ? '--chart-behind' : '--chart-ahead'})` }} />,
          gap < 0 ? 'Behind' : 'Ahead',
          formatMoney(Math.abs(gap), country)
        )}
      </dl>
    </div>
  );
};

/** Pay steps up at each entry while prices climb month by month; the shading is the gap. */
const WageChart: React.FC<WageChartProps> = ({ points, country, payLabel = 'Your pay' }) => {
  const isWide = useMediaQuery('(min-width: 640px)');
  const ticks = getTimeTicks(points, isWide ? 9 : 5);
  const moneyTicks = getMoneyTicks(points);
  const showMonths = ticks.some(time => new Date(time).getMonth() !== 0);
  // A gap under 1% is too thin to see, so it gets no legend entry
  const isAhead = points.some(p => p.pay > p.needed * 1.01);
  // Redrawing over 500 points a frame stutters; otherwise follow the reduced-motion setting
  const animation = { isAnimationActive: points.length > 500 ? false : 'auto', animationDuration: 700 } as const;
  const isBehind = points.some(p => p.pay < p.needed * 0.99);

  return (
    <>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm sm:gap-x-5 text-secondary">
        <LegendItem mark={LINE} color="--chart-pay">{payLabel}</LegendItem>
        <LegendItem mark={LINE} color="--chart-prices">Needed to keep up with prices</LegendItem>
        {isAhead && <LegendItem mark={SWATCH} color="--chart-ahead">Ahead</LegendItem>}
        {isBehind && <LegendItem mark={SWATCH} color="--chart-behind">Behind</LegendItem>}
      </ul>
      <ComposedChart
        data={points}
        responsive
        style={{ width: '100%', height: isWide ? 300 : 240 }}
        margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
      >
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis
          dataKey="time"
          type="number"
          scale="time"
          domain={['dataMin', 'dataMax']}
          ticks={ticks}
          tickFormatter={(time: number) =>
            format(time, showMonths ? DATE_FORMATS.DISPLAY_MONTH_YEAR : DATE_FORMATS.DISPLAY_YEAR_ONLY)}
          tick={{ fill: 'var(--text-muted)', fontSize: 13 }}
          tickLine={false}
          axisLine={{ stroke: 'var(--border)' }}
          tickMargin={8}
        />
        <YAxis
          domain={[moneyTicks[0], moneyTicks[moneyTicks.length - 1]]}
          ticks={moneyTicks}
          interval={0}
          tickFormatter={(amount: number) => compact(amount, country)}
          tick={{ fill: 'var(--text-muted)', fontSize: 13 }}
          tickLine={false}
          axisLine={false}
          width="auto"
        />
        <Tooltip
          content={props => <ChartTooltip active={props.active} payload={props.payload} country={country} payLabel={payLabel} />}
          cursor={{ stroke: 'var(--text-muted)', strokeWidth: 1 }}
        />
        <Area dataKey="ahead" stroke="none" fill="var(--chart-ahead)" fillOpacity={0.18} activeDot={false} {...animation} />
        <Area dataKey="behind" stroke="none" fill="var(--chart-behind)" fillOpacity={0.18} activeDot={false} {...animation} />
        <Line dataKey="needed" stroke="var(--chart-prices)" strokeWidth={2} dot={false} {...animation} activeDot={{ r: 4, stroke: 'var(--background)', strokeWidth: 2 }} />
        <Line
          dataKey="pay"
          stroke="var(--chart-pay)"
          strokeWidth={2.5}
          strokeLinejoin="round"
          {...animation}
          dot={({ cx, cy, payload, index }) =>
            payload.isEntry
              ? <circle key={index} cx={cx} cy={cy} r={5} fill="var(--chart-pay)" stroke="var(--background)" strokeWidth={2} />
              : <g key={index} />}
          activeDot={{ r: 5, stroke: 'var(--background)', strokeWidth: 2 }}
        />
      </ComposedChart>
    </>
  );
};

export default WageChart;
