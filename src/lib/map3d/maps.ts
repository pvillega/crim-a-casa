// Geometry lookup for Map3D.astro (Vite only: uses import.meta.glob, so tests read files directly).
// Maps are WP5's src/data/geo/<mapId>.topo.json. The URL is the same file emitted as a static asset,
// which the live renderer fetches. Credits come from src/data/geo/attribution.json.
import type { Topology } from "topojson-specification";
import attribution from "../../data/geo/attribution.json";
import { planarize, type PlanarMap } from "./project.ts";

const topos = import.meta.glob<Topology>("/src/data/geo/*.topo.json", { eager: true, import: "default" });
const urls = import.meta.glob<string>("/src/data/geo/*.topo.json", { eager: true, query: "?url", import: "default" });

const find = <T>(files: Record<string, T>, id: string) =>
  Object.entries(files).find(([path]) => path.endsWith(`/${id}.topo.json`))?.[1];

/** One source a map must credit: its attribution line as the licence requires it, and where it links. */
export interface Credit {
  /** Source key in attribution.json, such as "osm". */
  id: string;
  attribution: string;
  url: string;
  licence: string;
  licenceUrl: string;
}

const sources = attribution.sources as Record<string, Omit<Credit, "id">>;
const mapSources = attribution.maps as Record<string, string[]>;

const cache = new Map<string, { map: PlanarMap; url: string; credits: Credit[] }>();

export function loadMap(id: string): { map: PlanarMap; url: string; credits: Credit[] } {
  let hit = cache.get(id);
  if (!hit) {
    const topo = find(topos, id);
    const url = find(urls, id);
    if (!topo || !url) throw new Error(`Map3D: no geometry for map "${id}" in src/data/geo/`);
    const credits = (mapSources[id] ?? []).map((s) => sources[s] && { id: s, ...sources[s] });
    if (!credits.length || credits.some((c) => !c)) throw new Error(`Map3D: map "${id}" has no attribution in src/data/geo/attribution.json`);
    hit = { map: planarize(topo, id), url, credits };
    cache.set(id, hit);
  }
  return hit;
}
