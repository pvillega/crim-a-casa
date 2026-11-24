// Geometry lookup for Map3D.astro (Vite only: uses import.meta.glob, so tests read files directly).
// Maps are WP5's src/data/geo/<mapId>.topo.json. The URL is the same file emitted as a static asset,
// which the live renderer fetches. Credits come from src/data/geo/attribution.json.
import type { Topology } from "topojson-specification";
import attribution from "../../data/geo/attribution.json";
import type { Locale } from "../../i18n.ts";
import { planarize, type PlanarMap } from "./project.ts";

const topos = import.meta.glob<Topology>("/src/data/geo/*.topo.json", { eager: true, import: "default" });
const urls = import.meta.glob<string>("/src/data/geo/*.topo.json", { eager: true, query: "?url", import: "default" });

const find = <T>(files: Record<string, T>, id: string) =>
  Object.entries(files).find(([path]) => path.endsWith(`/${id}.topo.json`))?.[1];

/** One source a map must credit: its attribution line as the licence requires it, and where it links. */
export interface Credit {
  /** Source key in attribution.json, such as "osm". */
  id: string;
  publisher: string;
  title: string;
  attribution: string;
  url: string;
  licence: string;
  licenceUrl: string;
}

/** A boundary credit ready to print: the line in the page's language, and whether it must stay in view. */
export interface MapCredit extends Credit {
  line: string;
  /** The licence wants the credit beside the map; the others may sit behind the Sources link. */
  visible: boolean;
}

const sources = attribution.sources as Record<string, Omit<Credit, "id">>;
const mapSources = attribution.maps as Record<string, string[]>;

/**
 * Which credits must stay visible under the map, checked against each licence on 2026-11-24:
 * - CC BY 4.0 (ICGC, Open Data BCN), section 3(a)(2): attribution may be a link to a resource that holds it.
 * - Open Government Licence v3.0 (ONS, with the OS notice): "including or linking to any attribution statement".
 * - NYC Open Data, US Census Bureau and Natural Earth ask for no attribution.
 * - OpenStreetMap (ODbL): the OSMF attribution guideline's safe harbour wants the credit beside the map, readable
 *   without interacting with it.
 * - swisstopo free geodata: a source reference "must be attached" to every representation.
 */
const VISIBLE = new Set(["osm", "swisstopo"]);

/**
 * Catalan and Spanish versions of the boundary credits in src/data/geo/attribution.json, by source key.
 * English uses the file's own line; a source missing here falls back to it. The OpenStreetMap line is
 * the same in every language, as its licence asks.
 */
const LINES: Record<"ca" | "es", Record<string, string>> = {
  ca: {
    icgc: "Mapa derivat de les Divisions administratives de l'Institut Cartogràfic i Geològic de Catalunya (ICGC), amb llicència CC BY 4.0",
    bcn: "Ajuntament de Barcelona, Open Data BCN (CC BY 4.0), simplificat",
    ons: "Font: Office for National Statistics, amb llicència Open Government Licence v.3.0. Conté dades d'OS © Crown copyright and database right 2024",
    nyc: "NYC Department of City Planning, Borough Boundaries, NYC Open Data, simplificat",
    census: "US Census Bureau, Cartographic Boundary Files 2024",
    swisstopo: "Oficina Federal de Topografia swisstopo",
    naturalearth: "Fet amb Natural Earth",
  },
  es: {
    icgc: "Mapa derivado de las Divisions administratives del Institut Cartogràfic i Geològic de Catalunya (ICGC), con licencia CC BY 4.0",
    bcn: "Ajuntament de Barcelona, Open Data BCN (CC BY 4.0), simplificado",
    ons: "Fuente: Office for National Statistics, con licencia Open Government Licence v.3.0. Contiene datos de OS © Crown copyright and database right 2024",
    nyc: "NYC Department of City Planning, Borough Boundaries, NYC Open Data, simplificado",
    census: "US Census Bureau, Cartographic Boundary Files 2024",
    swisstopo: "Oficina Federal de Topografía swisstopo",
    naturalearth: "Hecho con Natural Earth",
  },
};

function creditsOf(id: string): Credit[] {
  const credits = (mapSources[id] ?? []).map((s) => sources[s] && { id: s, ...sources[s] });
  if (!credits.length || credits.some((c) => !c)) throw new Error(`Map3D: map "${id}" has no attribution in src/data/geo/attribution.json`);
  return credits;
}

/** The boundary credits of one map in one language, for the map itself and for SourcesLink. */
export function mapCredits(mapId: string, lang: Locale): MapCredit[] {
  return creditsOf(mapId).map((c) => ({
    ...c,
    line: lang === "en" || c.id === "osm" ? c.attribution : (LINES[lang][c.id] ?? c.attribution),
    visible: VISIBLE.has(c.id),
  }));
}

const cache = new Map<string, { map: PlanarMap; url: string; credits: Credit[] }>();

export function loadMap(id: string): { map: PlanarMap; url: string; credits: Credit[] } {
  let hit = cache.get(id);
  if (!hit) {
    const topo = find(topos, id);
    const url = find(urls, id);
    if (!topo || !url) throw new Error(`Map3D: no geometry for map "${id}" in src/data/geo/`);
    hit = { map: planarize(topo, id), url, credits: creditsOf(id) };
    cache.set(id, hit);
  }
  return hit;
}
