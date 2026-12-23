import React, { useEffect, useMemo, useRef, useState } from 'react';
import NumberFlow from '@number-flow/react';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react';
import { COUNTRIES, VALIDATION } from '../../constants';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useSize } from '../../hooks/useSize';
import type { Country, CPIData } from '../../types';
import { formatMoney } from '../../utils/format';
import { drawNote, prepareCanvas } from '../../utils/guilloche';
import { getLengthAt, getMoneyLeft, getPriceCurve } from '../../utils/landing';
import { YearSelect } from './PaySentence';

const CENTS = { minimumFractionDigits: 2, maximumFractionDigits: 2 };
// The share of the scroll spent cutting. The rest holds the whole note, then the finished picture.
const [CUT_START, CUT_END] = [0.04, 0.88];

/**
 * One year's line, shown once the cut has reached it. Its label also covers the part of the line that
 * is gone, so it has to appear in the same frame as the sliding cover moves on. React state would be a
 * frame late, and the whole line would flash.
 */
const Strip: React.FC<React.PropsWithChildren<{ index: number; row: MotionValue<number>; className: string; style: React.CSSProperties }>> = ({
  index, row, className, style, children,
}) => {
  const opacity = useTransform(() => (index <= row.get() ? 1 : 0));
  return <motion.li className={className} style={{ ...style, opacity }}>{children}</motion.li>;
};

/**
 * One banknote, cut a year at a time to what is left of the money. On a tall enough screen the
 * section holds still and scrolling does the cutting. Otherwise it shows the finished picture.
 */
export const ShrinkingMoney: React.FC<{ country: Country; cpiData: CPIData }> = ({ country, cpiData }) => {
  const [fromYear, setFromYear] = useState(2000);
  const strips = useMemo(() => getMoneyLeft(fromYear, cpiData), [fromYear, cpiData]);
  const lastRow = strips.length - 1;

  const hasRoom = useMediaQuery('(min-height: 40rem)');
  const isPinned = !useReducedMotion() && hasRoom;

  const section = useRef<HTMLElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { width, height } = useSize(area);
  const rowHeight = height / strips.length;

  // Which year the cut has reached, counted from the first and including fractions
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] });
  const share = useTransform(scrollYProgress, [CUT_START, CUT_END], [0, 1]);
  const cutRow = useTransform(() => (isPinned ? Math.floor(share.get() * lastRow) : lastRow));
  const [cutShare, setCutShare] = useState(0); // For the big figure, so it changes once a year, not once a frame
  const row = isPinned ? Math.floor(cutShare * lastRow) : lastRow;
  useMotionValueEvent(share, 'change', latest => {
    if (Math.floor(latest * lastRow) !== row) setCutShare(latest);
  });

  // The note is drawn once and never redrawn. A plain cover slides over the part still being cut,
  // and each finished year has a cover of its own, so scrolling only moves solid shapes.
  const coverX = useTransform(() => `${getLengthAt(strips, share.get() * lastRow)}%`);
  const coverY = useTransform(() => (cutRow.get() + 1) * rowHeight);

  useEffect(() => {
    if (!width) return;
    const ctx = prepareCanvas(canvas.current!, width, height);
    if (!ctx) return;
    drawNote(ctx, {
      width,
      height,
      curve: getPriceCurve(fromYear, cpiData),
      rosette: { x: (width / height) * 0.42, y: 0.5, radius: Math.min(0.46, (width / height) * 0.3) },
    });
  }, [width, height, fromYear, cpiData]);

  const { currencySymbol } = COUNTRIES[country];
  const hundred = `${currencySymbol}100`;
  const last = strips[lastRow];
  // Room for every label, or for every second or third one on a small screen
  const labelEvery = Math.max(1, Math.ceil(12 / Math.max(1, rowHeight)));

  return (
    <section
      ref={section}
      aria-labelledby="shrinking"
      className={`relative z-10 overflow-clip bg-(--band) text-(--band-ink) ${isPinned ? 'h-[320svh]' : ''}`}
    >
      <div className={`wrap flex flex-col ${isPinned ? 'sticky top-0 h-svh py-8 sm:py-12' : 'py-20 sm:py-28'}`}>
        <div className="grid items-end gap-x-16 gap-y-4 lg:grid-cols-[1fr_24rem]">
          <h2 id="shrinking" className="display-lg">
            The same {hundred}, every year since{' '}
            <YearSelect label="Starting year" value={fromYear} from={VALIDATION.MIN_YEAR} to={last.year - 5} onChange={setFromYear} />
          </h2>
          <p className="max-w-[56ch] text-(--band-muted) sm:text-lg">
            Prices rise a little every year, and money that stands still buys less. So does pay.
            By {last.year}, {hundred} bought what {formatMoney(last.left, country, 2)} did in {fromYear}.
          </p>
        </div>

        <div className={`mt-6 pr-24 sm:mt-10 sm:pr-28 ${isPinned ? 'min-h-0 flex-1' : 'h-[36rem]'}`}>
          <div ref={area} className="relative h-full">
            <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden="true" />
            {isPinned && (
              <motion.div className="absolute inset-0 bg-(--band)" style={{ x: coverX, y: coverY }} aria-hidden="true" />
            )}
            <ol className="tabular-nums" aria-label={`What ${hundred} from ${fromYear} could buy, by year`}>
              {strips.map(({ year, left }, i) => (
                <Strip
                  key={year}
                  index={i}
                  row={cutRow}
                  className={`absolute inset-x-0 border-(--band) ${i < lastRow ? 'border-b-2' : ''}`}
                  style={{ top: i * rowHeight, height: rowHeight }}
                >
                  <div
                    className={`absolute -bottom-[3px] right-0 top-0 flex items-center gap-2 whitespace-nowrap bg-(--band) pl-2 leading-none sm:gap-2.5 sm:pl-2.5 ${
                      (lastRow - i) % labelEvery === 0 ? '' : 'text-transparent'}`}
                    style={{ left: `${left}%`, fontSize: Math.min(13, Math.max(10, rowHeight * 0.8)) }}
                  >
                    <span className={(lastRow - i) % labelEvery === 0 ? 'text-(--band-muted)' : ''}>{year}</span>
                    <span className="font-semibold">{formatMoney(left, country, 2)}</span>
                  </div>
                </Strip>
              ))}
            </ol>
            {/* The list above has the same figures, so this is only for the eye */}
            <p
              aria-hidden="true"
              className="absolute bottom-[7%] left-[2%] bg-[#F6FBF7] px-[0.18em] pb-[0.06em] pt-[0.1em] font-display text-[clamp(1.75rem,min(8.2vw,15svh),7.5rem)] font-extrabold leading-[0.95] tracking-[-0.04em] text-[#06332E] [--number-flow-mask-height:0.06em]"
            >
              <span className="block text-[0.42em] font-bold leading-none tracking-[-0.02em]">{strips[row].year}</span>
              <NumberFlow value={strips[row].left} prefix={currencySymbol} format={CENTS} locales="en-US" />
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
