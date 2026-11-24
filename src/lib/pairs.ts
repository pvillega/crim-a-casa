// Which regions can be compared, and in which order a pair's address names them.
// The curated pairs abroad come from pairs.json; the six Catalan regions also pair with each other.
// A pair has one address: between Catalan regions the order is catalanRegions', and with a region abroad
// the Catalan region comes first. The first side is drawn as home (amber) and the second as twin (cyan).
import curated from "../data/pairs.json" with { type: "json" };

export interface PairIds {
  home: string;
  twin: string;
}

/** The six Catalan regions in their fixed order, as the Region dropdown lists them. */
export const catalanRegions = [
  "es-catalonia",
  "es-barcelona-province",
  "es-girona-province",
  "es-lleida-province",
  "es-tarragona-province",
  "es-barcelona",
] as const;

const rank = (id: string) => (catalanRegions as readonly string[]).indexOf(id);

/** The two regions in address order; `swapped` is true when b comes first. */
export function orient(a: string, b: string): PairIds & { swapped: boolean } {
  const ra = rank(a);
  const rb = rank(b);
  const swapped = rb >= 0 && (ra < 0 || rb < ra);
  return swapped ? { home: b, twin: a, swapped } : { home: a, twin: b, swapped };
}

/** Every pair the site compares: the curated pairs abroad in file order, then the 15 inside Catalonia. */
export function allPairs(pairs: PairIds[] = curated): PairIds[] {
  const inside = catalanRegions.flatMap((a, i) => catalanRegions.slice(i + 1).map((b) => ({ home: a, twin: b })));
  return [...pairs.map(({ home, twin }) => orient(home, twin)).map(({ home, twin }) => ({ home, twin })), ...inside];
}

/**
 * The entries of the two dropdowns on a region's Data page. `region` lists the Catalan regions, with a region
 * abroad first when it is the current one. `compare` lists what "Compare with" offers after "Nobody": the
 * regions abroad paired with this region, then the other Catalan regions (for a region abroad, the Catalan
 * regions it is paired with).
 */
export function optionsFor(regionId: string, pairs: PairIds[] = curated): { region: string[]; compare: string[] } {
  const catalan = rank(regionId) >= 0;
  const partners = allPairs(pairs).flatMap((p) => (p.home === regionId ? [p.twin] : p.twin === regionId ? [p.home] : []));
  return {
    region: catalan ? [...catalanRegions] : [regionId, ...catalanRegions],
    compare: [...partners.filter((id) => rank(id) < 0), ...partners.filter((id) => rank(id) >= 0)],
  };
}
