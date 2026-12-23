import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { useSize } from '../../hooks/useSize';
import { drawNote, prepareCanvas } from '../../utils/guilloche';
import { getNoteShape } from '../../utils/landing';

interface NoteProps {
  ratio: number | null; // Pay divided by the pay that keeps up. Null leaves the note whole.
  curve: number[] | null; // Null until prices have loaded
  pay: string;
  lost: string;
  breakEven: string;
}

const LEAN = 1.2; // How far the cut leans, in percent of the note's width

/**
 * The visitor's pay as a banknote. Its full width is the pay that keeps up with prices,
 * and whatever inflation took is cut off the end. The page says the same in words, so
 * the note is hidden from screen readers.
 */
export const Note: React.FC<NoteProps> = ({ ratio, curve, pay, lost, breakEven }) => {
  const frame = useRef<HTMLDivElement>(null);
  const kept = useRef<HTMLCanvasElement>(null);
  const scrap = useRef<HTMLCanvasElement>(null);
  const size = useSize(frame);
  const [isCut, setIsCut] = useState(false);

  useEffect(() => {
    const { width, height } = size;
    if (!width || !curve) return;
    const canvas = kept.current!;
    const ctx = prepareCanvas(canvas, width, height);
    if (ctx) drawNote(ctx, { width, height, curve });
    // The piece that falls off is the same print with its color gone. A CSS filter would do the
    // same, but it runs again on every frame of the fall.
    const scrapCtx = prepareCanvas(scrap.current!, width, height);
    if (!scrapCtx) return;
    scrapCtx.drawImage(canvas, 0, 0, width, height);
    scrapCtx.globalCompositeOperation = 'saturation';
    scrapCtx.fillStyle = '#808080';
    scrapCtx.fillRect(0, 0, width, height);
  }, [size, curve]);

  const shape = getNoteShape(isCut && ratio ? ratio : 1);
  const cut = shape.kept * 100;
  const isWhole = shape.kept === 1;
  const lean = isWhole ? 0 : Math.min(LEAN, cut / 2, (100 - cut) / 2);
  const [top, bottom] = [cut + lean, cut - lean];

  const { width, height } = size;
  const scrapWidth = width * (1 - shape.kept);

  // The piece falls as the page scrolls. A big piece stays put, or it would cover the result below.
  const canFall = !useReducedMotion() && shape.kept > 0.65;
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 900], [0, canFall ? 620 : 0]);
  const rotate = useTransform(scrollY, [0, 900], [0, canFall ? 38 : 0]);

  // Set the figure wide on a whole note and squeeze it as the note gets shorter
  const stretch = Math.round(Math.min(150, Math.max(50, 100 * (ratio ?? 1) + 5)));
  const room = Math.max(0, width * shape.kept - height * 0.2);
  const fontSize = Math.min(height * 0.44, room / (Math.max(1, pay.length) * 0.0066 * stretch));

  return (
    <div ref={frame} aria-hidden="true" className="relative aspect-[2.1] w-full sm:aspect-[2.9]">
      <div className="note-part" style={{ clipPath: `polygon(0% 0%, ${top}% 0%, ${bottom}% 100%, 0% 100%)` }}>
        {/* Printed from left to right once, then cut */}
        <div className="h-full bg-[#F6FBF7]">
          <canvas ref={kept} className={`h-full w-full ${curve ? 'note-print' : 'invisible'}`} onAnimationEnd={() => setIsCut(true)} />
        </div>
        {shape.mark && (
          <div className="absolute inset-y-0 right-0 bg-[#007F78]/20" style={{ left: `${shape.mark * 100}%` }} />
        )}
        <span
          className="note-figure absolute bottom-[8%] left-[2.5%] whitespace-nowrap"
          style={{ fontSize, fontStretch: `${stretch}%` }}
        >
          {pay}
        </span>
      </div>

      <motion.div
        className="pointer-events-none absolute inset-0"
        style={{ y, rotate, transformOrigin: `${(cut + 100) / 2}% 50%` }}
      >
      <div
        className="note-part"
        style={{
          clipPath: `polygon(${top}% 0%, 100% 0%, 100% 100%, ${bottom}% 100%)`,
          transformOrigin: `${cut}% 100%`,
          transform: isWhole ? 'none' : `translate(${Math.min(2.2, 1 + scrapWidth / 200)}%, 9%) rotate(${Math.min(7, 900 / Math.max(1, scrapWidth))}deg)`,
          opacity: isWhole ? 0 : 0.75,
        }}
      >
        <canvas ref={scrap} className="h-full w-full" />
        {scrapWidth > 56 && (
          <span
            className="note-figure absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rotate-180 whitespace-nowrap [writing-mode:vertical-rl]"
            style={{ left: `${(cut + 100) / 2}%`, fontSize: Math.min(height * 0.11, scrapWidth * 0.4) }}
          >
            {lost} gone
          </span>
        )}
      </div>
      </motion.div>

      {shape.mark && (
        <div className="absolute inset-y-0 border-l-2 border-dashed border-[#06332E]" style={{ left: `${shape.mark * 100}%` }}>
          <span className={`absolute top-2 whitespace-nowrap bg-[#F6FBF7] px-2 py-0.5 text-sm font-semibold text-[#06332E] ${shape.mark < 0.5 ? 'left-2' : 'right-2'}`}>
            {breakEven} keeps up
          </span>
        </div>
      )}
    </div>
  );
};
