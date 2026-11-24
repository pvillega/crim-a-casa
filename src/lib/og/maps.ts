// The maps on share cards: each region's outline from WP5's geometry, drawn flat at one ground level, with a
// column per region whose height is its rate. This module picks the data; svg.ts draws the panel.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { merge, mesh } from "topojson-client";
import type { GeometryObject, Topology } from "topojson-specification";
import { planarize, type MapItem, type PlanarMap, type SceneInput, type TowerItem } from "../map3d/project.ts";
import { MIN_EVENTS, type Duel } from "../compare.ts";
import type { MeasureId, Observation } from "../types.ts";
import type { OgData } from "./cards.ts";
import { compareLayout, type CompareLayout } from "../../views/data/compareLayout.ts";

export interface CardMap {
  mapId: string;
  /** Column label: the region's name. */
  label: string;
  tone: "home" | "twin";
  /** Column height, on a scale shared by every map on the card and starting at zero. */
  rate: number;
  /** The figure printed on the column, formatted for the card's language ("≈" when few cases). */
  value: string;
  /** Grade C: dashed column without fill. */
  outline: boolean;
  /** Licence credit the image must carry, such as "© OpenStreetMap contributors". */
  credit?: string;
}

interface Attribution {
  sources: Record<string, { attribution: string }>;
  maps: Record<string, string[]>;
}
// Sources whose credit is printed on the image itself: ODbL (OpenStreetMap), CC BY 4.0 (ICGC, Open Data BCN),
// the Open Government Licence (ONS) and swisstopo's free geodata terms (source reference). The wording is WP5's,
// from src/data/geo/attribution.json.
const CREDITED = new Set(["osm", "icgc", "bcn", "ons", "swisstopo"]);

let attribution: Attribution | undefined;
const planar = new Map<string, PlanarMap | null>();

/** WP5's geometry for a map id, read from the project root like the fonts; null when it has none. */
export function loadPlanar(mapId: string): PlanarMap | null {
  if (!planar.has(mapId)) {
    try {
      const topo = JSON.parse(readFileSync(resolve(`src/data/geo/${mapId}.topo.json`), "utf8")) as Topology;
      planar.set(mapId, planarize(topo, mapId));
    } catch {
      planar.set(mapId, null);
    }
  }
  return planar.get(mapId)!;
}

const outlines = new Map<string, number[][] | null>();
const borders = new Map<string, number[][]>();
/**
 * A map's silhouette for the comparison stage: the union of its areas (no towns), in km on a local
 * equirectangular projection like planarize's, as flat rings. Null when the map has no geometry.
 */
export function loadOutline(mapId: string): number[][] | null {
  if (!outlines.has(mapId)) {
    try {
      const topo = JSON.parse(readFileSync(resolve(`src/data/geo/${mapId}.topo.json`), "utf8")) as Topology;
      const geoms: GeometryObject[] = [];
      const walk = (o: GeometryObject): void => {
        if (o.type === "GeometryCollection") for (const g of o.geometries) walk(g as GeometryObject);
        else if (o.type === "Polygon" || o.type === "MultiPolygon") geoms.push(o);
      };
      for (const o of Object.values(topo.objects)) walk(o as GeometryObject);
      const polys = merge(topo, geoms as Parameters<typeof merge>[1]).coordinates;
      let lon0 = Infinity, lon1 = -Infinity, lat0 = Infinity, lat1 = -Infinity;
      for (const p of polys) for (const c of p[0]) (lon0 = Math.min(lon0, c[0])), (lon1 = Math.max(lon1, c[0])), (lat0 = Math.min(lat0, c[1])), (lat1 = Math.max(lat1, c[1]));
      const lonC = (lon0 + lon1) / 2, latC = (lat0 + lat1) / 2;
      const kx = 111.32 * Math.cos((latC * Math.PI) / 180);
      const km = (line: number[][]) => line.flatMap((c) => [(c[0] - lonC) * kx, (c[1] - latC) * 110.574]);
      outlines.set(mapId, polys.flatMap((p) => p.map(km)));
      // The borders between its areas, as open lines in the same km frame.
      borders.set(
        mapId,
        Object.values(topo.objects).flatMap((o) => mesh(topo, o as Parameters<typeof mesh>[1], (a, b) => a !== b).coordinates.map(km)),
      );
    } catch {
      outlines.set(mapId, null);
    }
  }
  return outlines.get(mapId)!;
}

/** The borders between a map's areas, in loadOutline's km frame (empty for a map with one area). */
export function loadBorders(mapId: string): number[][] {
  loadOutline(mapId);
  return borders.get(mapId) ?? [];
}

const layouts = new Map<string, CompareLayout | null>();
/** The comparison stage's layout for two maps, computed once per build: the page and its share cards share it. */
export function pairLayout(mapA: string, mapB: string): CompareLayout | null {
  const key = `${mapA}|${mapB}`;
  if (!layouts.has(key)) {
    const a = loadOutline(mapA), b = loadOutline(mapB);
    layouts.set(key, a && b ? compareLayout(a, b, loadBorders(mapA), loadBorders(mapB)) : null);
  }
  return layouts.get(key)!;
}

export function mapCredit(mapId: string): string | undefined {
  attribution ??= JSON.parse(readFileSync(resolve("src/data/geo/attribution.json"), "utf8")) as Attribution;
  const credits = (attribution.maps[mapId] ?? []).filter((s) => CREDITED.has(s)).map((s) => attribution!.sources[s].attribution);
  return credits.length ? credits.join(" · ") : undefined;
}

export interface MapSide {
  regionMap: string | null | undefined;
  label: string;
  tone: "home" | "twin";
  rate: number;
  value: string;
}

/** The card's maps, or undefined when any side has no geometry (the card then has no map panel). */
export function cardMaps(sides: MapSide[], outline: boolean): CardMap[] | undefined {
  if (!sides.every((s) => s.regionMap && loadPlanar(s.regionMap))) return undefined;
  return sides.map((s) => ({
    mapId: s.regionMap!,
    label: s.label,
    tone: s.tone,
    rate: s.rate,
    value: s.value,
    outline,
    credit: mapCredit(s.regionMap!),
  }));
}

// The duel page's live 3D maps (src/views/Duel.astro) use the scene below; share cards no longer do.

/** A duel map as the duel page draws it: one scene per side on a shared scale. */
export interface DuelMap {
  mapId: string;
  label: string;
  tone: "home" | "twin";
  input: SceneInput;
  credit?: string;
}

/**
 * One value per part of a region's map. Parts use their own figure only when every part has one in the same
 * source family and year as the region's figure, so a map never mixes sources (Barcelona's districts are
 * Mossos data, its duels Balance data). Otherwise every part takes the region's figure: one level, no breakdown.
 */
function items(data: OgData, map: PlanarMap, measure: MeasureId, obs: Observation, regionRate: number, small: boolean): MapItem[] {
  const own = map.parts.map((p) =>
    (data.observations.get(p.id) ?? []).find(
      (o) => o.measure === measure && o.family === obs.family && o.period.year === obs.period.year && o.period.kind !== "pooled3",
    ),
  );
  if (map.parts.length > 1 && own.every(Boolean))
    return map.parts.map((p, i) => ({ featureId: p.id, value: own[i]!.rate, small: own[i]!.count < MIN_EVENTS }));
  return map.parts.map((p) => ({ featureId: p.id, value: regionRate, small }));
}

/**
 * Town columns on a province map: a map with one area and town points shows each town over 20,000 residents
 * that has a figure in the same source family and year as the region's, as Catalonia's map does. Maps with
 * several areas show their areas instead.
 */
export function towers(data: OgData, map: PlanarMap, measure: MeasureId, obs: Observation): TowerItem[] {
  if (map.parts.length !== 1) return [];
  return map.points.flatMap((p) => {
    const o = (data.observations.get(p.id) ?? []).find(
      (x) => x.measure === measure && x.family === obs.family && x.period.year === obs.period.year && x.period.kind !== "pooled3",
    );
    const pop = o?.population ?? [...(data.regions.get(p.id)?.population ?? [])].sort((a, b) => b.year - a.year)[0]?.value;
    return o && pop ? [{ featureId: p.id, value: o.rate, small: o.count < MIN_EVENTS, population: pop }] : [];
  });
}

/** Both sides of a duel on one height and colour scale, each with a plane at the other side's rate. */
export function duelMaps(data: OgData, d: Duel, measure: MeasureId, names: { a: string; b: string }): DuelMap[] | undefined {
  const mapA = data.regions.get(d.a.id)?.map;
  const mapB = data.regions.get(d.b.id)?.map;
  const ga = mapA ? loadPlanar(mapA) : null;
  const gb = mapB ? loadPlanar(mapB) : null;
  if (!mapA || !mapB || !ga || !gb) return undefined;
  const ia = items(data, ga, measure, d.a.observation, d.a.rate, d.a.small);
  const ib = items(data, gb, measure, d.b.observation, d.b.rate, d.b.small);
  const ta = towers(data, ga, measure, d.a.observation);
  const tb = towers(data, gb, measure, d.b.observation);
  const max = Math.max(...[...ia, ...ib, ...ta, ...tb].map((i) => i.value), d.a.rate, d.b.rate);
  const mode = d.grade === "C" ? "outline" : "solid";
  return [
    { mapId: mapA, label: names.a, tone: "home", credit: mapCredit(mapA), input: { items: ia, towers: ta, max, tone: "home", mode, plane: { value: d.b.rate, label: "", tone: "twin" } } },
    { mapId: mapB, label: names.b, tone: "twin", credit: mapCredit(mapB), input: { items: ib, towers: tb, max, tone: "twin", mode, plane: { value: d.a.rate, label: "", tone: "home" } } },
  ];
}

