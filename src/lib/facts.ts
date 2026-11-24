// The landing page's facts: verdicts the duel pages already publish, picked at build time by four rules.
// Pure (no Astro imports), so `node --test` runs it. A fact is a duel between a Catalan region and its region
// abroad on a core offence that is graded A or B, reads "higher" (so at least 20 cases on each side), differs
// by at least 2×, and has a latest year no older than 2023. The Catalan side is Catalonia, Barcelona province or
// Barcelona city, so pairs added for other regions (inside Catalonia or abroad) never change the list.
import { path, type Locale } from "../i18n.ts";
import { afterPreposition, verdictLine } from "../i18n/common.ts";
import { duel, type Duel } from "./compare.ts";
import { formatRate } from "./format.ts";
import type { OgData } from "./og/cards.ts";
import { catalanRegions } from "./pairs.ts";

export const MIN_RATIO = 2;
export const MIN_YEAR = 2023;
/** The Catalan regions a fact can be about. */
export const FACT_REGIONS = ["es-catalonia", "es-barcelona-province", "es-barcelona"];

export interface Fact {
  /** The duel's verdict line, worded as on its page: "29× higher in Philadelphia". */
  line: string;
  /** The other side after "than": "than in Barcelona". */
  than: string;
  /** true when the Catalan region is the higher side. */
  up: boolean;
  /** Region names, the Catalan region first (amber), then the region abroad (cyan). */
  a: string;
  b: string;
  /** Formatted rates, and the raw ones the bars are drawn from. */
  ra: string;
  rb: string;
  va: number;
  vb: number;
  grade: "A" | "B";
  /** Year, or the 3-year span of a pooled figure. */
  years: string;
  measure: string;
  unit: string;
  /** Source record ids, the Catalan side's first, without duplicates. */
  sources: string[];
  /** The duel page. */
  href: string;
}

const thanWord: Record<Locale, string> = { ca: "que", es: "que", en: "than" };
const inWord: Record<Locale, string> = { ca: "a", es: "en", en: "in" };
const yearsLabel = (d: Duel) => (d.pooled ? `${d.years[0]}–${d.years[1]}` : `${d.year}`);

/** Every fact for one language, in pair and measure order. */
export function facts(data: OgData, lang: Locale): Fact[] {
  const side = (id: string) => ({ id, observations: data.observations.get(id) ?? [] });
  const out: Fact[] = [];
  for (const pair of data.pairs) {
    if (!FACT_REGIONS.includes(pair.home) || (catalanRegions as readonly string[]).includes(pair.twin)) continue;
    const A = data.regions.get(pair.home);
    const B = data.regions.get(pair.twin);
    if (!A || !B) continue;
    for (const m of data.measures.filter((x) => x.core)) {
      const d = duel(side(A.id), side(B.id), m.id);
      if (!d || d.grade === "C" || d.verdict.kind !== "higher") continue;
      if (d.verdict.ratio < MIN_RATIO || d.year < MIN_YEAR) continue;
      const up = d.verdict.side === "a";
      const lower = up ? B : A;
      out.push({
        line: verdictLine(lang, d, { a: A.name[lang], b: B.name[lang] }),
        than: `${thanWord[lang]} ${afterPreposition(lang, inWord[lang], lower.name[lang])}`,
        up,
        a: A.name[lang],
        b: B.name[lang],
        ra: formatRate(lang, d.a.rate),
        rb: formatRate(lang, d.b.rate),
        va: d.a.rate,
        vb: d.b.rate,
        grade: d.grade,
        years: yearsLabel(d),
        measure: m.name[lang],
        unit: m.unitLabel[lang],
        sources: [...new Set([d.a.observation.sourceId, d.b.observation.sourceId])],
        href: path("duel", lang, { a: A.slug, b: B.slug, measure: m.slug }),
      });
    }
  }
  return out;
}
