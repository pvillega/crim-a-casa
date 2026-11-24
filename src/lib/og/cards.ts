// What each shareable page shares: its image path, its share text, and the card the image is drawn from.
// Pure (no Astro imports), so `node --test` runs it; load.ts builds OgData from the content collections.
//
// Pages call the *Share function for their page and pass `image` and `text` to ShareSheet and to their
// og:image meta. Image paths use region and measure ids, not slugs:
//   /og/<lang>/home.png, /og/<lang>/region/<id>.png, /og/<lang>/compare/<a>-vs-<b>.png,
//   /og/<lang>/compare/<a>-vs-<b>/<measure>.png, /og/<lang>/who/<id>.png
import { locales, path, ui, type Locale } from "../../i18n.ts";
import { bases, grades, stages, tiers, verdictLine } from "../../i18n/common.ts";
import { groups, share as strings, stageBar, stageOf } from "../../i18n/share.ts";
import { duel, type Duel } from "../compare.ts";
import { formatRate, formatShare } from "../format.ts";
import type { Caveat, Factor, Measure, MeasureId, Observation, Pair, Region, Source } from "../types.ts";
import type { Card, Chip, Row } from "./svg.ts";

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
const yearsLabel = (d: Duel) => (d.pooled ? `${d.years[0]}–${d.years[1]}` : `${d.year}`);
const side = (data: OgData, id: string) => ({ id, observations: data.observations.get(id) ?? [] });

/** The strongest caveat's short text, for the one line an image has room for. */
function topCaveat(data: OgData, ids: string[], lang: Locale): string | undefined {
  const found = ids.map((id) => data.caveats.get(id)).filter((c): c is Caveat => !!c);
  found.sort((a, b) => severity[a.severity] - severity[b.severity]);
  return found[0]?.short[lang];
}

function stageChip(data: OgData, sourceId: string, lang: Locale): Chip {
  const stage = data.sources.get(sourceId)?.stage;
  return { text: stages[lang][stage && stage !== "population" ? stage : "recorded"] };
}

function duelOf(data: OgData, home: string, twin: string, measure: MeasureId): Duel | null {
  if (!data.regions.has(home) || !data.regions.has(twin)) return null;
  return duel(side(data, home), side(data, twin), measure);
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
    chips: [{ grade: d.grade, text: grades[lang][d.grade].meaning }, stageChip(data, d.a.observation.sourceId, lang)],
    url: HOST + path("duel", lang, { a: A.slug, b: B.slug, measure: m.slug }),
  };
  const text = `${m.name[lang]}, ${years}. ${verdict}. ${names.a} ${rate(d.a)} vs ${names.b} ${rate(d.b)} ${unit}.`;
  return { image: `/og/${lang}/compare/${home}-vs-${twin}/${measureId}.png`, text, card };
}

/** All core measures for one pair, one verdict row each. Null when no measure has a duel. */
export function scorecardShare(data: OgData, lang: Locale, home: string, twin: string): Share | null {
  const duels = core(data)
    .map((m) => ({ m, d: duelOf(data, home, twin, m.id) }))
    .filter((x): x is { m: Measure; d: Duel } => !!x.d);
  if (duels.length === 0) return null;
  const A = data.regions.get(home)!;
  const B = data.regions.get(twin)!;
  const names = { a: A.name[lang], b: B.name[lang] };
  const yrs = [...new Set(duels.map((x) => yearsLabel(x.d)))].sort();
  const card: Card = {
    kind: "rows",
    kicker: A.tier !== "none" ? tiers[lang][A.tier] : yrs.join(", "),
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
    chips: [stageChip(data, duels[0].d.a.observation.sourceId, lang), { text: yrs.join(", ") }],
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
  const card: Card = {
    kind: "rows",
    kicker: R.tier !== "none" ? tiers[lang][R.tier] : "",
    title: [{ text: R.name[lang], tone: R.role === "home" ? "home" : "twin" }],
    subtitle: latest.length ? `${unit} · ${years.join(", ")}` : undefined,
    rows: latest.map(({ m, o }) => ({ label: m.name[lang], value: rate(o) })),
    note: source ? `${strings[lang].source}: ${source.publisher}, ${source.title}` : undefined,
    chips: latest[0] ? [stageChip(data, latest[0].o.sourceId, lang)] : [],
    url: HOST + path("region", lang, { region: R.slug }),
  };
  const shown = latest.slice(0, 2).map(({ m, o }) => `${m.name[lang]} ${rate(o)}`);
  const text = shown.length ? `${R.name[lang]} (${years.join(", ")}): ${shown.join(", ")} ${unit}.` : `${R.name[lang]}.`;
  return { image: `/og/${lang}/region/${id}.png`, text, card };
}

/**
 * The factor a Who card headlines: the latest year whose numerator and one denominator use the same basis,
 * preferring arrests, then convictions, prison and survey. Mixed-basis ratios never headline a card, so a region
 * without such a factor gets no Who image (its Who page shares the home image instead).
 */
export function pickWhoFactor(factors: Factor[]): { factor: Factor; denominator: Factor["denominators"][number] } | null {
  const order: Record<Factor["stage"], number> = { arrests: 0, convictions: 1, prison: 2, survey: 3 };
  const usable = factors
    .map((factor) => ({ factor, denominator: factor.denominators.find((d) => d.basis === factor.basis) }))
    .filter((x): x is { factor: Factor; denominator: Factor["denominators"][number] } => !!x.factor.numerator && !!x.denominator);
  usable.sort((x, y) => y.factor.year - x.factor.year || order[x.factor.stage] - order[y.factor.stage]);
  return usable[0] ?? null;
}

/** A group's share at one justice stage against its share of residents, on the same basis. */
export function whoShare(data: OgData, lang: Locale, id: string): Share | null {
  const R = data.regions.get(id);
  const pick = pickWhoFactor(data.factors.get(id) ?? []);
  if (!R || !pick) return null;
  const { factor: f, denominator: d } = pick;
  const t = strings[lang];
  const numShare = f.numerator!.count / f.numerator!.total;
  const group = groups[lang][f.group] ?? bases[lang][f.basis];
  const basis = t.sameBasis(bases[lang][f.basis].toLowerCase());
  const x = formatShare(lang, numShare);
  const y = formatShare(lang, d.share);
  const headline = `${group}: ${x} ${stageOf[lang][f.stage]}, ${y} ${t.residents}`;
  const card: Card = {
    kind: "bars",
    kicker: `${R.name[lang]} · ${f.year}`,
    headline,
    bars: [
      { label: stageBar[lang][f.stage], value: x, amount: numShare, tone: R.role === "home" ? "home" : "twin" },
      { label: `${t.residentsBar} (${d.year})`, value: y, amount: d.share, tone: "dim" },
    ],
    // Shares are drawn on the whole 0 to 100% scale.
    max: 1,
    outline: false,
    unit: "",
    note: topCaveat(data, f.caveats, lang),
    chips: [{ text: basis }, { text: stages[lang][f.stage] }],
    url: HOST + path("who", lang, { region: R.slug }),
  };
  const text = `${R.name[lang]}, ${f.year}. ${headline} (${basis.charAt(0).toLowerCase()}${basis.slice(1)}).`;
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
    chips: [{ text: stages[lang].recorded }],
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
      if (r.role === "context") continue;
      add(regionShare(data, lang, r.id));
      add(whoShare(data, lang, r.id));
    }
    for (const p of data.pairs) {
      add(scorecardShare(data, lang, p.home, p.twin));
      for (const m of core(data)) add(duelShare(data, lang, p.home, p.twin, m.id));
    }
  }
  return out;
}
