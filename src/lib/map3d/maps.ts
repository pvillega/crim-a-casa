// Geometry lookup for Map3D.astro (Vite only: uses import.meta.glob, so tests read files directly).
// Real maps come from WP5's src/data/geo/<mapId>.topo.json; until one exists, the seed fixture with the
// same id stands in. The URL is the same file emitted as a static asset, which the live renderer fetches.
import type { Topology } from "topojson-specification";
import { planarize, type PlanarMap } from "./project.ts";

const realTopo = import.meta.glob<Topology>("/src/data/geo/*.topo.json", { eager: true, import: "default" });
const realUrl = import.meta.glob<string>("/src/data/geo/*.topo.json", { eager: true, query: "?url", import: "default" });
const seedTopo = import.meta.glob<Topology>("./fixtures/*.topo.json", { eager: true, import: "default" });
const seedUrl = import.meta.glob<string>("./fixtures/*.topo.json", { eager: true, query: "?url", import: "default" });

const find = <T>(files: Record<string, T>, id: string) =>
  Object.entries(files).find(([path]) => path.endsWith(`/${id}.topo.json`))?.[1];

const cache = new Map<string, { map: PlanarMap; url: string; seed: boolean }>();

export function loadMap(id: string): { map: PlanarMap; url: string; seed: boolean } {
  let hit = cache.get(id);
  if (!hit) {
    const real = find(realTopo, id);
    const topo = real ?? find(seedTopo, id);
    const url = real ? find(realUrl, id) : find(seedUrl, id);
    if (!topo || !url) throw new Error(`Map3D: no geometry for map "${id}" in src/data/geo/ or src/lib/map3d/fixtures/`);
    hit = { map: planarize(topo, id), url, seed: !real };
    cache.set(id, hit);
  }
  return hit;
}
