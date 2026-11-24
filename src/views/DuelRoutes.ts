// Static paths for the duel pages: one scorecard per pair in pairs.json and one page per pair and core measure
// that has a duel (both regions share a year). The six route files call these with their language.
import { pairSlug, type Locale } from "../i18n";
import { duel } from "../lib/compare";
import { loadOgData } from "../lib/og/load";
import type { MeasureId } from "../lib/types";

async function pairs(lang: Locale) {
  const data = await loadOgData();
  return data.pairs
    .filter((p) => data.regions.has(p.home) && data.regions.has(p.twin))
    .map((p) => {
      const A = data.regions.get(p.home)!;
      const B = data.regions.get(p.twin)!;
      const side = (id: string) => ({ id, observations: data.observations.get(id) ?? [] });
      const measures = data.measures
        .filter((m) => m.core && duel(side(p.home), side(p.twin), m.id))
        .map((m) => ({ id: m.id as MeasureId, slug: m.slug[lang] }));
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
