// Derives one duel (two regions, one measure) at build time. Pure: no Astro imports, so `node --test` runs it.
import defaultTable from "../data/comparability.json" with { type: "json" };
import type { ComparabilityRow, Grade, MeasureId, Observation } from "./types.ts";

/** A verdict needs at least this many events on each side, pooling 3 years when one year has fewer. */
export const MIN_EVENTS = 20;
/** A difference smaller than this share of the lower rate reads "about the same". */
export const SAME_BAND = 0.1;

export interface DuelInput {
  id: string;
  /** That region's observations, as in src/data/observations/<id>.json. */
  observations: Observation[];
}

export interface DuelSide {
  id: string;
  /** The observation of the duel's year (the latest year of a pooled figure). */
  observation: Observation;
  /** Equal to the observation unless pooled; then the 3-year total and population-weighted rate. */
  count: number;
  rate: number;
  /** Fewer than MIN_EVENTS events in what is compared. */
  small: boolean;
}

export type Verdict =
  | { kind: "higher"; side: "a" | "b"; ratio: number }
  | { kind: "same"; ratio: number }
  | { kind: "none"; reason: "not-comparable" | "few-events" };

export interface Duel {
  measure: MeasureId;
  grade: Grade;
  year: number;
  /** Years covered: [year, year] or, when pooled, [year - 2, year]. */
  years: [number, number];
  pooled: boolean;
  a: DuelSide;
  b: DuelSide;
  verdict: Verdict;
  /** Caveat ids from the grade table and from every observation used, without duplicates. */
  caveats: string[];
}

const gradeRank: Record<Grade, number> = { A: 0, B: 1, C: 2 };

/** The table's grade after the observations' flags: not-comparable forces C, definition-differs caps at B. */
function flaggedGrade(grade: Grade, obs: Observation[]): Grade {
  if (obs.some((o) => o.flags.includes("not-comparable"))) return "C";
  if (grade === "A" && obs.some((o) => o.flags.includes("definition-differs"))) return "B";
  return grade;
}

/** Grade for one measure and two source families. A pair that is not in the table is C. */
export function gradeFor(
  measure: string,
  familyA: string,
  familyB: string,
  table: readonly ComparabilityRow[] = defaultTable as ComparabilityRow[],
): { grade: Grade; caveats: string[] } {
  const row = table.find(
    (r) =>
      r.measure === measure &&
      ((r.families[0] === familyA && r.families[1] === familyB) ||
        (r.families[0] === familyB && r.families[1] === familyA)),
  );
  return row ? { grade: row.grade, caveats: row.caveats } : { grade: "C", caveats: [] };
}

interface FamilyPair {
  grade: Grade;
  year: number;
  fa: string;
  fb: string;
  flagged: boolean;
}

/**
 * Order for choosing a duel's source families: better grade, then unflagged, then the later year, then the
 * same family on both sides (Eurostat against Eurostat shares one category list), then by name.
 */
function ranksBefore(x: FamilyPair, y: FamilyPair): boolean {
  const keys = (p: FamilyPair) => [gradeRank[p.grade], p.flagged ? 1 : 0, -p.year, p.fa === p.fb ? 0 : 1];
  const kx = keys(x);
  const ky = keys(y);
  for (let i = 0; i < kx.length; i++) if (kx[i] !== ky[i]) return kx[i] < ky[i];
  return x.fa + x.fb < y.fa + y.fb;
}

/**
 * Compares two regions on one measure. Takes the best grade any pair of their source families
 * reaches, then the latest year both have in those families. Returns null when they share no year.
 */
export function duel(
  a: DuelInput,
  b: DuelInput,
  measure: MeasureId,
  table: readonly ComparabilityRow[] = defaultTable as ComparabilityRow[],
): Duel | null {
  const annual = (side: DuelInput) =>
    side.observations.filter((o) => o.measure === measure && o.period.kind !== "pooled3");
  const obsA = annual(a);
  const obsB = annual(b);

  let best: { grade: Grade; caveats: string[]; year: number; fa: string; fb: string; flagged: boolean } | null = null;
  for (const fa of new Set(obsA.map((o) => o.family))) {
    for (const fb of new Set(obsB.map((o) => o.family))) {
      const yearsB = new Set(obsB.filter((o) => o.family === fb).map((o) => o.period.year));
      const common = obsA.filter((o) => o.family === fa && yearsB.has(o.period.year)).map((o) => o.period.year);
      if (common.length === 0) continue;
      const year = Math.max(...common);
      const row = gradeFor(measure, fa, fb, table);
      // A flagged figure ranks by its flagged grade here, so an unflagged pair of the same table grade wins and the
      // outline shows it (Spain's Balance theft rather than Eurostat's flagged one).
      const atYear = [...obsA.filter((o) => o.family === fa), ...obsB.filter((o) => o.family === fb)].filter((o) => o.period.year === year);
      const flagged = atYear.some((o) => o.flags.includes("not-comparable") || o.flags.includes("definition-differs"));
      const grade = flaggedGrade(row.grade, atYear);
      const candidate = { grade, caveats: row.caveats, year, fa, fb, flagged };
      if (!best || ranksBefore(candidate, best)) best = candidate;
    }
  }
  if (!best) return null;
  const { year, fa, fb } = best;

  const at = (obs: Observation[], fam: string, y: number) =>
    obs.find((o) => o.family === fam && o.period.year === y);
  const latestA = at(obsA, fa, year)!;
  const latestB = at(obsB, fb, year)!;
  let usedA = [latestA];
  let usedB = [latestB];

  // Pool the two years before when either side has too few events and both sides have all three.
  if (latestA.count < MIN_EVENTS || latestB.count < MIN_EVENTS) {
    const yrs = [year - 2, year - 1, year];
    const poolA = yrs.map((y) => at(obsA, fa, y));
    const poolB = yrs.map((y) => at(obsB, fb, y));
    if (poolA.every(Boolean) && poolB.every(Boolean)) {
      usedA = poolA as Observation[];
      usedB = poolB as Observation[];
    }
  }
  const pooled = usedA.length > 1;

  const side = (id: string, used: Observation[]): DuelSide => {
    const count = used.reduce((s, o) => s + o.count, 0);
    // Population-weighted mean equals total events over total person-years; plain mean without populations.
    const rate = used.every((o) => o.population !== null)
      ? used.reduce((s, o) => s + o.rate * o.population!, 0) / used.reduce((s, o) => s + o.population!, 0)
      : used.reduce((s, o) => s + o.rate, 0) / used.length;
    return { id, observation: used[used.length - 1], count, rate, small: count < MIN_EVENTS };
  };
  const sa = side(a.id, usedA);
  const sb = side(b.id, usedB);

  const used = [...usedA, ...usedB];
  const grade = flaggedGrade(best.grade, used);
  const caveats = [...new Set([...best.caveats, ...used.flatMap((o) => o.caveats)])];

  let verdict: Verdict;
  if (grade === "C") verdict = { kind: "none", reason: "not-comparable" };
  else if (sa.small || sb.small) verdict = { kind: "none", reason: "few-events" };
  else {
    // Both rates are above zero here, since each side has at least MIN_EVENTS events.
    const hi = Math.max(sa.rate, sb.rate);
    const lo = Math.min(sa.rate, sb.rate);
    const ratio = hi / lo;
    verdict =
      (hi - lo) / lo < SAME_BAND ? { kind: "same", ratio } : { kind: "higher", side: sa.rate > sb.rate ? "a" : "b", ratio };
  }

  return {
    measure,
    grade,
    year,
    years: [pooled ? year - 2 : year, year],
    pooled,
    a: sa,
    b: sb,
    verdict,
    caveats,
  };
}
