// Static paths of the Region pages and of their panel fragments, shared by the three languages' routes.
import { getCollection } from "astro:content";
import type { Locale } from "../../i18n";
import { mapSplit } from "../../components/viz/logic";
import { loadMap } from "../../lib/map3d/maps";
import type { MeasureId } from "../../lib/types";

/** Every home region and twin has a Region page. */
export async function regionPaths(lang: Locale) {
  const regions = await getCollection("regions", (r) => (r.data.role === "home" || r.data.role === "twin") && !!r.data.map);
  return regions.map((r) => ({ params: { region: r.data.slug[lang] }, props: { id: r.id } }));
}

/**
 * One panel fragment per region and measure where some area of its map has a recorded split: the panels under
 * the banded map, fetched once when the reader turns the split on, then switched on selection without a request.
 */
export async function panelPaths(lang: Locale) {
  const [regions, factorFiles, measures] = await Promise.all([
    getCollection("regions", (r) => (r.data.role === "home" || r.data.role === "twin") && !!r.data.map),
    getCollection("factors"),
    getCollection("measures"),
  ]);
  const all = await getCollection("regions");
  const list = all.map((r) => ({ id: r.id, parent: r.data.parent }));
  const factors = Object.fromEntries(factorFiles.map((f) => [f.id, f.data]));
  const out: { params: { region: string; measure: string }; props: { id: string; measure: MeasureId } }[] = [];
  for (const r of regions) {
    const parts = loadMap(r.data.map!).map.parts.map((p) => p.id);
    for (const m of measures) {
      if (parts.some((p) => mapSplit(p, m.data.id, factors, list)?.split.recorded))
        out.push({ params: { region: r.data.slug[lang], measure: m.data.slug[lang] }, props: { id: r.id, measure: m.data.id } });
    }
  }
  return out;
}

/** Path segment of a panel fragment, under the measure's slug. */
export const panelsSegment: Record<Locale, string> = { ca: "panells", es: "paneles", en: "panels" };
