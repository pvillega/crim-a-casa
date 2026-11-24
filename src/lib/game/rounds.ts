// The higher-or-lower game's rounds, derived at build time from the same duels the duel pages show.
// Pure (no Astro imports), so `node --test` runs it. Only duels graded A or B with a verdict become rounds:
// grade C, too few events and "about the same" never do, so every answer is one the site stands behind.
// Repeated strings sit in lookup lists, so the JSON the page inlines stays small.
import { path, type Locale } from "../../i18n.ts";
import { grades, verdictLine } from "../../i18n/common.ts";
import { duel, type Duel } from "../compare.ts";
import { formatRate } from "../format.ts";
import type { OgData } from "../og/cards.ts";
import type { Stage } from "../types.ts";

export interface Round {
  /** Index into GameData.pairs. */
  p: number;
  /** Index into GameData.measures. */
  m: number;
  /** Formatted rates of the home region and the twin. Rounds with few events are excluded, so none needs "≈". */
  ra: string;
  rb: string;
  /** 1 when the twin's rate is higher than the home region's, 0 when lower. */
  up: 0 | 1;
  /** Grade, A or B. */
  g: "A" | "B";
  /** Year, or the 3-year span of a pooled figure. */
  y: string;
  /** The duel's verdict line, worded as on its page. */
  v: string;
  /** Indexes into GameData.sources: the home side's, then the twin's when it differs. */
  s: number[];
  /** Index into GameData.stages: what the rates count, shown as a basis chip. */
  st: number;
}

export interface GameData {
  /** Home region and twin by name, and the scorecard path; a round's duel page is `path + measure slug + "/"`. */
  pairs: { a: string; b: string; path: string }[];
  measures: { name: string; unit: string; slug: string }[];
  /** Publisher and title, linked on the page to the source's entry on the Sources and method page. */
  sources: { id: string; label: string }[];
  stages: Exclude<Stage, "population">[];
  grades: Record<"A" | "B", string>;
  rounds: Round[];
}

const yearsLabel = (d: Duel) => (d.pooled ? `${d.years[0]}–${d.years[1]}` : `${d.year}`);

/** Every round for one language, in pair and measure order. */
export function gameData(data: OgData, lang: Locale): GameData {
  const out: GameData = {
    pairs: [],
    measures: [],
    sources: [],
    stages: [],
    grades: { A: grades[lang].A.meaning, B: grades[lang].B.meaning },
    rounds: [],
  };
  const index = <T>(list: T[], key: (x: T) => string, value: T) => {
    const i = list.findIndex((x) => key(x) === key(value));
    return i >= 0 ? i : list.push(value) - 1;
  };
  const side = (id: string) => ({ id, observations: data.observations.get(id) ?? [] });
  for (const pair of data.pairs) {
    const A = data.regions.get(pair.home);
    const B = data.regions.get(pair.twin);
    if (!A || !B) continue;
    const names = { a: A.name[lang], b: B.name[lang] };
    for (const m of data.measures.filter((x) => x.core)) {
      const d = duel(side(pair.home), side(pair.twin), m.id);
      if (!d || d.grade === "C" || d.verdict.kind !== "higher") continue;
      const s = [...new Set([d.a.observation.sourceId, d.b.observation.sourceId])].map((id) => {
        const src = data.sources.get(id);
        return index(out.sources, (x) => x.id, { id, label: src ? `${src.publisher}, ${src.title}` : id });
      });
      const stage = data.sources.get(d.a.observation.sourceId)?.stage;
      out.rounds.push({
        p: index(out.pairs, (x) => x.path, { ...names, path: path("scorecard", lang, { a: A.slug, b: B.slug }) }),
        m: index(out.measures, (x) => x.slug, { name: m.name[lang], unit: m.unitLabel[lang], slug: m.slug[lang] }),
        ra: formatRate(lang, d.a.rate),
        rb: formatRate(lang, d.b.rate),
        up: d.verdict.side === "b" ? 1 : 0,
        g: d.grade,
        y: yearsLabel(d),
        v: verdictLine(lang, d, names),
        s,
        st: index(out.stages, (x) => x, stage && stage !== "population" ? stage : "recorded"),
      });
    }
  }
  return out;
}
