// Pure rules behind the Who page, kept apart from Astro so `node --test` can check them: which splits a region
// has (one per stage, basis, unit and offence, latest year each), how the stage, basis and offence chips map
// onto them, which region stands in when a region has none, and which caveats make the "cannot tell you" list.
import type { Basis, Caveat, Factor, MeasureId } from "../../lib/types.ts";

export type WhoStage = Factor["stage"];
const STAGE_ORDER: WhoStage[] = ["arrests", "convictions", "prison", "survey"];
// The opening basis separates the most: residence groups (Switzerland) before nationality.
const BASIS_ORDER: Basis[] = ["residence", "nationality", "background", "birth"];
type Unit = NonNullable<Factor["numerator"]>["unit"];

/** One split rendered on the page: all entries share stage, year, basis, measure and unit. */
export interface WhoSplitView {
  /** Panel key, also used in the markup: "<stage>|<variant>|<measure or empty>". */
  key: string;
  stage: WhoStage;
  /** "<basis>|<unit>"; a stage with two variants gets a chip for each. */
  variant: string;
  basis: Basis;
  unit: Unit;
  measure: MeasureId | null;
  year: number;
  factors: Factor[];
}

export interface WhoPlan {
  splits: WhoSplitView[];
  /** Stages in display order, each with its variants in display order, each with the offences it splits. */
  stages: { stage: WhoStage; variants: { variant: string; basis: Basis; unit: Unit; measures: MeasureId[] }[] }[];
  /** The split the page opens on: the first stage and variant, all offences. */
  initial: WhoSplitView;
}

const variantOf = (f: Factor) => `${f.basis}|${f.numerator!.unit}`;
const keyOf = (stage: WhoStage, variant: string, measure: MeasureId | null) => `${stage}|${variant}|${measure ?? ""}`;

/**
 * Groups a region's factor entries into splits and keeps the latest year of each. Entries without a numerator
 * (a source that records nothing, such as US police) are left out. Returns null when no split is left.
 * Offence chips follow the order of `measureOrder`; a measure missing from it is left out.
 */
export function planSplits(factors: readonly Factor[], measureOrder: readonly MeasureId[]): WhoPlan | null {
  const byKey = new Map<string, Factor[]>();
  for (const f of factors) {
    if (!f.numerator) continue;
    const k = `${keyOf(f.stage, variantOf(f), f.measure ?? null)}|${f.year}`;
    byKey.set(k, [...(byKey.get(k) ?? []), f]);
  }
  const latest = new Map<string, WhoSplitView>();
  for (const entries of byKey.values()) {
    const f = entries[0];
    const key = keyOf(f.stage, variantOf(f), f.measure ?? null);
    const prev = latest.get(key);
    if (prev && prev.year >= f.year) continue;
    latest.set(key, {
      key,
      stage: f.stage,
      variant: variantOf(f),
      basis: f.basis,
      unit: f.numerator!.unit,
      measure: f.measure ?? null,
      year: f.year,
      factors: entries,
    });
  }
  // A variant needs its all-offences split; per-offence splits hang off it.
  const splits = [...latest.values()].filter((s) => latest.has(keyOf(s.stage, s.variant, null)));
  if (splits.length === 0) return null;

  const stages = STAGE_ORDER.filter((st) => splits.some((s) => s.stage === st)).map((stage) => {
    const all = splits.filter((s) => s.stage === stage && s.measure === null);
    // Basis order first, then the richer split (Catalan convictions: offences by continent before people, two-way).
    all.sort((a, b) => BASIS_ORDER.indexOf(a.basis) - BASIS_ORDER.indexOf(b.basis) || b.factors.length - a.factors.length);
    return {
      stage,
      variants: all.map((s) => ({
        variant: s.variant,
        basis: s.basis,
        unit: s.unit,
        measures: measureOrder.filter((m) => latest.has(keyOf(stage, s.variant, m))),
      })),
    };
  });
  const first = stages[0];
  const initial = latest.get(keyOf(first.stage, first.variants[0].variant, null))!;
  return { splits, stages, initial };
}

/**
 * The split to open when the fragment names a measure: the opening stage and variant when they split that
 * offence, else the first stage and variant that does. Null when no split has the offence.
 */
export function splitForMeasure(plan: WhoPlan, measure: MeasureId): WhoSplitView | null {
  const order = plan.stages.flatMap((s) => s.variants.map((v) => ({ stage: s.stage, ...v })));
  const firstVariant = order[0];
  const pick =
    (firstVariant.measures.includes(measure) && firstVariant) || order.find((v) => v.measures.includes(measure));
  return pick ? plan.splits.find((s) => s.key === keyOf(pick.stage, pick.variant, measure))! : null;
}

/**
 * The population view for one stage: the foreign group of the stage's all-offences split, compared with
 * residents. Prefers the entry with the most resident populations (so the reader has a choice), then people over
 * offences and events, then the opening variant's order. Null when no entry has a resident share on its own basis.
 */
export function populationFactor(plan: WhoPlan, stage: WhoStage): Factor | null {
  const headline = ["foreign", "foreign-residents", "first-generation", "second-generation"];
  const unitRank: Record<Unit, number> = { people: 0, offences: 1, events: 2 };
  const variants = plan.stages.find((s) => s.stage === stage)?.variants ?? [];
  const candidates = variants.flatMap((v, i) => {
    const split = plan.splits.find((s) => s.key === keyOf(stage, v.variant, null))!;
    const f = headline
      .map((g) => split.factors.find((x) => x.group === g))
      .find((x) => x && x.denominators.some((d) => d.basis === x.basis));
    return f ? [{ f, i, unit: v.unit }] : [];
  });
  candidates.sort(
    (a, b) => b.f.denominators.length - a.f.denominators.length || unitRank[a.unit] - unitRank[b.unit] || a.i - b.i,
  );
  return candidates[0]?.f ?? null;
}

/**
 * The region whose split stands in for one without any: the nearest region up the `parent` chain that has one,
 * else the most populous region of the same country that has one. Null when there is none.
 */
export function standIn(
  regionId: string,
  regions: readonly { id: string; parent: string | null; country: string; population: number }[],
  hasSplit: (id: string) => boolean,
): string | null {
  const byId = new Map(regions.map((r) => [r.id, r]));
  const seen = new Set<string>([regionId]);
  for (let id = byId.get(regionId)?.parent ?? null; id && !seen.has(id); id = byId.get(id)?.parent ?? null) {
    seen.add(id);
    if (hasSplit(id)) return id;
  }
  const country = byId.get(regionId)?.country;
  const same = regions.filter((r) => r.id !== regionId && r.country === country && hasSplit(r.id));
  same.sort((a, b) => b.population - a.population);
  return same[0]?.id ?? null;
}

/** "What this split cannot tell you" shows at most this many lines. */
export const MAX_LIMITS = 4;
// The design names these two lines; they are kept when the split carries them.
const NAMED = ["who-naturalised-count-as-nationals", "who-not-adjusted"];
const severityRank: Record<Caveat["severity"], number> = { strong: 0, warn: 1, info: 2 };

/**
 * The always-visible limits of one split, at most MAX_LIMITS, most severe first. Only the first "strong"
 * caveat is kept: on this page they all say that people, not crimes, are split, and the first is the most
 * specific (such as the Mossos solved share). The naturalised and age-and-sex lines are kept when present;
 * the other caveats fill the remaining lines and all of them stay in the figure's Data disclosure.
 */
export function limitCaveats<T extends Caveat & { id: string }>(caveats: readonly T[]): T[] {
  const strong = caveats.find((c) => c.severity === "strong");
  const rest = caveats.filter((c) => c.severity !== "strong");
  const named = rest.filter((c) => NAMED.includes(c.id));
  const others = rest
    .filter((c) => !NAMED.includes(c.id))
    .sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);
  const room = MAX_LIMITS - (strong ? 1 : 0) - named.length;
  const picked = [...(strong ? [strong] : []), ...others.slice(0, Math.max(0, room)), ...named].slice(0, MAX_LIMITS);
  return picked
    .map((c) => ({ c, i: caveats.indexOf(c) }))
    .sort((a, b) => severityRank[a.c.severity] - severityRank[b.c.severity] || a.i - b.i)
    .map((x) => x.c);
}
