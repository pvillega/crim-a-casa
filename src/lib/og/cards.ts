// What each shareable page shares: its image path, its share text, and the card the image is drawn from.
// Pure (no Astro imports), so `node --test` runs it; load.ts builds OgData from the content collections.
//
// Pages call the *Share function for their page and pass `image` and `text` to ShareSheet and to their
// og:image meta. Image paths use region and measure ids, not slugs:
//   /og/<lang>/home.png, /og/<lang>/region/<id>.png, /og/<lang>/compare/<a>-vs-<b>.png,
//   /og/<lang>/compare/<a>-vs-<b>/<measure>.png, /og/<lang>/who/<id>.png
import { locales, path, ui, type Locale } from "../../i18n.ts";
import { bases, counted, grades, groupLabel, separation, stages, tiers, verdictLine } from "../../i18n/common.ts";
import { share as strings, stageOf } from "../../i18n/share.ts";
import { duel, type Duel } from "../compare.ts";
import { formatRate, formatShare } from "../format.ts";
import type { Caveat, CountUnit, Factor, GroupId, Measure, MeasureId, Observation, Pair, Region, Source } from "../types.ts";
import type { Card, Chip, LegendItem, Row, SplitBar, SplitColour } from "./svg.ts";
import { cardMaps, mapCredit, pairLayout } from "./maps.ts";
import { allPairs, catalanRegions } from "../pairs.ts";

export interface OgData {
  regions: Map<string, Region>;
  observations: Map<string, Observation[]>;
  factors: Map<string, Factor[]>;
  caveats: Map<string, Caveat>;
  sources: Map<string, Source>;
  /** In display order. */
  measures: Measure[];
  pairs: Pair[];
}

export interface Share {
  /** Root-relative PNG path. */
  image: string;
  /** Written at build time: verdict, both numbers, unit and year. Short enough for X with the link. */
  text: string;
  card: Card;
}

const HOST = "crimacasa.com";
const severity: Record<Caveat["severity"], number> = { strong: 0, warn: 1, info: 2 };

const core = (data: OgData) => data.measures.filter((m) => m.core);
const catalan = (id: string) => (catalanRegions as readonly string[]).includes(id);

/**
 * The measures one pair is compared on, in display order: every core measure both sides share a year of, and,
 * between two Catalan regions, "all recorded offences" too (both come from the Balance, so the totals count the
 * same thing; across countries they do not). Each one has a comparison page and a share card.
 */
export function pairMeasures(data: OgData, home: string, twin: string): { m: Measure; d: Duel }[] {
  const both = catalan(home) && catalan(twin);
  return data.measures
    .filter((m) => m.core || (both && m.id === "tot"))
    .map((m) => ({ m, d: duelOf(data, home, twin, m.id) }))
    .filter((x): x is { m: Measure; d: Duel } => !!x.d);
}
const yearsLabel = (d: Duel) => (d.pooled ? `${d.years[0]}–${d.years[1]}` : `${d.year}`);
const side = (data: OgData, id: string) => ({ id, observations: data.observations.get(id) ?? [] });

/** The strongest caveat's short text, for the one line an image has room for. */
function topCaveat(data: OgData, ids: string[], lang: Locale): string | undefined {
  const found = ids.map((id) => data.caveats.get(id)).filter((c): c is Caveat => !!c);
  found.sort((a, b) => severity[a.severity] - severity[b.severity]);
  return found[0]?.short[lang];
}

/** The stage chip, only when the data is not recorded crime (arrests, convictions, prison, survey); pvillega
 * asked for no "Recorded crime" label anywhere, as the pages do (BasisChips). */
function stageChips(data: OgData, sourceId: string, lang: Locale): Chip[] {
  const stage = data.sources.get(sourceId)?.stage;
  return stage && stage !== "population" && stage !== "recorded" ? [{ text: stages[lang][stage] }] : [];
}

function duelOf(data: OgData, home: string, twin: string, measure: MeasureId): Duel | null {
  if (!data.regions.has(home) || !data.regions.has(twin)) return null;
  return duel(side(data, home), side(data, twin), measure);
}

/** The comparison stage of a duel, as the page draws it: both maps on the stage's scale rule, overlapping, and two columns. */
function duelStage(data: OgData, d: Duel, names: { a: string; b: string }, lang: Locale): Card extends infer C ? (C extends { stage?: infer S } ? S : never) : never {
  const mapA = data.regions.get(d.a.id)?.map;
  const mapB = data.regions.get(d.b.id)?.map;
  const layout = mapA && mapB ? pairLayout(mapA, mapB) : null;
  if (!layout) return undefined as never;
  const side = (name: string, s: Duel["a"]) => ({ name, figure: `${s.small ? "≈" : ""}${formatRate(lang, s.rate)}`, value: s.rate, small: s.small });
  const credits = [...new Set([mapA!, mapB!].flatMap((m) => mapCredit(m) ?? []))];
  return { input: { layout, home: side(names.a, d.a), twin: side(names.b, d.b), outline: d.grade === "C" }, credits } as never;
}

/** One duel: verdict and both rates on one scale. Null when the two regions share no year. */
export function duelShare(data: OgData, lang: Locale, home: string, twin: string, measureId: MeasureId): Share | null {
  const d = duelOf(data, home, twin, measureId);
  const m = data.measures.find((x) => x.id === measureId);
  if (!d || !m) return null;
  const A = data.regions.get(home)!;
  const B = data.regions.get(twin)!;
  const names = { a: A.name[lang], b: B.name[lang] };
  const verdict = verdictLine(lang, d, names);
  const rate = (s: Duel["a"]) => `${s.small ? "≈" : ""}${formatRate(lang, s.rate)}`;
  const years = yearsLabel(d);
  const unit = m.unitLabel[lang];
  const card: Card = {
    kind: "bars",
    kicker: `${m.name[lang]} · ${years}`,
    headline: verdict,
    bars: [
      { label: names.a, value: rate(d.a), amount: d.a.rate, tone: "home" },
      { label: names.b, value: rate(d.b), amount: d.b.rate, tone: "twin" },
    ],
    max: Math.max(d.a.rate, d.b.rate),
    outline: d.grade === "C",
    unit,
    note: topCaveat(data, d.caveats, lang),
    chips: [{ grade: d.grade, text: grades[lang][d.grade].meaning }, ...stageChips(data, d.a.observation.sourceId, lang)],
    url: HOST + path("duel", lang, { a: A.slug, b: B.slug, measure: m.slug }),
    stage: duelStage(data, d, names, lang),
  };
  const text = `${m.name[lang]}, ${years}. ${verdict}. ${names.a} ${rate(d.a)} vs ${names.b} ${rate(d.b)} ${unit}.`;
  return { image: `/og/${lang}/compare/${home}-vs-${twin}/${measureId}.png`, text, card };
}

/** All core measures for one pair, one verdict row each. Null when no measure has a duel. */
export function scorecardShare(data: OgData, lang: Locale, home: string, twin: string): Share | null {
  const duels = pairMeasures(data, home, twin);
  if (duels.length === 0) return null;
  const A = data.regions.get(home)!;
  const B = data.regions.get(twin)!;
  const names = { a: A.name[lang], b: B.name[lang] };
  const yrs = [...new Set(duels.map((x) => yearsLabel(x.d)))].sort();
  const card: Card = {
    kind: "rows",
    // Pairs inside Catalonia cross the size tiers, so they name no tier.
    kicker: A.tier !== "none" && !catalan(twin) ? tiers[lang][A.tier] : yrs.join(", "),
    title: [{ text: names.a, tone: "home" }, { text: " vs ", tone: "dim" }, { text: names.b, tone: "twin" }],
    rows: duels.map(({ m, d }): Row => {
      const v = d.verdict;
      return {
        label: m.name[lang],
        grade: d.grade,
        value: verdictLine(lang, d, names),
        tone: v.kind === "higher" ? (v.side === "a" ? "home" : "twin") : "dim",
      };
    }),
    chips: [...stageChips(data, duels[0].d.a.observation.sourceId, lang), { text: yrs.join(", ") }],
    url: HOST + path("scorecard", lang, { a: A.slug, b: B.slug }),
  };
  // Lead with verdicts that point in different directions, then the rest in measure order.
  const ranked = duels.filter((x) => x.d.verdict.kind !== "none");
  const lead = flipOf(duels) ?? ranked.slice(0, 2);
  const parts = lead.map(({ m, d }) => `${m.name[lang]}: ${verdictLine(lang, d, names)}`);
  const text = `${names.a} vs ${names.b} (${yrs.join(", ")})${parts.length ? `. ${parts.join(". ")}` : ""}.`;
  return { image: `/og/${lang}/compare/${home}-vs-${twin}.png`, text, card };
}

/** Two A or B measures whose verdicts point to different regions, as on the home page's flips strip. */
function flipOf(duels: { m: Measure; d: Duel }[]): { m: Measure; d: Duel }[] | null {
  const higher = (s: "a" | "b") =>
    duels.find(({ d }) => d.grade !== "C" && d.verdict.kind === "higher" && d.verdict.side === s);
  const a = higher("a");
  const b = higher("b");
  if (!a || !b) return null;
  return [a, b].sort((x, y) => x.m.order - y.m.order);
}

/** The first pair in display order with a flip, and its two duels. */
export function findFlip(data: OgData): { pair: Pair; duels: { m: Measure; d: Duel }[] } | null {
  for (const pair of data.pairs) {
    const duels = core(data)
      .map((m) => ({ m, d: duelOf(data, pair.home, pair.twin, m.id) }))
      .filter((x): x is { m: Measure; d: Duel } => !!x.d);
    const flip = flipOf(duels);
    if (flip) return { pair, duels: flip };
  }
  return null;
}

/** One region's latest core rates. Rates of different offences are listed, not drawn on one scale. */
export function regionShare(data: OgData, lang: Locale, id: string): Share | null {
  const R = data.regions.get(id);
  if (!R) return null;
  const obs = (data.observations.get(id) ?? []).filter((o) => o.period.kind !== "pooled3");
  const latest = core(data)
    .map((m) => {
      const list = obs.filter((o) => o.measure === m.id);
      const year = Math.max(...list.map((o) => o.period.year));
      return { m, o: list.find((o) => o.period.year === year) };
    })
    .filter((x): x is { m: Measure; o: Observation } => !!x.o);
  const years = [...new Set(latest.map((x) => x.o.period.year))].sort();
  const rate = (o: Observation) => `${o.count < 20 ? "≈" : ""}${formatRate(lang, o.rate)}`;
  const unit = core(data)[0]?.unitLabel[lang] ?? "";
  const source = latest[0] && data.sources.get(latest[0].o.sourceId);
  // The map shows violent robbery (the first core measure common everywhere with enough cases), else the first row.
  const shown = latest.find((x) => x.m.id === "rob") ?? latest[0];
  const mapped =
    shown &&
    cardMaps(
      [{ regionMap: R.map, label: `${shown.m.name[lang]} · ${shown.o.period.year}`, tone: R.role === "home" ? "home" : "twin", rate: shown.o.rate, value: rate(shown.o) }],
      false,
    );
  const card: Card = {
    kind: "rows",
    kicker: R.tier !== "none" ? tiers[lang][R.tier] : "",
    title: [{ text: R.name[lang], tone: R.role === "home" ? "home" : "twin" }],
    subtitle: latest.length ? `${unit} · ${years.join(", ")}` : undefined,
    rows: latest.map(({ m, o }) => ({ label: m.name[lang], value: rate(o) })),
    note: source ? `${strings[lang].source}: ${source.publisher}, ${source.title}` : undefined,
    chips: latest[0] ? stageChips(data, latest[0].o.sourceId, lang) : [],
    url: HOST + path("region", lang, { region: R.slug }),
    maps: mapped || undefined,
  };
  const top2 = latest.slice(0, 2).map(({ m, o }) => `${m.name[lang]} ${rate(o)}`);
  const text = top2.length ? `${R.name[lang]} (${years.join(", ")}): ${top2.join(", ")} ${unit}.` : `${R.name[lang]}.`;
  return { image: `/og/${lang}/region/${id}.png`, text, card };
}

/** One part of a split bar: a group's share of the stage or of residents. */
export interface SplitPart {
  group: GroupId | "unknown";
  label: string;
  /** Share of the stage's total. */
  stage: number;
  /** Share of residents, or null for a group with no resident population (drawn hatched). */
  residents: number | null;
}

/** A split reduced to what the card draws: the local group, the foreign parts and the headline group. */
export interface WhoSplit {
  factors: Factor[];
  stage: Factor["stage"];
  year: number;
  basis: Factor["basis"];
  unit: CountUnit;
  /** The year of the resident figures. */
  residentsYear: number;
  local: SplitPart;
  /** The foreign side, in the fixed colour order; never below continent level. */
  parts: SplitPart[];
  /** The group the headline and share text name, compared on the same basis on both sides. */
  headline: SplitPart & { residents: number };
  /** The whole foreign side, whatever parts are drawn. */
  side: { stage: number; residents: number };
  unknown: number;
}

const stageOrder: Record<Factor["stage"], number> = { arrests: 0, convictions: 1, prison: 2, survey: 3 };
const continents = ["africa", "americas", "europe", "asia"] as const;
// The foreign side's top-level groups per basis, in colour order. Nationality and birth split `foreign` by continent.
const sideGroups: Record<Factor["basis"], readonly GroupId[]> = {
  nationality: ["foreign"],
  birth: ["foreign"],
  residence: ["foreign-residents", "asylum", "non-residents"],
  background: ["first-generation", "second-generation"],
};

/**
 * Reduces one split (entries sharing stage, year, basis, measure and unit) to the card's bars, or null when
 * no foreign-side group has a resident share on the split's own basis: a mixed-basis ratio never headlines.
 * Nationals are total less foreign when the split has no `nationals` entry, as the design defines them.
 * Countries are left out: cards stop at continent level.
 */
export function whoSplit(factors: Factor[], lang: Locale): WhoSplit | null {
  const f0 = factors[0];
  if (!f0?.numerator) return null;
  const { total } = f0.numerator;
  const unknown = f0.numerator.unknownShare ?? 0;
  const known = 1 - unknown;
  const entry = (g: GroupId) => factors.find((f) => f.group === g && f.numerator);
  const res = (f: Factor | undefined) => f?.denominators.find((d) => d.basis === f0.basis) ?? null;
  const part = (g: GroupId, f: Factor | undefined): SplitPart | null =>
    f ? { group: g, label: groupLabel(lang, g), stage: f.numerator!.count / total, residents: res(f)?.share ?? null } : null;

  const top = sideGroups[f0.basis].map((g) => part(g, entry(g))).filter((p): p is SplitPart => !!p);
  if (top.length === 0) return null;
  const headline = top.find((p) => p.residents !== null);
  if (!headline) return null;

  const localId: GroupId = f0.basis === "background" ? "native-background" : "nationals";
  const sideStage = top.reduce((s, p) => s + p.stage, 0);
  const sideRes = top.every((p) => p.residents !== null || p.group === "non-residents")
    ? top.reduce((s, p) => s + (p.residents ?? 0), 0)
    : null;
  const local = part(localId, entry(localId)) ?? {
    group: localId,
    label: groupLabel(lang, localId),
    stage: Math.max(known - sideStage, 0),
    residents: sideRes === null ? null : Math.max(1 - sideRes, 0),
  };
  if (local.residents === null) return null;

  // One foreign block, or its continents (child entries, or top-level continents in splits written before
  // `parent` existed) with the rest as "other". The resident bar splits by continent only when every one has a figure.
  let parts = top;
  if (top.length === 1 && top[0].group === "foreign") {
    const foreign = top[0];
    const conts = continents
      .map((g) => factors.find((f) => f.group === g && f.numerator && (f.parent ?? "foreign") === "foreign"))
      .map((f, i) => part(continents[i], f))
      .filter((p): p is SplitPart => !!p);
    if (conts.length > 0) {
      const withRes = conts.every((p) => p.residents !== null);
      const rest: SplitPart = {
        group: "other",
        label: groupLabel(lang, "other"),
        stage: Math.max(foreign.stage - conts.reduce((s, p) => s + p.stage, 0), 0),
        residents: withRes ? Math.max(foreign.residents! - conts.reduce((s, p) => s + p.residents!, 0), 0) : null,
      };
      // "Other" only when it is at least 0.5% on either bar, so rounding leftovers do not get a swatch.
      parts = [...conts, ...(rest.stage >= 0.005 || (rest.residents ?? 0) >= 0.005 ? [rest] : [])];
      if (!withRes) parts = parts.map((p) => ({ ...p, residents: null }));
    }
  }
  const years = factors.flatMap((f) => (res(f) ? [res(f)!.year] : []));
  return {
    factors,
    stage: f0.stage,
    year: f0.year,
    basis: f0.basis,
    unit: f0.numerator.unit,
    residentsYear: Math.max(...years),
    local,
    parts,
    headline: headline as SplitPart & { residents: number },
    side: { stage: sideStage, residents: sideRes ?? 1 - local.residents },
    unknown,
  };
}

/** The split a Who card shows: all offences, the latest year, then arrests, convictions, prison and survey. */
export function pickWhoSplit(factors: Factor[], lang: Locale): WhoSplit | null {
  const splits = new Map<string, Factor[]>();
  for (const f of factors) {
    if (f.measure || !f.numerator) continue;
    const key = `${f.stage}|${f.year}|${f.basis}|${f.numerator.unit}`;
    splits.set(key, [...(splits.get(key) ?? []), f]);
  }
  const usable = [...splits.values()].map((s) => whoSplit(s, lang)).filter((s): s is WhoSplit => !!s);
  usable.sort((x, y) => y.year - x.year || stageOrder[x.stage] - stageOrder[y.stage]);
  return usable[0] ?? null;
}

/** Colours of the split, as in --group-* in tokens.css: continents and residence groups take 1 to 4 in order. */
function splitColour(p: SplitPart, i: number): SplitColour {
  if (p.group === "nationals" || p.group === "native-background") return "nationals";
  if (p.group === "foreign") return "foreign";
  if (p.group === "other" || p.group === "unknown") return p.group;
  return (["g1", "g2", "g3", "g4"] as const)[i] ?? "other";
}

/** The Who card: who was counted at one stage against who lives there, as two aligned 100% bars. */
export function whoShare(data: OgData, lang: Locale, id: string): Share | null {
  const R = data.regions.get(id);
  const s = R && pickWhoSplit(data.factors.get(id) ?? [], lang);
  if (!R || !s) return null;
  const t = strings[lang];
  const pct = (v: number) => formatShare(lang, v);
  const h = s.headline;
  const headline = `${h.label}: ${pct(h.stage)} ${stageOf[lang][s.stage]}, ${pct(h.residents)} ${t.residents}`;
  const sep: keyof (typeof separation)["en"] =
    s.basis === "residence" ? "separated" : s.basis === "background" ? "residents-only" : "not-separated";
  const basis = t.sameBasis(bases[lang][s.basis].toLowerCase());
  const coloured = s.parts.map((p, i) => ({ p, colour: splitColour(p, i) }));
  const foreignLabel = s.parts.length === 1 ? s.parts[0].label : groupLabel(lang, "foreign");
  const endColour: SplitColour = s.parts.length === 1 ? coloured[0].colour : "foreign";
  const bars: SplitBar[] = [
    {
      label: `${stages[lang][s.stage]} · ${s.year}`,
      segments: [
        { share: s.local.stage, colour: "nationals" },
        ...coloured.map(({ p, colour }) => ({ share: p.stage, colour, hatched: p.residents === null && p.group === "non-residents" })),
      ],
      left: { text: `${s.local.label} ${pct(s.local.stage)}`, colour: "nationals" },
      right: { text: `${foreignLabel} ${pct(s.side.stage)}`, colour: endColour },
    },
    {
      label: `${t.residentsBar} · ${s.residentsYear}`,
      segments: [
        { share: s.local.residents!, colour: "nationals" },
        ...(s.parts.every((p) => p.residents === null || p.group === "non-residents")
          ? s.parts.some((p) => p.residents !== null)
            ? coloured.filter(({ p }) => p.residents !== null).map(({ p, colour }) => ({ share: p.residents!, colour }))
            : [{ share: 1 - s.local.residents!, colour: endColour }]
          : coloured.map(({ p, colour }) => ({ share: p.residents ?? 0, colour }))),
      ],
      left: { text: `${s.local.label} ${pct(s.local.residents!)}`, colour: "nationals" },
      right: { text: `${foreignLabel} ${pct(s.side.residents)}`, colour: endColour },
    },
  ];
  const legend: LegendItem[] = coloured.map(({ p, colour }) => ({
    text: p.residents === null ? `${p.label} ${pct(p.stage)}` : `${p.label} ${pct(p.stage)} · ${pct(p.residents)}`,
    colour,
    hatched: p.residents === null && p.group === "non-residents",
  }));
  if (s.unknown > 0) legend.push({ text: `${t.unknown} ${pct(s.unknown)}`, colour: "unknown" });
  const caveats = [...new Set(s.factors.flatMap((f) => f.caveats))];
  const card: Card = {
    kind: "split",
    kicker: `${R.name[lang]} · ${s.year}`,
    headline,
    tags: [{ text: basis }, { text: counted[lang][s.unit] }, { text: separation[lang][sep] }],
    bars,
    legend: s.parts.length > 1 || s.unknown > 0 ? legend : [],
    note: topCaveat(data, caveats, lang),
    chips: [{ text: stages[lang][s.stage] }],
    url: HOST + path("who", lang, { region: R.slug }),
  };
  const lower = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);
  const text = `${R.name[lang]}, ${s.year}. ${headline} (${lower(basis)}; ${lower(separation[lang][sep])}).`;
  return { image: `/og/${lang}/who/${id}.png`, text, card };
}

/** The home page: tagline, the three size tiers and the first flip. */
export function homeShare(data: OgData, lang: Locale): Share {
  const homes = [...data.regions.values()].filter((r) => r.role === "home" && r.tier !== "none");
  homes.sort((a, b) => "LMS".indexOf(a.tier) - "LMS".indexOf(b.tier));
  const rows: Row[] = homes.map((r) => ({
    label: tiers[lang][r.tier as "L" | "M" | "S"],
    value: `${r.name[lang]} · ${strings[lang].comparisons(data.pairs.filter((p) => p.home === r.id).length)}`,
    tone: "home",
  }));
  const flip = findFlip(data);
  let flipText = "";
  if (flip) {
    const A = data.regions.get(flip.pair.home)!;
    const B = data.regions.get(flip.pair.twin)!;
    const names = { a: A.name[lang], b: B.name[lang] };
    for (const { m, d } of flip.duels) {
      const v = d.verdict;
      rows.push({
        label: m.name[lang],
        grade: d.grade,
        value: verdictLine(lang, d, names),
        tone: v.kind === "higher" && v.side === "a" ? "home" : "twin",
      });
    }
    flipText = ` ${flip.duels.map(({ m, d }) => `${m.name[lang]}: ${verdictLine(lang, d, names)}`).join(". ")} (${yearsLabel(flip.duels[0].d)}).`;
  }
  const card: Card = {
    kind: "rows",
    kicker: "",
    title: [{ text: ui[lang].tagline }],
    rows,
    chips: [],
    url: HOST + path("home", lang),
  };
  return { image: `/og/${lang}/home.png`, text: `${ui[lang].tagline}.${flipText}`, card };
}

/** Every share image the site builds, in every language. */
export function allShares(data: OgData): Share[] {
  const out: Share[] = [];
  const add = (s: Share | null) => s && out.push(s);
  for (const lang of locales) {
    add(homeShare(data, lang));
    for (const r of data.regions.values()) {
      // Context regions (England and Wales, the Netherlands) have a Who page but no region page.
      if (r.role !== "context") add(regionShare(data, lang, r.id));
      add(whoShare(data, lang, r.id));
    }
    for (const p of allPairs(data.pairs)) {
      add(scorecardShare(data, lang, p.home, p.twin));
      for (const { m } of pairMeasures(data, p.home, p.twin)) add(duelShare(data, lang, p.home, p.twin, m.id));
    }
  }
  return out;
}
