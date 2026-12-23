import React, { useEffect, useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { useSize } from '../../hooks/useSize';
import { drawNote, prepareCanvas } from '../../utils/guilloche';

/** A note with no amount on it yet. It prints itself as it scrolls into view. Decorative. */
export const BlankNote: React.FC<{ curve: number[] | null; symbol: string }> = ({ curve, symbol }) => {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { width, height } = useSize(frame);
  const { scrollYProgress } = useScroll({ target: frame, offset: ['start 0.9', 'end 0.95'] });
  const printed = useTransform(scrollYProgress, [0, 1], ['inset(0 100% 0 0)', 'inset(0 0% 0 0)']);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!width || !curve) return;
    const ctx = prepareCanvas(canvas.current!, width, height);
    if (ctx) drawNote(ctx, { width, height, curve });
  }, [width, height, curve]);

  return (
    <div ref={frame} aria-hidden="true" className="relative aspect-[2.1] w-full bg-[#F6FBF7] text-[clamp(3rem,9vw,8.5rem)]">
      <motion.canvas ref={canvas} className="h-full w-full" style={{ clipPath: reducedMotion ? 'none' : printed }} />
      <span className="note-figure absolute bottom-[10%] left-[4%] whitespace-nowrap">{symbol}??,???</span>
    </div>
  );
};
