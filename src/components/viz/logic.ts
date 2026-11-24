// Pure rules behind the viz components, kept apart from Astro so `node --test` can check them.
import type { Locale } from "../../i18n.ts";
import type { Basis, Caveat, Factor, Group, MeasureId } from "../../lib/types.ts";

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
 * Sparkline geometry: x by year, y linear from zero (never truncated). A missing year breaks the line, and so
 * does a point flagged as the first year after a series break (`seriesBreak`), so neither a gap nor a change of
 * definition is drawn as a trend. Returns one SVG path per unbroken run.
 */
export function sparkSegments(
  points: readonly { year: number; value: number; seriesBreak?: boolean }[],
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
    if (i > 0 && (p.year - sorted[i - 1].year > 1 || p.seriesBreak)) {
      paths.push(run.join(" "));
      run = [];
    }
    const [x, y] = xy(p);
    run.push(`${run.length ? "L" : "M"}${x} ${y}`);
  });
  if (run.length) paths.push(run.join(" "));
  return { paths, xy, max };
}

// ---------- Local and foreign split (design revision 4) ----------

/** A ratio needs at least this many cases in the group... */
export const SPLIT_MIN_CASES = 20;
/** ...and a group of at least this share of residents; below it a ratio mostly shows who is registered. */
export const SPLIT_MIN_RESIDENT_SHARE = 0.005;

/** One entry of a split; the schema carries `parent` and `measure`. */
export type SplitFactor = Factor;

export interface SplitRow {
  group: Group;
  depth: number;
  count: number;
  /** Share of the cases with a known group at this stage. */
  share: number;
  /** Share of residents on the same basis, or null when no resident population matches (hatched). */
  resident: number | null;
  ratio: number | null;
  /** Why there is no ratio: no resident population, too few cases, a group too small, or a mixed remainder. */
  why: "" | "none" | "few" | "small" | "mixed";
  /** Derived, not in the source: nationals as total less the rest, or the remainder of a parent's children. */
  derived: boolean;
  /** The remainder of a parent's children ("Other countries"). */
  remainder: boolean;
  /** CSS colour of the group's segment; null means hatched. */
  colour: string | null;
  children: SplitRow[];
}

/** The values of the shared separation tag (src/i18n/common.ts `separation`). */
export type Separation = "separated" | "not-separated" | "residents-only";

export type SplitResult =
  | { recorded: false; sourceId: string; caveats: string[] }
  | {
      recorded: true;
      stage: Factor["stage"];
      year: number;
      basis: Basis;
      measure: string | null;
      unit: NonNullable<Factor["numerator"]>["unit"];
      total: number;
      /** Cases with a known group: total less the unknown share. Shares are of this. */
      known: number;
      unknownShare: number;
      residentYear: number | null;
      residentTotal: number | null;
      rows: SplitRow[];
      /** Segments of the stage bar: top-level groups, with a group's children in its place. */
      segments: SplitRow[];
      /** The part of the bars that is the local group (nationals or native background), at the stage and among residents. */
      local: { share: number; resident: number | null } | null;
      separation: Separation;
      sourceIds: string[];
      caveats: string[];
    };

const LOCAL_GROUPS = ["nationals", "native-background"];
const ORDER = [
  "nationals", "native-background", "foreign",
  "africa", "americas", "europe", "asia", "oceania",
  "foreign-residents", "asylum", "protected", "illegal-stay", "other-legal-stay",
  "first-generation", "second-generation", "non-residents", "other",
];
// The parts of the foreign group take the palette in a fixed order per basis.
const PALETTES = [
  ["africa", "americas", "europe", "asia"],
  ["foreign-residents", "asylum"],
  ["protected", "illegal-stay", "other-legal-stay"],
  ["first-generation", "second-generation"],
];
const FALLBACK = ["#56B4E9", "#2FBF8F", "#F0E442", "#D78BC0"];

function colourOf(group: string, resident: number | null, remainder: boolean): string | null {
  if (resident === null && !remainder) return null;
  if (LOCAL_GROUPS.includes(group)) return "var(--group-nationals, #C9D4F0)";
  if (group === "foreign") return "var(--group-foreign, #9B8CFF)";
  for (const p of PALETTES) {
    const i = p.indexOf(group);
    if (i >= 0) return `var(--group-${i + 1}, ${FALLBACK[i]})`;
  }
  return "var(--group-other, #7C8AAE)";
}

const rank = (g: string) => (ORDER.includes(g) ? ORDER.indexOf(g) : ORDER.length);

/**
 * Turns one split (factor entries sharing stage, year, basis, measure and unit) into rows and bar segments.
 * Top-level groups add up to the known total; when nationals are missing they are derived as the rest.
 * A child row is a share of the same total as its parent, and the children's remainder becomes an "other" row.
 */
export function splitComparison(factors: readonly SplitFactor[]): SplitResult {
  if (factors.length === 0) throw new Error("splitComparison: empty split");
  const first = factors[0];
  const recorded = factors.filter((f) => f.numerator);
  if (recorded.length === 0) {
    return { recorded: false, sourceId: first.sourceId, caveats: [...new Set(factors.flatMap((f) => f.caveats))] };
  }
  const key = (f: SplitFactor) =>
    [f.stage, f.year, f.basis, f.measure ?? "", f.numerator?.unit, f.numerator?.total].join("|");
  if (recorded.some((f) => key(f) !== key(recorded[0])) || recorded.length !== factors.length) {
    throw new Error(`splitComparison: entries of ${first.sourceId} ${first.year} are not one split`);
  }
  const n0 = recorded[0].numerator!;
  const total = n0.total;
  const unknownShare = Math.max(0, ...recorded.map((f) => f.numerator!.unknownShare ?? 0));
  // Top-level groups add up to the known total within 0.1% (the unknown share is rounded). When they do, shares
  // are of their sum, so the bar adds up to exactly 100%; when they fall short, the rest is derived below.
  const published = recorded.filter((f) => !f.parent).reduce((sum, f) => sum + f.numerator!.count, 0);
  const expected = total * (1 - unknownShare);
  if (published > expected * 1.001 + 0.5) {
    throw new Error(`splitComparison: top-level groups of ${first.sourceId} ${first.year} exceed the total`);
  }
  const known = published >= expected * 0.999 ? published : expected;
  const residentOf = (f: SplitFactor) => f.denominators.find((d) => d.basis === f.basis) ?? null;

  const row = (group: Group, depth: number, count: number, resident: number | null, derived = false, remainder = false): SplitRow => {
    const share = count / known;
    const why: SplitRow["why"] = remainder
      ? "mixed"
      : resident === null
        ? "none"
        : count < SPLIT_MIN_CASES
          ? "few"
          : resident < SPLIT_MIN_RESIDENT_SHARE
            ? "small"
            : "";
    return {
      group, depth, count, share, resident, why, derived, remainder,
      ratio: why === "" ? share / resident! : null,
      colour: colourOf(group, resident, remainder),
      children: [],
    };
  };

  const groups = new Set(recorded.map((f) => f.group));
  if (groups.size !== recorded.length) throw new Error(`splitComparison: duplicate group in ${first.sourceId} ${first.year}`);
  const build = (parent: string | null, depth: number): SplitRow[] =>
    recorded
      .filter((f) => (f.parent ?? null) === parent)
      .sort((a, b) => rank(a.group) - rank(b.group) || b.numerator!.count - a.numerator!.count)
      .map((f) => {
        const r = row(f.group, depth, f.numerator!.count, residentOf(f)?.share ?? null);
        r.children = build(f.group, depth + 1);
        const rest = r.count - r.children.reduce((s, c) => s + c.count, 0);
        if (r.children.length && rest < 0) throw new Error(`splitComparison: children of ${f.group} exceed it`);
        if (r.children.length && rest > 0) {
          const res = r.resident !== null && r.children.every((c) => c.resident !== null)
            ? Math.max(0, r.resident - r.children.reduce((s, c) => s + c.resident!, 0))
            : null;
          r.children.push(row("other", depth + 1, rest, res, true, true));
        }
        return r;
      });
  for (const f of recorded) {
    if (f.parent && !groups.has(f.parent)) throw new Error(`splitComparison: ${f.group} names missing parent ${f.parent}`);
  }

  const rows = build(null, 0);
  const topSum = rows.reduce((s, r) => s + r.count, 0);
  // Sources that publish only the foreign part: nationals are the rest of the known total.
  if (!rows.some((r) => LOCAL_GROUPS.includes(r.group)) && first.basis !== "background" && known - topSum >= 0.5) {
    const res = rows.every((r) => r.resident !== null) ? 1 - rows.reduce((s, r) => s + r.resident!, 0) : null;
    rows.unshift(row("nationals", 0, Math.round(known - topSum), res, true));
  }
  // Only the top level and the level below go in the bars; countries stay in the rows.
  const segments = rows.flatMap((r) => (r.children.length ? r.children : [r]));
  const localRow = rows.find((r) => LOCAL_GROUPS.includes(r.group));
  const dens = recorded.map(residentOf).filter((d) => d !== null);
  const residentTotal = dens.find((d) => d.total !== null)?.total ?? null;

  const has = (g: string[]) => recorded.some((f) => g.includes(f.group));
  const separation: Separation =
    first.basis === "background" || recorded.every((f) => f.numerator!.includesNonResidents === false)
      ? "residents-only"
      : first.basis === "residence" || has(["non-residents"])
        ? "separated"
        : "not-separated";

  return {
    recorded: true,
    stage: first.stage,
    year: first.year,
    basis: first.basis,
    measure: first.measure ?? null,
    unit: n0.unit,
    total,
    known,
    unknownShare,
    residentYear: dens[0]?.year ?? null,
    residentTotal,
    rows,
    segments,
    local: localRow ? { share: localRow.share, resident: localRow.resident } : null,
    separation,
    sourceIds: [...new Set(recorded.flatMap((f) => [f.sourceId, ...f.denominators.map((d) => d.sourceId)]))],
    caveats: [...new Set(recorded.flatMap((f) => f.caveats))],
  };
}

// ---------- The split on the 3D map (design revision 5) ----------

/** One band of a map column, bottom first. `unknown` is the arrests with no group recorded. */
export interface MapBand {
  group: Group | "unknown";
  share: number;
  /** No resident population matches the group (non-residents): hatched, not coloured. */
  noResidents: boolean;
}

export interface MapSplit {
  /** The area and measure the map asked for. */
  requested: { region: string; measure: MeasureId };
  /** The region and measure the split belongs to; they differ from the request after a fallback. */
  region: string;
  measure: MeasureId | null;
  year: number;
  /** The entries of the split, for SplitBars. */
  factors: Factor[];
  split: SplitResult;
  /** Empty when the split is not recorded. Shares add up to 1. */
  bands: MapBand[];
  /** The three largest countries of the region's all-offences split, or null when the source has no countries. */
  top: { year: number; items: { group: Group; count: number; share: number }[] } | null;
}

// Bands prefer the basis that separates the most: residence groups, then nationality.
const BASIS_PREFERENCE: Basis[] = ["residence", "nationality", "background", "birth"];

/** The latest police-stage split of one region for one measure (null: all offences), or null when there is none. */
function policeSplit(factors: readonly Factor[], measure: MeasureId | null): Factor[] | null {
  const candidates = factors.filter((f) => f.stage === "arrests" && (f.measure ?? null) === measure);
  if (candidates.length === 0) return null;
  const year = Math.max(...candidates.map((f) => f.year));
  const ofYear = candidates.filter((f) => f.year === year);
  const basis = BASIS_PREFERENCE.find((b) => ofYear.some((f) => f.basis === b))!;
  const ofBasis = ofYear.filter((f) => f.basis === basis);
  const unit = ofBasis.find((f) => f.numerator)?.numerator!.unit;
  return ofBasis.filter((f) => (f.numerator?.unit ?? unit) === unit);
}

/**
 * The split a map column shows for one area and measure: the police-stage split for the measure, else for all
 * offences, else the same search one region up the `parent` chain. Returns null when no region on the way has one.
 */
export function mapSplit(
  regionId: string,
  measure: MeasureId,
  factors: Readonly<Record<string, readonly Factor[]>>,
  regions: readonly { id: string; parent: string | null }[],
): MapSplit | null {
  const parentOf = new Map(regions.map((r) => [r.id, r.parent]));
  const seen = new Set<string>();
  for (let id: string | null | undefined = regionId; id && !seen.has(id); id = parentOf.get(id)) {
    seen.add(id);
    const own = factors[id] ?? [];
    const exact = policeSplit(own, measure);
    const entries = exact ?? policeSplit(own, null);
    if (!entries) continue;
    const split = splitComparison(entries);
    const bands: MapBand[] = [];
    if (split.recorded) {
      const knownShare = split.known / split.total;
      for (const r of split.rows) bands.push({ group: r.group, share: r.share * knownShare, noResidents: r.resident === null });
      if (1 - knownShare > 1e-9) bands.push({ group: "unknown", share: 1 - knownShare, noResidents: false });
    }
    return {
      requested: { region: regionId, measure },
      region: id,
      measure: exact ? measure : null,
      year: entries[0].year,
      factors: entries,
      split,
      bands,
      top: topCountries(own),
    };
  }
  return null;
}

/** The three largest country entries of a region's latest all-offences police split that names countries. */
function topCountries(factors: readonly Factor[]): MapSplit["top"] {
  const withCountries = factors.filter(
    (f) => f.stage === "arrests" && !f.measure && f.numerator && /^[a-z]{2}$/.test(f.group),
  );
  if (withCountries.length === 0) return null;
  const year = Math.max(...withCountries.map((f) => f.year));
  const basis = BASIS_PREFERENCE.find((b) => withCountries.some((f) => f.year === year && f.basis === b))!;
  const entries = factors.filter((f) => f.stage === "arrests" && !f.measure && f.year === year && f.basis === basis);
  const split = splitComparison(entries);
  if (!split.recorded) return null;
  const items = entries
    .filter((f) => /^[a-z]{2}$/.test(f.group))
    .sort((a, b) => b.numerator!.count - a.numerator!.count)
    .slice(0, 3)
    .map((f) => ({ group: f.group, count: f.numerator!.count, share: f.numerator!.count / split.known }));
  return { year, items };
}

/**
 * What a Figure takes from the markup of its visual into its own Sources and How to read this popups.
 * Components that can sit inside a Figure (Map3D, SplitBars) wrap their own popup link in a <cc-lift> element:
 * `data-sources` names source ids, `data-maps` map ids whose boundary credits join the Sources list, and
 * `data-note` marks a popup whose body joins the notes. Inside a Figure the wrapper is removed, so the figure
 * keeps one row of links; anywhere else it stays and its own link works.
 */
export function liftFromVisual(html: string): { html: string; sources: string[]; maps: string[]; notes: string[] } {
  const sources: string[] = [];
  const maps: string[] = [];
  const notes: string[] = [];
  const words = (attrs: string, name: string) => attrs.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1].split(/\s+/).filter(Boolean) ?? [];
  const out = html.replace(/<cc-lift\b([^>]*)>([\s\S]*?)<\/cc-lift>/g, (_, attrs: string, inner: string) => {
    sources.push(...words(attrs, "data-sources"));
    maps.push(...words(attrs, "data-maps"));
    if (/\bdata-note\b/.test(attrs)) {
      const body = inner.match(/<div [^>]*\bdata-pop-body\b[^>]*>([\s\S]*)<\/div>\s*(?:<p [^>]*\bdata-pop-more\b[\s\S]*?<\/p>\s*)?<\/div>\s*<\/dialog>/)?.[1];
      if (body) notes.push(body);
      else if (inner.includes("<dialog")) throw new Error("liftFromVisual: a data-note popup has no body to lift");
    }
    return "";
  });
  return { html: out, sources: [...new Set(sources)], maps: [...new Set(maps)], notes };
}
