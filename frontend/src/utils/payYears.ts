/** The year a visitor most likely wants to add next: the first gap after `after`, then any earlier gap. */
export const suggestNextYear = (years: number[], latestYear: number, after = Math.min(...years)): number | null => {
  if (years.length === 0) return null;
  const taken = new Set(years);
  const firstGap = (from: number): number | null => {
    for (let year = from; year <= latestYear; year++) if (!taken.has(year)) return year;
    return null;
  };
  return firstGap(after + 1) ?? firstGap(Math.min(...years));
};

/** Sum up years for a sentence, e.g. "2011–2016, 2018". */
export const describeYears = (years: number[]): string => {
  const runs: [number, number][] = [];
  for (const year of [...new Set(years)].sort((a, b) => a - b)) {
    const run = runs[runs.length - 1];
    if (run && year === run[1] + 1) run[1] = year;
    else runs.push([year, year]);
  }
  return runs.map(([from, to]) => (from === to ? `${from}` : `${from}–${to}`)).join(', ');
};
