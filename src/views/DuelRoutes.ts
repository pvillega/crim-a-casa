// Static paths for the comparison pages: one Summary (scorecard) per pair and one page per pair and measure it is
// compared on. The pairs are the curated pairs abroad and the 15 inside Catalonia (src/lib/pairs.ts); the
// measures follow pairMeasures in src/lib/og/cards.ts, so every page has its share card. The six route files
// call these with their language.
import { pairSlug, type Locale } from "../i18n";
import { pairMeasures } from "../lib/og/cards";
import { loadOgData } from "../lib/og/load";
import { allPairs } from "../lib/pairs";
import type { MeasureId } from "../lib/types";

async function pairs(lang: Locale) {
  const data = await loadOgData();
  return allPairs(data.pairs)
    .filter((p) => data.regions.has(p.home) && data.regions.has(p.twin))
    .map((p) => {
      const A = data.regions.get(p.home)!;
      const B = data.regions.get(p.twin)!;
      const measures = pairMeasures(data, p.home, p.twin).map(({ m }) => ({ id: m.id as MeasureId, slug: m.slug[lang] }));
      return { home: p.home, twin: p.twin, pair: pairSlug(A.slug[lang], B.slug[lang]), measures };
    });
}

export async function scorecardPaths(lang: Locale) {
  return (await pairs(lang))
    .filter((p) => p.measures.length > 0)
    .map((p) => ({ params: { pair: p.pair }, props: { home: p.home, twin: p.twin } }));
}

export async function duelPaths(lang: Locale) {
  return (await pairs(lang)).flatMap((p) =>
    p.measures.map((m) => ({ params: { pair: p.pair, measure: m.slug }, props: { home: p.home, twin: p.twin, measure: m.id } })),
  );
}
