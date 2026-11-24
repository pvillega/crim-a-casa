// One region's series per offence for the Trends page. Pure (no Astro imports), so `node --test` runs it.
import { MIN_EVENTS } from "../../lib/compare.ts";
import type { MeasureId, Observation } from "../../lib/types.ts";

export interface Point {
  year: number;
  value: number;
  count: number;
  small: boolean;
  provisional: boolean;
  /** The first year after a break in the published series (flag `series-break`). */
  brk: boolean;
  observation: Observation;
}

const annual = (obs: Observation[], m: MeasureId) => obs.filter((o) => o.measure === m && o.period.kind !== "pooled3");

/**
 * The source family a region's line uses for one offence: the one with the most years, then one in `prefer`
 * (the family of the Catalonia line, so both come from the same statistic), then the latest year, then by name.
 */
export function pickFamily(obs: Observation[], m: MeasureId, prefer: string[] = []): string | null {
  const list = annual(obs, m);
  const fams = [...new Set(list.map((o) => o.family))].map((f) => {
    const years = list.filter((o) => o.family === f).map((o) => o.period.year);
    return { f, n: years.length, last: Math.max(...years), pref: prefer.includes(f) ? 0 : 1 };
  });
  fams.sort((a, b) => b.n - a.n || a.pref - b.pref || b.last - a.last || a.f.localeCompare(b.f));
  return fams[0]?.f ?? null;
}

export function seriesOf(obs: Observation[], m: MeasureId, family: string): Point[] {
  return annual(obs, m)
    .filter((o) => o.family === family)
    .sort((a, b) => a.period.year - b.period.year)
    .map((o) => ({
      year: o.period.year,
      value: o.rate,
      count: o.count,
      small: o.count < MIN_EVENTS,
      provisional: o.provisional,
      brk: o.flags.includes("series-break"),
      observation: o,
    }));
}

/** The line's runs: a new run starts at a flagged break and after a missing year. Never joined across either. */
export function segments<P extends { year: number; brk?: boolean }>(points: P[]): P[][] {
  const out: P[][] = [];
  points.forEach((p, i) => {
    if (i === 0 || p.brk || p.year - points[i - 1].year > 1) out.push([]);
    out[out.length - 1].push(p);
  });
  return out;
}

/** Years that start a new run because of a flagged break (the first point's flag says nothing about a change). */
export const breakYears = (points: Point[]) => points.slice(1).filter((p) => p.brk).map((p) => p.year);

/**
 * Change from the first to the latest year, as a share (−0.38 for −38%). Null when the series breaks between
 * them, or either end year has fewer than MIN_EVENTS cases, as a verdict needs.
 */
export function change(points: Point[]): number | null {
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last || first === last) return null;
  if (breakYears(points).length || first.small || last.small || first.value <= 0) return null;
  return last.value / first.value - 1;
}
