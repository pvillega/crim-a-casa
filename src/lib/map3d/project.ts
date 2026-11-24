// Projection maths for the 3D maps, shared by the build-time SVG renderer (svg.ts) and the live three.js
// renderer (live.ts) so both draw the same map. Pure: no DOM, no three.js, runs under `node --test`.
import { feature } from "topojson-client";
import type { Topology } from "topojson-specification";
import type { Feature, Geometry } from "geojson";

// ---------------------------------------------------------------------------------------------
// Geometry: TopoJSON in lon/lat → planar km coordinates as quantised integers
// ---------------------------------------------------------------------------------------------

/** A ring as a flat list [x0, y0, x1, y1, …] in grid units, y pointing north, not closed. */
export type Ring = number[];
/** The outer ring (counter-clockwise) followed by its holes (clockwise). */
export type Polygon = Ring[];

export interface PlanarMap {
  id: string;
  /** Kilometres per grid unit, a round number chosen so the map's radius is 1,000 to 5,000 units. */
  unitKm: number;
  /** `name` is the TopoJSON `properties.name`, a fallback when no region file names the feature. */
  parts: { id: string; name?: string; polygons: Polygon[] }[];
  /** Town points for city towers. */
  points: { id: string; name?: string; x: number; y: number }[];
  bbox: [number, number, number, number];
  center: [number, number];
  /** Largest distance from the centre to any vertex or point, in grid units. Fits the frame at every rotation. */
  radius: number;
}

const KM_PER_DEG_LAT = 110.574;
const KM_PER_DEG_LON = 111.32;

/** 1, 2 or 5 times a power of ten, the largest not above `v`. */
export function niceStep(v: number): number {
  const p = 10 ** Math.floor(Math.log10(v));
  const m = v / p;
  return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * p;
}

function signedArea(r: Ring): number {
  let a = 0;
  for (let i = 0, n = r.length / 2; i < n; i++) {
    const j = (i + 1) % n;
    a += r[2 * i] * r[2 * j + 1] - r[2 * j] * r[2 * i + 1];
  }
  return a / 2;
}

/**
 * Turns a TopoJSON topology (lon/lat, as WP5 commits under src/data/geo/) into planar km on a local
 * equirectangular projection centred on the map, which is accurate to well under 1% at region scale.
 * Polygon features become parts and point features become town points; ids come from the feature id
 * or `properties.featureId`.
 */
export function planarize(topo: Topology, id: string): PlanarMap {
  const features: Feature<Geometry, Record<string, unknown> | null>[] = [];
  for (const object of Object.values(topo.objects)) {
    const f = feature(topo, object) as unknown as Feature<Geometry> | { features: Feature<Geometry>[] };
    features.push(...("features" in f ? f.features : [f]));
  }
  const fid = (f: Feature<Geometry, Record<string, unknown> | null>) => String(f.id ?? f.properties?.featureId ?? "");

  // Lon/lat bounds give the projection centre.
  let lon0 = Infinity, lon1 = -Infinity, lat0 = Infinity, lat1 = -Infinity;
  const visit = (c: number[]) => {
    lon0 = Math.min(lon0, c[0]); lon1 = Math.max(lon1, c[0]);
    lat0 = Math.min(lat0, c[1]); lat1 = Math.max(lat1, c[1]);
  };
  const polys: { id: string; name?: string; rings: number[][][][] }[] = [];
  const pts: { id: string; name?: string; c: number[] }[] = [];
  const nm = (f: Feature<Geometry, Record<string, unknown> | null>) =>
    typeof f.properties?.name === "string" ? f.properties.name : undefined;
  for (const f of features) {
    const g = f.geometry;
    if (!g) continue;
    if (g.type === "Polygon" || g.type === "MultiPolygon") {
      const list = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
      list.forEach((p) => p.forEach((r) => r.forEach(visit)));
      polys.push({ id: fid(f), name: nm(f), rings: list });
    } else if (g.type === "Point" || g.type === "MultiPoint") {
      const c = g.type === "Point" ? g.coordinates : g.coordinates[0];
      visit(c);
      pts.push({ id: fid(f), name: nm(f), c });
    }
  }
  const lonC = (lon0 + lon1) / 2, latC = (lat0 + lat1) / 2;
  const kx = KM_PER_DEG_LON * Math.cos((latC * Math.PI) / 180);
  const km = (c: number[]) => [(c[0] - lonC) * kx, (c[1] - latC) * KM_PER_DEG_LAT];

  let maxKm = 0;
  for (const p of polys) for (const poly of p.rings) for (const c of poly[0]) maxKm = Math.max(maxKm, Math.hypot(...km(c)));
  for (const p of pts) maxKm = Math.max(maxKm, Math.hypot(...km(p.c)));
  const unitKm = niceStep(Math.max(maxKm, 1e-3) / 1000);
  const q = (c: number[]) => km(c).map((v) => Math.round(v / unitKm));

  const ring = (coords: number[][], outer: boolean): Ring | null => {
    const r: Ring = [];
    for (const c of coords) {
      const [x, y] = q(c);
      if (r.length && r[r.length - 2] === x && r[r.length - 1] === y) continue;
      r.push(x, y);
    }
    if (r.length > 2 && r[0] === r[r.length - 2] && r[1] === r[r.length - 1]) r.length -= 2;
    if (r.length < 6) return null;
    // Outer rings counter-clockwise, holes clockwise, whatever the source winding.
    if (signedArea(r) > 0 !== outer) {
      const rev: Ring = [];
      for (let i = r.length - 2; i >= 0; i -= 2) rev.push(r[i], r[i + 1]);
      return rev;
    }
    return r;
  };

  const parts: PlanarMap["parts"] = [];
  for (const p of polys) {
    const polygons: Polygon[] = [];
    for (const poly of p.rings) {
      const outer = ring(poly[0], true);
      if (!outer) continue;
      polygons.push([outer, ...poly.slice(1).map((h) => ring(h, false)).filter((h): h is Ring => !!h)]);
    }
    const existing = parts.find((e) => e.id === p.id);
    if (existing) existing.polygons.push(...polygons);
    else if (polygons.length) parts.push({ id: p.id, name: p.name, polygons });
  }
  const points = pts.map((p) => {
    const [x, y] = q(p.c);
    return { id: p.id, name: p.name, x, y };
  });

  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const grow = (x: number, y: number) => {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  };
  for (const p of parts) for (const poly of p.polygons) for (let i = 0; i < poly[0].length; i += 2) grow(poly[0][i], poly[0][i + 1]);
  for (const p of points) grow(p.x, p.y);
  const center: [number, number] = [(x0 + x1) / 2, (y0 + y1) / 2];
  let radius = 1;
  for (const p of parts) for (const poly of p.polygons) for (let i = 0; i < poly[0].length; i += 2)
    radius = Math.max(radius, Math.hypot(poly[0][i] - center[0], poly[0][i + 1] - center[1]));
  for (const p of points) radius = Math.max(radius, Math.hypot(p.x - center[0], p.y - center[1]));
  return { id, unitKm, parts, points, bbox: [x0, y0, x1, y1], center, radius };
}

// ---------------------------------------------------------------------------------------------
// Camera: orthographic, fixed 30° tilt, rotation about the vertical axis only
// ---------------------------------------------------------------------------------------------

/** The camera looks down at the ground from 30° above the horizon. */
export const TILT = Math.PI / 6;
const SIN = Math.sin(TILT);
const COS = Math.cos(TILT);
/** Height of the tallest value, as a share of the map radius. Shared by every map, so a duel's two maps share one height scale. */
export const HEIGHT_SHARE = 0.6;
/** Room kept above the map for labels, in px. */
const LABEL_ROOM = 26;

export interface Frame {
  width: number;
  height: number;
}
/** Size of the build-time SVG; the stage keeps this aspect ratio so the live scene fits the same way. */
export const FRAME: Frame = { width: 640, height: 400 };

export interface View {
  yaw: number;
  /** px per grid unit. */
  k: number;
  /** Screen position of the map centre at ground level. */
  cx: number;
  cy: number;
  /** Map centre in grid units. */
  ox: number;
  oy: number;
  frame: Frame;
}

/** World height of the tallest value. */
export const topHeight = (map: PlanarMap) => map.radius * HEIGHT_SHARE;

/** Linear from zero, never truncated: `max` reaches `topHeight`. */
export function heightOf(map: PlanarMap, value: number, max: number): number {
  return (Math.max(0, value) / (max > 0 ? max : 1)) * topHeight(map);
}

/**
 * Fits the map to the frame for every rotation: the ground disc of the map's radius and the tallest
 * possible prism both fit. Maps of different size in frames of the same size get the same screen height
 * for the same value, because k × radius is the same.
 */
export function fitView(map: PlanarMap, frame: Frame, yaw: number): View {
  const R = map.radius;
  const pad = Math.max(6, Math.min(frame.width, frame.height) * 0.025);
  const depth = 2 * R * SIN + topHeight(map) * COS;
  const k = Math.max(1e-6, Math.min((frame.width - 2 * pad) / (2 * R), (frame.height - 2 * pad - LABEL_ROOM) / depth));
  const slack = frame.height - 2 * pad - LABEL_ROOM - depth * k;
  return { yaw, k, cx: frame.width / 2, cy: frame.height - pad - R * SIN * k - slack / 2, ox: map.center[0], oy: map.center[1], frame };
}

/** World point (grid units, z up) → [screen x, screen y, depth]; larger depth is farther from the viewer. */
export function project(v: View, x: number, y: number, z: number): [number, number, number] {
  const dx = x - v.ox, dy = y - v.oy;
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  const xr = dx * c - dy * s, yr = dx * s + dy * c;
  return [v.cx + v.k * xr, v.cy - v.k * (yr * SIN + z * COS), yr * COS - z * SIN];
}

/** Camera placement for an orthographic camera that reproduces `project` (used by live.ts and its test). */
export function cameraSetup(v: View, map: PlanarMap) {
  const d = 4 * map.radius + topHeight(map);
  return {
    position: [0, -d * COS, d * SIN] as const,
    up: [0, 0, 1] as const,
    left: -v.cx / v.k,
    right: (v.frame.width - v.cx) / v.k,
    top: v.cy / v.k,
    bottom: (v.cy - v.frame.height) / v.k,
    near: 0.01 * d,
    far: 2 * d,
  };
}

/** Wall visibility: an edge a→b of a correctly wound ring faces the viewer when it runs left to right after rotation. */
export function facesViewer(v: View, ax: number, ay: number, bx: number, by: number): boolean {
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  return (bx - ax) * c - (by - ay) * s > 0;
}

// ---------------------------------------------------------------------------------------------
// Colour and light
// ---------------------------------------------------------------------------------------------

export type RGB = [number, number, number];
const hexRgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
/** The tokens from src/styles/tokens.css that the renderers need as numbers. */
export const RAMP = ["#3B2A8C", "#8B3FD9", "#E0409A", "#FF8A4C", "#FFE45C"].map(hexRgb);
export const TONE: Record<"home" | "twin", RGB> = { home: hexRgb("#FFC53D"), twin: hexRgb("#3DE1FF") };
export const NO_DATA: RGB = hexRgb("#0E1626");
export const OUTLINE: RGB = [152, 166, 199];

/** Rate from 0 to 1 on the five-step ramp, interpolated in sRGB. */
export function rampColor(t: number): RGB {
  const p = Math.max(0, Math.min(1, t)) * (RAMP.length - 1);
  const i = Math.min(RAMP.length - 2, Math.floor(p)), f = p - i;
  return RAMP[i].map((c, j) => Math.round(c + (RAMP[i + 1][j] - c) * f)) as RGB;
}

/** "#rrggbb", or "#rrggbbaa" with alpha: the shortest colour strings, as the SVG repeats them for every face. */
export const css = (c: RGB, a = 1) =>
  "#" + [...c, ...(a < 1 ? [Math.round(a * 255)] : [])].map((v) => v.toString(16).padStart(2, "0")).join("");

/**
 * Brightness of a face from its normal in map space (light fixed to the map, from the south-west).
 * Tops are 1; walls 0.5 to 0.875 in steps of 1/8, so the SVG can merge neighbouring walls.
 */
/** Walls of the thin bases under towers take one shade, so their outline costs one SVG strip. */
export const BASE_WALL = 0.625;

export function shade(nx: number, ny: number, nz: number): number {
  if (nz > 0.5) return 1;
  const len = Math.hypot(nx, ny) || 1;
  const lit = Math.max(0, (nx * -0.6 + ny * -0.8) / len);
  return Math.round((0.5 + 0.375 * lit) * 8) / 8;
}

// ---------------------------------------------------------------------------------------------
// Scene model: the prisms both renderers draw
// ---------------------------------------------------------------------------------------------

export type Tone = "home" | "twin";
export interface MapItem {
  featureId: string;
  value: number;
  /** Fewer than 20 events: hatched, "≈" on the label, never a "highest" label. */
  small?: boolean;
  /** Who was arrested, bottom first, shares adding up to 1 (columns: "centres" only). */
  bands?: Band[];
  /** Residents, for the column footprint with columns: "centres". */
  population?: number;
}
export interface Band {
  /** A split group (nationals, foreign, africa, foreign-residents…), a country code, or "unknown". */
  group: string;
  share: number;
}
export interface TowerItem extends MapItem {
  /** Residents; the column's footprint area is proportional to it. */
  population: number;
}
export interface PlaneSpec {
  value: number;
  label: string;
  tone: Tone;
}
export interface SceneInput {
  items: MapItem[];
  towers?: TowerItem[];
  /** Shared top of the height and colour scales; defaults to the largest value. */
  max?: number;
  tone?: Tone;
  /** "outline" for grade C: dashed outlines without fill. */
  mode?: "solid" | "outline";
  plane?: PlaneSpec | null;
  /** Drawn with a white edge and always labelled. */
  selected?: string | null;
  /**
   * "areas" (default) extrudes each area. "centres" draws the areas flat and puts one column per item at
   * its area's centre, footprint by `population`, banded by `bands`; an item without bands is a dashed outline.
   */
  columns?: "areas" | "centres";
}

export interface PrismBand {
  from: number;
  to: number;
  color: RGB;
  /** A group with no resident population. */
  hatched: boolean;
}

// Split colours from src/styles/tokens.css (--group-*), in the fixed order per basis that the Who page uses.
const GROUP_RGB = {
  nationals: hexRgb("#C9D4F0"),
  foreign: hexRgb("#9B8CFF"),
  g1: hexRgb("#56B4E9"),
  g2: hexRgb("#2FBF8F"),
  g3: hexRgb("#F0E442"),
  g4: hexRgb("#D78BC0"),
  other: hexRgb("#7C8AAE"),
};
const GROUP_SLOT: Record<string, keyof typeof GROUP_RGB> = {
  nationals: "nationals",
  "native-background": "nationals",
  foreign: "foreign",
  africa: "g1",
  americas: "g2",
  europe: "g3",
  asia: "g4",
  "foreign-residents": "g1",
  asylum: "g2",
  protected: "g2",
  "illegal-stay": "g3",
  "other-legal-stay": "g4",
  "first-generation": "g1",
  "second-generation": "g2",
};
/** Arrests with no nationality recorded. */
export const UNKNOWN_RGB: RGB = [110, 116, 128];
/** Groups with no resident population: hatched, not coloured. */
export const NO_RESIDENTS = new Set(["non-residents"]);

export function groupColor(group: string): RGB {
  if (group === "unknown") return UNKNOWN_RGB;
  return GROUP_RGB[GROUP_SLOT[group] ?? "other"];
}

/** Band shares → stacked fractions, normalised so rounding in the data never leaves a gap or overflow. */
export function bandsOf(bands: Band[]): PrismBand[] {
  const total = bands.reduce((a, b) => a + Math.max(0, b.share), 0) || 1;
  let at = 0;
  return bands.map((b) => {
    const from = at;
    at += Math.max(0, b.share) / total;
    return { from, to: at, color: groupColor(b.group), hatched: NO_RESIDENTS.has(b.group) };
  });
}

export interface Prism {
  id: string;
  kind: "part" | "tower" | "base" | "empty";
  polygons: Polygon[];
  h: number;
  /** Ramp colour of the top face; null in outline mode and for areas without data. */
  color: RGB | null;
  small: boolean;
  value: number | null;
  /** Bases (under towers) draw first. */
  layer: 0 | 1;
  /** Stacked segments as fractions of `h`, bottom first; absent for a single-colour prism. */
  bands?: PrismBand[];
  /** Drawn as a dashed outline without fill (a column without a split). */
  dashed?: boolean;
  /** Label anchor on the ground, in grid units. */
  anchor: [number, number];
}

export interface Scene {
  prisms: Prism[];
  max: number;
  tone: Tone;
  outline: boolean;
  selected: string | null;
  plane: { z: number; label: string; tone: Tone; ring: Ring } | null;
}

function centroid(r: Ring): [number, number] {
  let a = 0, x = 0, y = 0;
  for (let i = 0, n = r.length / 2; i < n; i++) {
    const j = (i + 1) % n;
    const f = r[2 * i] * r[2 * j + 1] - r[2 * j] * r[2 * i + 1];
    a += f; x += (r[2 * i] + r[2 * j]) * f; y += (r[2 * i + 1] + r[2 * j + 1]) * f;
  }
  return a ? [x / (3 * a), y / (3 * a)] : [r[0], r[1]];
}

/** Regular hexagon, counter-clockwise. */
export function hexRing(x: number, y: number, r: number): Ring {
  const out: Ring = [];
  for (let i = 0; i < 6; i++) out.push(x + r * Math.cos((i * Math.PI) / 3), y + r * Math.sin((i * Math.PI) / 3));
  return out;
}

/** Tower radius: area grows with residents (Barcelona's 1.7 M gives about 5% of the map radius). */
export const towerRadius = (map: PlanarMap, population: number) => map.radius * (0.007 + 0.000035 * Math.sqrt(population));

/**
 * Simplifies every ring of a map so that a border two areas share stays one line: vertices where the set of
 * rings meeting changes are fixed, and each run between fixed vertices is simplified once, with the same
 * result whichever ring walks it. Shared walls then match exactly, so svg.ts can drop the walls a front
 * neighbour hides, and the live scene has no slivers between areas. Integer coordinates keep it exact.
 */
export function simplifyParts(map: PlanarMap, tol: number): Polygon[][] {
  const key = (x: number, y: number) => `${x},${y}`;
  const rings: Ring[] = map.parts.flatMap((p) => p.polygons.flat());
  const owners = new Map<string, number[]>();
  rings.forEach((r, ri) => {
    for (let i = 0; i < r.length; i += 2) {
      const k = key(r[i], r[i + 1]);
      const o = owners.get(k);
      if (!o) owners.set(k, [ri]);
      else if (o[o.length - 1] !== ri) o.push(ri);
    }
  });
  const sig = (r: Ring, i: number) => owners.get(key(r[2 * i], r[2 * i + 1]))!.join(" ");
  // Lexicographic order on (x, y): breaks ties the same way in both directions.
  const before = (r: Ring, i: number, j: number) => r[2 * i] < r[2 * j] || (r[2 * i] === r[2 * j] && r[2 * i + 1] < r[2 * j + 1]);
  const out = rings.map((r) => {
    const n = r.length / 2;
    if (n <= 8) return r;
    const fixed: number[] = [];
    for (let i = 0; i < n; i++) {
      const s = sig(r, i);
      if (s.includes(" ") && (s.split(" ").length > 2 || s !== sig(r, (i + n - 1) % n) || s !== sig(r, (i + 1) % n))) fixed.push(i);
    }
    if (fixed.length < 2) {
      // An island, or a ring shared whole (an enclave): split at its lowest vertex and the vertex farthest from it.
      let lo = 0;
      for (let i = 1; i < n; i++) if (before(r, i, lo)) lo = i;
      let far = lo === 0 ? 1 : 0, best = -1;
      for (let i = 0; i < n; i++) {
        const d = (r[2 * i] - r[2 * lo]) ** 2 + (r[2 * i + 1] - r[2 * lo + 1]) ** 2;
        if (d > best || (d === best && before(r, i, far))) { best = d; far = i; }
      }
      for (const f of [lo, far]) if (!fixed.includes(f)) fixed.push(f);
      fixed.sort((a, b) => a - b);
    }
    const keep = new Uint8Array(n);
    for (const f of fixed) keep[f] = 1;
    const t2 = tol * tol;
    for (let f = 0; f < fixed.length; f++) {
      const a0 = fixed[f], b0 = fixed[(f + 1) % fixed.length] + (f + 1 === fixed.length ? n : 0);
      const stack = [[a0, b0]];
      while (stack.length) {
        const [a, b] = stack.pop()!;
        const ia = a % n, ib = b % n;
        const ax = r[2 * ia], ay = r[2 * ia + 1], dx = r[2 * ib] - ax, dy = r[2 * ib + 1] - ay, len2 = dx * dx + dy * dy || 1;
        let idx = -1, max = 0;
        for (let i = a + 1; i < b; i++) {
          const m = i % n, c = (r[2 * m] - ax) * dy - (r[2 * m + 1] - ay) * dx;
          const d = c * c;
          if (d > max || (d === max && idx >= 0 && before(r, m, idx % n))) { max = d; idx = i; }
        }
        if (idx > 0 && max > t2 * len2) { keep[idx % n] = 1; stack.push([a, idx], [idx, b]); }
      }
    }
    const s: Ring = [];
    for (let i = 0; i < n; i++) if (keep[i]) s.push(r[2 * i], r[2 * i + 1]);
    return s.length >= 6 ? s : r;
  });
  let at = 0;
  return map.parts.map((p) => p.polygons.map((poly) => poly.map(() => out[at++])));
}

const simplified = new WeakMap<PlanarMap, Polygon[][]>();

export function buildScene(map: PlanarMap, input: SceneInput): Scene {
  let shapes = simplified.get(map);
  if (!shapes) simplified.set(map, (shapes = simplifyParts(map, map.radius / 160)));
  const centres = input.columns === "centres";
  // Town columns are hidden while the area columns carry the split.
  const towers = centres ? [] : (input.towers ?? []);
  const values = [...input.items, ...towers].map((i) => i.value);
  const max = input.max ?? Math.max(0, ...values);
  const outline = input.mode === "outline";
  const byId = new Map(input.items.map((i) => [i.featureId, i]));
  const base = topHeight(map) * 0.015;
  const prisms: Prism[] = [];

  map.parts.forEach((part, pi) => {
    const item = byId.get(part.id);
    const largest = part.polygons.reduce((a, b) => (Math.abs(signedArea(b[0])) > Math.abs(signedArea(a[0])) ? b : a));
    const kind = !item ? "empty" : towers.length || centres ? "base" : "part";
    prisms.push({
      id: part.id,
      kind,
      polygons: shapes[pi],
      h: kind === "part" ? heightOf(map, item!.value, max) : kind === "base" ? base : 0,
      color: item && !outline && !centres ? rampColor(item.value / (max || 1)) : null,
      small: !!item?.small && !centres,
      value: item ? item.value : null,
      layer: 0,
      anchor: centroid(largest[0]),
    });
    if (centres && item) {
      const [x, y] = centroid(largest[0]);
      const banded = !!item.bands?.length && !outline;
      prisms.push({
        id: part.id,
        kind: "tower",
        polygons: [[hexRing(x, y, towerRadius(map, item.population ?? 0))]],
        h: heightOf(map, item.value, max),
        color: banded ? groupColor(item.bands![item.bands!.length - 1].group) : null,
        small: !!item.small,
        value: item.value,
        layer: 1,
        anchor: [x, y],
        bands: banded ? bandsOf(item.bands!) : undefined,
        dashed: !banded,
      });
    }
  });
  const points = new Map(map.points.map((p) => [p.id, p]));
  for (const t of towers) {
    const p = points.get(t.featureId);
    if (!p) continue;
    prisms.push({
      id: t.featureId,
      kind: "tower",
      polygons: [[hexRing(p.x, p.y, towerRadius(map, t.population))]],
      h: heightOf(map, t.value, max),
      color: outline ? null : rampColor(t.value / (max || 1)),
      small: !!t.small,
      value: t.value,
      layer: 1,
      anchor: [p.x, p.y],
    });
  }

  let plane: Scene["plane"] = null;
  if (input.plane && !outline) {
    const [x0, y0, x1, y1] = map.bbox, e = map.radius * 0.06;
    plane = { z: heightOf(map, input.plane.value, max), label: input.plane.label, tone: input.plane.tone, ring: [x0 - e, y0 - e, x1 + e, y0 - e, x1 + e, y1 + e, x0 - e, y1 + e] };
  }
  return { prisms, max, tone: input.tone ?? "home", outline, selected: input.selected ?? null, plane };
}

/** Holographic floor: a disc of 1.04 × radius with a grid clipped to it, as world segments [x0, y0, x1, y1]. */
export function floor(map: PlanarMap): { radius: number; grid: number[][] } {
  const r = map.radius * 1.04, g = map.radius / 4, [cx, cy] = map.center, grid: number[][] = [];
  for (let i = -4; i <= 4; i++) {
    const o = i * g, h = Math.sqrt(Math.max(0, r * r - o * o));
    grid.push([cx + o, cy - h, cx + o, cy + h], [cx - h, cy + o, cx + h, cy + o]);
  }
  return { radius: r, grid };
}

// ---------------------------------------------------------------------------------------------
// Labels and scale bar
// ---------------------------------------------------------------------------------------------

/** Which areas carry a label: the selection, then the highest values that are not small. Grade C ranks nothing. */
export function chooseLabels(scene: Scene, count: number, selected: string | null): string[] {
  const ranked = scene.outline
    ? []
    : scene.prisms
        .filter((p) => (p.kind === "part" || p.kind === "tower") && !p.small && p.id !== selected)
        .sort((a, b) => b.value! - a.value!)
        .slice(0, count)
        .map((p) => p.id);
  return selected && scene.prisms.some((p) => p.id === selected) ? [selected, ...ranked] : ranked;
}

export interface LabelPlacement {
  id: string;
  x: number;
  /** Centre of the label box. */
  y: number;
  /** Length of the leader line from the anchor to the box, px. */
  stem: number;
  shown: boolean;
}
export const LABEL_HEIGHT = 20;

/**
 * Places labels above their anchors, nudging each up to three steps to avoid earlier ones; a label that
 * still clashes is hidden unless it is first (the selection). `width` estimates each label's width in px.
 */
export function placeLabels(
  anchors: { id: string; x: number; y: number; width: number }[],
  frame: Frame,
  wanted: string[],
  /** Frame units per screen px: above 1 when the map is drawn smaller than its frame, as on phones, where the 12 px labels cover more of it. */
  k = 1,
): LabelPlacement[] {
  const used: number[][] = [];
  const out = new Map<string, LabelPlacement>();
  wanted.forEach((id, rank) => {
    const a = anchors.find((x) => x.id === id);
    if (!a) return;
    const w = a.width * k, hh = (LABEL_HEIGHT / 2) * k;
    const x = Math.min(Math.max(a.x, w / 2 + 2), frame.width - w / 2 - 2);
    let y = Math.max(a.y - 18 * k, hh + 1), box: number[] = [], clash = true;
    for (let n = 0; n < 4; n++, y -= (LABEL_HEIGHT + 2) * k) {
      if (y < hh + 1) break;
      box = [x - w / 2, y - hh, x + w / 2, y + hh];
      clash = used.some((u) => !(box[2] < u[0] - 2 || box[0] > u[2] + 2 || box[3] < u[1] - 2 || box[1] > u[3] + 2));
      if (!clash) break;
    }
    if (clash && rank > 0) return;
    used.push(box);
    const cy = (box[1] + box[3]) / 2;
    out.set(id, { id, x, y: cy, stem: Math.max(0, a.y - (cy + hh)), shown: true });
  });
  // Unplaced anchors keep a default spot, so a client can reveal them on selection.
  return anchors.map((a) => out.get(a.id) ?? { id: a.id, x: a.x, y: a.y - 18, stem: 8, shown: false });
}

/** Rough label width: 6.4 px per character at 12 px plus padding. */
export const labelWidth = (text: string) => text.length * 6.4 + 14;

/**
 * Label positions for one view: both renderers call this, so labels sit in the same place on the static
 * SVG and on the live scene. `texts` holds each labelled area's text; unlabelled areas get no label.
 */
export function layoutLabels(scene: Scene, view: View, texts: Record<string, string>, count: number, selected: string | null, k = 1) {
  const anchors = scene.prisms
    .filter((p) => texts[p.id] && (p.kind === "part" || p.kind === "tower"))
    .map((p) => {
      const [x, y] = project(view, p.anchor[0], p.anchor[1], p.h);
      return { id: p.id, x, y, width: labelWidth(texts[p.id]) };
    });
  return placeLabels(anchors, view.frame, chooseLabels(scene, count, selected), k);
}

/** Where the plane's label goes: above the plane corner highest on screen, kept inside the frame. */
export function planeLabelAt(scene: Scene, view: View): { x: number; y: number } | null {
  if (!scene.plane) return null;
  const r = scene.plane.ring;
  let best: [number, number, number] | null = null;
  for (let i = 0; i < r.length; i += 2) {
    const p = project(view, r[i], r[i + 1], scene.plane.z);
    if (!best || p[1] < best[1]) best = p;
  }
  const w = labelWidth(scene.plane.label);
  return {
    x: Math.min(Math.max(best![0], w / 2 + 2), view.frame.width - w / 2 - 2),
    y: Math.max(best![1] - 8, LABEL_HEIGHT / 2 + 1),
  };
}

/** A km scale bar of a round length close to `targetPx`. The ground's horizontal screen scale is the same at every rotation. */
export function scaleBar(v: View, map: PlanarMap, targetPx = 80): { km: number; px: number } {
  const kmPerPx = map.unitKm / v.k;
  const km = niceStep(targetPx * kmPerPx);
  return { km, px: km / kmPerPx };
}
