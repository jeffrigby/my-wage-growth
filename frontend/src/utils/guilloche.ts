/**
 * Engraving in the style of a banknote: families of fine curves, offset a little from
 * each other, that cross to make lace. The price index sets how far they swing.
 */

export const NOTE_INKS = ['#E2335E', '#F5A300', '#007F78'] as const;
export const NOTE_PAPER = '#F6FBF7';

const TAU = Math.PI * 2;

/** Read a curve at a position from 0 to 1, between its points. */
export const sampleCurve = (curve: number[], position: number): number => {
  if (curve.length === 0) return position;
  const at = Math.min(1, Math.max(0, position)) * (curve.length - 1);
  const before = Math.floor(at);
  const after = Math.min(curve.length - 1, before + 1);
  return curve[before] + (curve[after] - curve[before]) * (at - before);
};

interface NoteOptions {
  width: number;
  height: number;
  curve: number[];
  rosette?: { x: number; y: number; radius: number } | null; // In note heights, x from the right edge
}

/** Draw the whole note at 0,0. The context should already be scaled for the screen's pixel density. */
export const drawNote = (
  ctx: CanvasRenderingContext2D,
  { width, height, curve, rosette = { x: 0.62, y: 0.5, radius: 0.62 } }: NoteOptions
): void => {
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();
  ctx.fillStyle = NOTE_PAPER;
  ctx.fillRect(0, 0, width, height);

  // One pass of three inks that run into each other, as on a real note
  const inks = ctx.createLinearGradient(0, height, width, 0);
  inks.addColorStop(0, NOTE_INKS[2]);
  inks.addColorStop(0.42, NOTE_INKS[1]);
  inks.addColorStop(0.78, NOTE_INKS[0]);
  inks.addColorStop(1, NOTE_INKS[2]);
  ctx.strokeStyle = inks;

  const step = Math.max(3, width / 420);
  const line = (y: (x: number) => number) => {
    ctx.beginPath();
    for (let x = 0; x <= width + step; x += step) ctx.lineTo(x, y(x));
    ctx.stroke();
  };
  const level = (x: number) => sampleCurve(curve, x / width);

  // Background ripple
  ctx.lineWidth = 0.7;
  ctx.globalAlpha = 0.5;
  const gap = Math.max(4.5, height / 62);
  for (let y0 = -height * 0.2, i = 0; y0 < height * 1.2; y0 += gap, i++) {
    line(x => y0
      + height * 0.022 * Math.sin((x / height) * 7 + i * 0.32)
      - height * 0.16 * level(x) * Math.sin((y0 / height) * Math.PI));
  }

  // Two braids that open up as prices rise
  const braid = (count: number, center: number, size: number, waves: number, drift: number, alpha: number) => {
    ctx.globalAlpha = alpha;
    for (let i = 0; i < count; i++) {
      const phase = (i / count) * TAU;
      line(x => {
        const t = x / height;
        const swell = 0.55 + 0.45 * Math.cos(t * drift);
        const swing = height * size * (0.35 + 0.65 * level(x)) * swell;
        return height * (center - 0.1 * level(x)) + swing * Math.sin(t * waves + phase) + swing * 0.28 * Math.sin(t * waves * 3 - phase * 2);
      });
    }
  };
  ctx.lineWidth = 0.8;
  braid(44, 0.56, 0.42, 2.6, 1.7, 0.6);
  braid(26, 0.56, 0.24, 4.4, 2.3, 0.75);

  if (rosette) {
    const cx = width - rosette.x * height;
    const cy = rosette.y * height;
    const radius = rosette.radius * height;
    const lobes = 16;
    const rings = 34;
    // Let the lace sit on clear paper, cut to its outline
    ctx.globalAlpha = 1;
    ctx.fillStyle = NOTE_PAPER;
    ctx.beginPath();
    for (let a = 0; a <= TAU; a += 0.015) {
      const r = radius * (0.92 + 0.085 * Math.sin(lobes * a));
      ctx.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
    }
    ctx.fill();

    // Two sets of rings that twist in opposite directions, so they cross into lace
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 0.8;
    for (const direction of [1, -1]) {
      for (let ring = 0; ring < rings; ring++) {
        const share = ring / (rings - 1);
        const base = radius * (0.14 + 0.78 * share);
        const twist = direction * share * TAU;
        const swing = radius * (0.03 + 0.055 * sampleCurve(curve, share));
        ctx.beginPath();
        for (let a = 0; a <= TAU + 0.015; a += 0.015) {
          const r = base + swing * Math.sin(lobes * a + twist);
          ctx.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
        }
        ctx.stroke();
      }
    }
  }
  ctx.restore();
};

/** Size a canvas for the screen's pixel density and return a context that draws in CSS pixels. */
export const prepareCanvas = (canvas: HTMLCanvasElement, width: number, height: number): CanvasRenderingContext2D | null => {
  const density = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  const ctx = canvas.getContext('2d');
  ctx?.setTransform(density, 0, 0, density, 0, 0);
  return ctx;
};
