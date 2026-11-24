// Results that flip: pairs in which each side is higher on at least one offence, on verdicts graded A or B.
// Pure (no Astro imports), so `node --test` runs it. The Trends page lists them strongest first.
import { duel, type Duel } from "./compare.ts";
import type { Measure, Observation } from "./types.ts";

export interface FlipRow {
  measure: Measure;
  side: "a" | "b";
  ratio: number;
  duel: Duel;
}

export interface Flip {
  home: string;
  twin: string;
  /** Every A or B "higher" verdict of the pair over the core offences, in measure order. */
  rows: FlipRow[];
  /** The smaller of the two sides' largest ratios: how far the weaker direction goes. */
  strength: number;
}

/** A flip at or above this strength counts as strong and is shown before "Show all". */
export const STRONG = 1.5;

/** The pairs that flip, strongest first; pairs keep their address order (home is side a). */
export function flips(
  data: { observations: Map<string, Observation[]>; measures: Measure[] },
  pairs: { home: string; twin: string }[],
): Flip[] {
  const side = (id: string) => ({ id, observations: data.observations.get(id) ?? [] });
  const out: Flip[] = [];
  for (const { home, twin } of pairs) {
    const rows: FlipRow[] = [];
    for (const m of data.measures.filter((x) => x.core)) {
      const d = duel(side(home), side(twin), m.id);
      if (d && d.grade !== "C" && d.verdict.kind === "higher") rows.push({ measure: m, side: d.verdict.side, ratio: d.verdict.ratio, duel: d });
    }
    const top = (s: "a" | "b") => Math.max(0, ...rows.filter((r) => r.side === s).map((r) => r.ratio));
    const strength = Math.min(top("a"), top("b"));
    if (strength > 0) out.push({ home, twin, rows, strength });
  }
  return out.sort((x, y) => y.strength - x.strength);
}

/**
 * The flips shown before "Show all": up to six strong ones; with fewer than three strong, the three strongest.
 * The rest stay behind "Show all".
 */
export function shortList(list: Flip[]): { shown: Flip[]; rest: Flip[] } {
  const strong = list.filter((f) => f.strength >= STRONG).length;
  const n = strong >= 3 ? Math.min(strong, 6) : Math.min(list.length, 3);
  return { shown: list.slice(0, n), rest: list.slice(n) };
}
