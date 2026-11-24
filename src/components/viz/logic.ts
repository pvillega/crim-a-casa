// Pure rules behind the viz components, kept apart from Astro so `node --test` can check them.
import type { Locale } from "../../i18n.ts";
import type { Basis, Caveat, Factor } from "../../lib/types.ts";

const severityRank: Record<Caveat["severity"], number> = { strong: 0, warn: 1, info: 2 };

/** "How to read this" expands to at most this many sentences under the one visible caveat. */
export const MAX_MORE = 3;

/**
 * Chooses the one visible caveat sentence for a view: the most severe, and the first of equals in the order given.
 * The expansion holds that caveat's long text, then the other caveats' short sentences by severity, at most MAX_MORE.
 */
export function pickCaveats<T extends Caveat>(
  caveats: readonly T[],
  lang: Locale,
): { caveat: T; lead: string; more: string[] } | null {
  if (caveats.length === 0) return null;
  const sorted = caveats
    .map((c, i) => ({ c, i }))
    .sort((x, y) => severityRank[x.c.severity] - severityRank[y.c.severity] || x.i - y.i)
    .map((x) => x.c);
  const [lead, ...rest] = sorted;
  return {
    caveat: lead,
    lead: lead.short[lang],
    more: [lead.long[lang], ...rest.map((c) => c.short[lang])].slice(0, MAX_MORE),
  };
}

/**
 * The Who comparison for one factors entry: the group's share at a justice stage against its share of residents
 * on the chosen basis (the factor's own basis by default). `matched` is false for a mixed basis, whose ratio
 * is drawn as an outline and may not headline a share card. `other` is the remaining choice, kept as a dashed line.
 */
export function shareComparison(factor: Factor, basis: Basis = factor.basis) {
  if (!factor.numerator) throw new Error(`shareComparison: ${factor.sourceId} ${factor.year} has no numerator`);
  const share = factor.numerator.count / factor.numerator.total;
  const den = factor.denominators.find((d) => d.basis === basis);
  if (!den) throw new Error(`shareComparison: no ${basis} denominator for ${factor.sourceId} ${factor.year}`);
  const other = factor.denominators.find((d) => d.basis !== basis) ?? null;
  return { share, den, other, ratio: share / den.share, matched: basis === factor.basis };
}

/** Upper end of a share axis: the largest share plus room for its label, rounded up to 10 points, at most 100%. */
export function shareAxisMax(shares: readonly number[]): number {
  return Math.min(10, Math.ceil(Math.max(...shares, 0.01) * 11.5)) / 10;
}

export interface RankInput {
  value: number;
  /** Grade C: drawn as an outline and never ranked. */
  outline?: boolean;
}

/** Orders bars from highest to lowest and numbers them. Not-comparable items are never ranked: they follow, unnumbered. */
export function rankItems<T extends RankInput>(items: readonly T[]): { ranked: (T & { rank: number })[]; unranked: T[] } {
  const ranked = items
    .filter((i) => !i.outline)
    .sort((a, b) => b.value - a.value)
    .map((item, i) => ({ ...item, rank: i + 1 }));
  return { ranked, unranked: items.filter((i) => i.outline) };
}

/**
 * Sparkline geometry: x by year, y linear from zero (never truncated). A missing year breaks the line,
 * so a gap is never drawn as a straight trend. Returns one SVG path per unbroken run.
 */
export function sparkSegments(
  points: readonly { year: number; value: number }[],
  width: number,
  height: number,
  pad = 4,
): { paths: string[]; xy: (p: { year: number; value: number }) => [number, number]; max: number } {
  const sorted = [...points].sort((a, b) => a.year - b.year);
  const first = sorted[0]?.year ?? 0;
  const span = Math.max(1, (sorted.at(-1)?.year ?? first) - first);
  const max = Math.max(...sorted.map((p) => p.value), 0) || 1;
  const xy = (p: { year: number; value: number }): [number, number] => [
    +(pad + ((p.year - first) / span) * (width - 2 * pad)).toFixed(1),
    +(height - pad - (p.value / max) * (height - 2 * pad)).toFixed(1),
  ];
  const paths: string[] = [];
  let run: string[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p.year - sorted[i - 1].year > 1) {
      paths.push(run.join(" "));
      run = [];
    }
    const [x, y] = xy(p);
    run.push(`${run.length ? "L" : "M"}${x} ${y}`);
  });
  if (run.length) paths.push(run.join(" "));
  return { paths, xy, max };
}
