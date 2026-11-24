// The entries of the two dropdowns over the Data tab's map, as links to static pages (design doc, "Data tab: one
// region, or two side by side"). Every choice is an address: a Region page, or a comparison page for a pair and
// a measure. The measure on screen is kept: a comparison keeps it when the pair has it, else violent robbery,
// else the pair's first measure; a Region page takes it in the fragment, which its script reads.
import { path, type Locale } from "../../i18n";
import { millions } from "../../i18n/shell";
import { pairMeasures, type OgData } from "../../lib/og/cards";
import { allPairs, catalanRegions, optionsFor, orient } from "../../lib/pairs";
import type { Measure, MeasureId, Region } from "../../lib/types";

export interface PickOption {
  id: string;
  name: string;
  /** Residents in millions. */
  pop: string;
  /** Null when the site has no page for this choice. */
  href: string | null;
  /** On a Region page, the address for each measure, so the script can follow the measure chips. */
  hrefs?: Partial<Record<MeasureId, string>>;
  current: boolean;
}
export interface PickGroup {
  label: string | null;
  options: PickOption[];
}

/** The view a picker sits on: one region, or a pair with one measure or its Summary (measure null). */
export interface PickState {
  region: string;
  vs: string | null;
  measure: MeasureId | null;
}

const isCatalan = (id: string) => (catalanRegions as readonly string[]).includes(id);
const latestPop = (r: Region) => [...r.population].sort((a, b) => b.year - a.year)[0]?.value ?? 0;

/** Every home region and twin with a map has a Region page (src/pages/regio/_paths.ts). */
export const hasRegionPage = (r: Region | undefined) => !!r && (r.role === "home" || r.role === "twin") && !!r.map;

const measuresCache = new WeakMap<OgData, Map<string, Measure[]>>();
/** The measures a pair has comparison pages for, cached per build. */
function measuresOf(data: OgData, home: string, twin: string): Measure[] {
  let byPair = measuresCache.get(data);
  if (!byPair) measuresCache.set(data, (byPair = new Map()));
  const key = `${home}|${twin}`;
  if (!byPair.has(key)) byPair.set(key, pairMeasures(data, home, twin).map((x) => x.m));
  return byPair.get(key)!;
}

/** Barcelona city is "Barcelona ciutat" in the dropdowns, so it does not read as the province. */
export const pickName = (data: OgData, lang: Locale, id: string) =>
  id === "es-barcelona" ? cityName[lang] : data.regions.get(id)!.name[lang];
const cityName: Record<Locale, string> = { ca: "Barcelona ciutat", es: "Barcelona ciudad", en: "Barcelona city" };

export function makeOptions(data: OgData, lang: Locale, trackMeasures: MeasureId[] = []) {
  const pairs = new Set(allPairs(data.pairs).map((p) => `${p.home}|${p.twin}`));
  const region = (id: string) => data.regions.get(id)!;
  const regionHref = (id: string, m: MeasureId | null) => {
    const R = region(id);
    if (!hasRegionPage(R)) return null;
    const slug = m && data.measures.find((x) => x.id === m)?.slug[lang];
    return path("region", lang, { region: R.slug }) + (slug ? `#${slug}` : "");
  };
  /** The comparison of a and b in address order: the measure's page, or the Summary when m is null. */
  const pairHref = (a: string, b: string, m: MeasureId | null) => {
    const { home, twin } = orient(a, b);
    if (!pairs.has(`${home}|${twin}`)) return null;
    const list = measuresOf(data, home, twin);
    if (!list.length) return null;
    const A = region(home);
    const B = region(twin);
    if (m === null) return path("scorecard", lang, { a: A.slug, b: B.slug });
    const pick = list.find((x) => x.id === m) ?? list.find((x) => x.id === "rob") ?? list[0];
    return path("duel", lang, { a: A.slug, b: B.slug, measure: pick.slug });
  };
  const option = (id: string, current: boolean, hrefFor: (m: MeasureId | null) => string | null, m: MeasureId | null): PickOption => {
    const R = region(id);
    const hrefs = trackMeasures.length
      ? (Object.fromEntries(trackMeasures.map((x) => [x, hrefFor(x)]).filter(([, h]) => h)) as Partial<Record<MeasureId, string>>)
      : undefined;
    return { id, name: pickName(data, lang, id), pop: millions(lang, latestPop(R)), href: hrefFor(m), hrefs, current };
  };

  return {
    /**
     * Region: the six Catalan regions, with a region abroad first when it is the current one. With a second
     * region chosen, a choice keeps the comparison when the site has that pair, else opens the region alone.
     */
    region(s: PickState): PickGroup[] {
      const ids = optionsFor(s.region).region.filter((id) => data.regions.has(id));
      const hrefFor = (id: string) => (m: MeasureId | null) => {
        if (id === s.region) return s.vs ? pairHref(s.region, s.vs, m) : regionHref(id, m);
        return (s.vs && s.vs !== id && pairHref(id, s.vs, m)) || regionHref(id, m ?? s.measure);
      };
      return [{ label: null, options: ids.map((id) => option(id, id === s.region, hrefFor(id), s.measure)) }];
    },
    /**
     * Compare with: Nobody, then the regions of similar size abroad the site pairs with the region, then the
     * other Catalan regions (for a region abroad, the Catalan regions it is paired with).
     */
    compare(s: PickState, labels: { nobody: string; nobodyNote: string; similar: string; inCatalonia: string }): PickGroup[] {
      const ids = optionsFor(s.region).compare.filter((id) => data.regions.has(id));
      const hrefFor = (id: string) => (m: MeasureId | null) => pairHref(s.region, id, m);
      const nobodyHref = (m: MeasureId | null) => regionHref(s.region, m ?? s.measure);
      const nobody: PickOption = {
        id: "",
        name: labels.nobody,
        pop: labels.nobodyNote,
        href: nobodyHref(s.measure),
        hrefs: trackMeasures.length ? Object.fromEntries(trackMeasures.map((x) => [x, nobodyHref(x)])) : undefined,
        current: !s.vs,
      };
      const abroad = ids.filter((id) => !isCatalan(id));
      const inside = ids.filter(isCatalan);
      return [
        { label: null, options: [nobody] },
        ...(abroad.length ? [{ label: labels.similar, options: abroad.map((id) => option(id, id === s.vs, hrefFor(id), s.measure)) }] : []),
        ...(inside.length ? [{ label: labels.inCatalonia, options: inside.map((id) => option(id, id === s.vs, hrefFor(id), s.measure)) }] : []),
      ];
    },
  };
}
