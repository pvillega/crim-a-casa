// The comparison stage (design doc, "Two regions overlap, with two pillars in the overlap", as pvillega approved
// it on 24 November): the two regions lie flat on one stage, translucent with their inner borders, on the same km
// scale, partly overlapping, with two square columns in the shared area whose heights compare the two rates. Pure (no Astro
// imports), so `node --test` runs it and the share card draws the same stage.
import {
  css,
  facesViewer,
  fitView,
  project,
  scaleBar,
  shade,
  TONE,
  topHeight,
  type Frame,
  type PlanarMap,
  type Ring,
  type View,
} from "../../lib/map3d/project.ts";

/** One silhouette: outer rings and holes in km, as flat [x0, y0, x1, y1, …] arrays. */
export type Outline = Ring[];

/** Share of the smaller outline's area the two shapes share. (tune) */
export const OVERLAP = 0.2;
/** Fill and edge opacity of the maps, as on the share cards. (tune) */
export const FILL_OPACITY = 0.2;
export const EDGE_OPACITY = 0.85;
/** Column centres sit at anchor ∓ PILLAR_GAP × R east-west; each is a square of half-side PILLAR_HALF × R. (tune) */
export const PILLAR_GAP = 0.085;
export const PILLAR_HALF = 0.065;
/** Column faces, as the share cards' columns: the region's colour in front, a darker side, a lighter top. */
const FACES = {
  home: { front: "#FFC53D", side: "#B8891F", top: "#FFDD85" },
  twin: { front: "#3DE1FF", side: "#1F9DB6", top: "#9AF0FF" },
};
/** The smaller outline is never drawn under 1/FLOOR of the larger one's size (bounding-box diagonal). (tune) */
export const FLOOR = 3;
const GRID = 48;
export const YAW = -0.3;
/** The phone stage's frame: about 4:3, so it is at least 260 px high on a 328 px wide screen. */
export const NARROW: Frame = { width: 480, height: 390 };
/**
 * The narrowest CSS width each frame is shown at (the 16:10 one from a 481 px window, the phone one on a 320 px
 * screen). The build lays labels out for it: labels keep their px size, so that is where they take the most room,
 * and pinned at the edges nearest their columns they only move apart on a wider stage.
 */
export const NARROWEST = { wide: 440, narrow: 288 };

/** Label type on the page: the name at 12 px over the figure at 20 px (17 px on a stage under 420 px). */
const LABEL = { name: 12, figure: 20, small: 17, smallBelow: 420, line: 1.1, gap: 8, edge: 4 };
/**
 * A text's width in em of the site's sans serif, rounded up per character class so that it is never short: the
 * page and the tests measure label boxes with it.
 */
export function textEm(text: string): number {
  let em = 0;
  for (const ch of text) em += ch === "≈" ? 0.9 : /[ .,'·]/.test(ch) ? 0.4 : /[iljtfrI]/.test(ch) ? 0.4 : /[A-ZÀ-ÖØ-Þ0-9mwMW]/.test(ch) ? 0.74 : 0.6;
  return em;
}
export interface LabelBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const diagonal = (o: Outline) => {
  const [x0, y0, x1, y1] = bbox(o);
  return Math.hypot(x1 - x0, y1 - y0);
};
/**
 * The scale each outline is drawn at, relative to its true size in km. Both share one scale while the larger is
 * at most FLOOR times the smaller (by bounding-box diagonal); beyond that the smaller is enlarged to exactly a
 * FLOOR-th of the larger, so it can be seen. True scale throughout: return 1. Same size for both: return
 * Math.max(1, diagonal(other) / diagonal(o)).
 */
const scaleOf = (o: Outline, other: Outline) => Math.max(1, diagonal(other) / FLOOR / diagonal(o));

function bbox(o: Outline): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of o) for (let i = 0; i < r.length; i += 2) {
    x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]);
  }
  return [x0, y0, x1, y1];
}

/** Even-odd test over every ring, so holes are outside. */
export function inside(o: Outline, x: number, y: number): boolean {
  let c = false;
  for (const r of o)
    for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i++) {
      const xi = r[2 * i], yi = r[2 * i + 1], xj = r[2 * j], yj = r[2 * j + 1];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
  return c;
}

const map = (o: Outline, f: (x: number, y: number) => [number, number]): Outline =>
  o.map((r) => {
    const out: Ring = [];
    for (let i = 0; i < r.length; i += 2) out.push(...f(r[i], r[i + 1]));
    return out;
  });

/** Area-weighted centroid, from grid samples (good enough to align two shapes). */
function centroidOf(o: Outline): [number, number] {
  const [x0, y0, x1, y1] = bbox(o);
  let sx = 0, sy = 0, n = 0;
  for (let i = 0; i < GRID; i++)
    for (let j = 0; j < GRID; j++) {
      const x = x0 + ((i + 0.5) / GRID) * (x1 - x0), y = y0 + ((j + 0.5) / GRID) * (y1 - y0);
      if (inside(o, x, y)) (sx += x), (sy += y), n++;
    }
  return n ? [sx / n, sy / n] : [(x0 + x1) / 2, (y0 + y1) / 2];
}

export interface CompareLayout {
  /** Both outlines in km after placement: home on the left, twin on the right. */
  home: Outline;
  twin: Outline;
  /** The borders between each map's areas, placed like its outline, as open lines. */
  homeBorders: Ring[];
  twinBorders: Ring[];
  /** Where the pillars stand: inside both shapes. */
  anchor: [number, number];
  /** Share of the smaller outline's area inside the other one. */
  shared: number;
  /** A planar map for the engine's view and scale bar: the two outlines together, in km. */
  map: PlanarMap;
  /** The smaller outline (drawn last, on top). */
  smaller: "home" | "twin";
  /** When the smaller outline is enlarged past true scale: which one and by how much. It gets its own scale bar. */
  enlarged: { side: "home" | "twin"; factor: number } | null;
}

/**
 * Places the two outlines: centroids aligned north-south, then the twin slides in from the east, step by 2% of
 * the smaller outline's width, until the shapes share OVERLAP of the smaller one's area (measured on a 48×48
 * grid of samples over its bounding box, since bounding boxes say nothing about coasts and concave shapes).
 */
export function compareLayout(homeKm: Outline, twinKm: Outline, homeBordersKm: Ring[] = [], twinBordersKm: Ring[] = []): CompareLayout {
  const sa = scaleOf(homeKm, twinKm), sb = scaleOf(twinKm, homeKm);
  const ca = centroidOf(homeKm), cb = centroidOf(twinKm);
  const toHome = (x: number, y: number): [number, number] => [(x - ca[0]) * sa, (y - ca[1]) * sa];
  const toBase = (x: number, y: number): [number, number] => [(x - cb[0]) * sb, (y - cb[1]) * sb];
  const home = map(homeKm, toHome);
  const base = map(twinKm, toBase);
  const area = (o: Outline) => {
    const [x0, y0, x1, y1] = bbox(o);
    let n = 0;
    for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) if (inside(o, x0 + ((i + 0.5) / GRID) * (x1 - x0), y0 + ((j + 0.5) / GRID) * (y1 - y0))) n++;
    return n * ((x1 - x0) / GRID) * ((y1 - y0) / GRID);
  };
  const smaller = area(home) <= area(base) ? "home" : "twin";
  const [hx0, , hx1] = bbox(home);
  const [bx0, , bx1] = bbox(base);
  const small = smaller === "home" ? home : base;
  const [sx0, sy0, sx1, sy1] = bbox(small);
  const step = (sx1 - sx0) * 0.02;

  // Samples of the smaller outline, in its own placed frame; the twin moves by dx.
  const samples: [number, number][] = [];
  for (let i = 0; i < GRID; i++)
    for (let j = 0; j < GRID; j++) {
      const x = sx0 + ((i + 0.5) / GRID) * (sx1 - sx0), y = sy0 + ((j + 0.5) / GRID) * (sy1 - sy0);
      if (inside(small, x, y)) samples.push([x, y]);
    }
  const sharedAt = (dx: number) => {
    const other = smaller === "home" ? base : home;
    // Sample points of the smaller outline at its position, tested against the other one's position.
    const pts = samples.map(([x, y]) => (smaller === "home" ? [x, y] : [x + dx, y]) as [number, number]);
    const hit = pts.filter(([x, y]) => (smaller === "home" ? inside(other, x - dx, y) : inside(other, x, y)));
    return { share: hit.length / Math.max(1, samples.length), hit };
  };
  // Start just clear of home on the east, then slide west.
  let dx = hx1 - bx0 + step;
  let found = sharedAt(dx);
  const stop = hx0 - bx1;
  while (found.share < OVERLAP && dx > stop) {
    dx -= step;
    found = sharedAt(dx);
  }
  // The last step may overshoot: halve it between the two positions a few times.
  if (found.share >= OVERLAP) {
    let lo = dx, hi = dx + step;
    for (let i = 0; i < 6; i++) {
      const mid = (lo + hi) / 2, f = sharedAt(mid);
      if (f.share >= OVERLAP) (lo = mid), (found = f);
      else hi = mid;
    }
    dx = lo;
  }
  const twin = map(base, (x, y) => [x + dx, y]);

  // Anchor: the centroid of the shared samples, or the shared sample nearest to it when it falls outside.
  let ax = 0, ay = 0;
  for (const [x, y] of found.hit) (ax += x), (ay += y);
  ax /= Math.max(1, found.hit.length);
  ay /= Math.max(1, found.hit.length);
  if (!(inside(home, ax, ay) && inside(twin, ax, ay)) && found.hit.length) {
    const best = found.hit.reduce((a, b) => (Math.hypot(b[0] - ax, b[1] - ay) < Math.hypot(a[0] - ax, a[1] - ay) ? b : a));
    [ax, ay] = best;
  }

  const [x0, y0, x1, y1] = bbox([...home, ...twin]);
  const center: [number, number] = [(x0 + x1) / 2, (y0 + y1) / 2];
  let radius = 1e-6;
  for (const r of [...home, ...twin]) for (let i = 0; i < r.length; i += 2) radius = Math.max(radius, Math.hypot(r[i] - center[0], r[i + 1] - center[1]));
  return {
    home,
    twin,
    homeBorders: map(homeBordersKm, toHome),
    twinBorders: map(twinBordersKm, (x, y) => {
      const [bx, by] = toBase(x, y);
      return [bx + dx, by];
    }),
    anchor: [ax, ay],
    shared: found.share,
    smaller,
    enlarged: sa > 1 ? { side: "home", factor: sa } : sb > 1 ? { side: "twin", factor: sb } : null,
    map: { id: "compare", unitKm: 1, parts: [], points: [], bbox: [x0, y0, x1, y1], center, radius },
  };
}

/** What the stage shows besides the maps: each side's name, its formatted figure, its rate and whether it has few cases. */
export interface StageSide {
  name: string;
  figure: string;
  value: number;
  small: boolean;
}
export interface StageInput {
  layout: CompareLayout;
  home: StageSide;
  twin: StageSide;
  /** Grade C: both columns dashed and unfilled, at their heights. */
  outline: boolean;
}

export interface StageLabel {
  tone: "home" | "twin";
  /** Which way the label opens: the column further left on screen opens left, the other right, at every angle. */
  side: "l" | "r";
  /** The label's box in frame units, for a stage `px` CSS pixels wide, and which of its vertical edges is pinned. */
  box: LabelBox;
  pin: "left" | "right";
  name: string;
  figure: string;
  /** The column's centre line and the top of its top face, on screen, in frame px. */
  x: number;
  y: number;
}
export interface Stage {
  svg: string;
  labels: StageLabel[];
  /** One grey bar when both share a scale; otherwise home's (amber, left) and twin's (cyan, right). */
  scales: { tone: "home" | "twin" | null; km: number; px: number }[];
  view: View;
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const pathOf = (pts: number[][]) => pts.map((p, i) => `${i ? "L" : "M"}${r1(p[0])} ${r1(p[1])}`).join("") + "Z";
const lineOf = (pts: number[][]) => pts.map((p, i) => `${i ? "L" : "M"}${r1(p[0])} ${r1(p[1])}`).join("");

/**
 * Draws the stage to an SVG string in a frame (the engine's 640×400 on the page; the card's panel on share
 * images): the floor, both maps (the larger first) with their inner borders, and the two columns, with the
 * engine's projection. Labels are returned for the caller to place: home's opens to the left of its column,
 * twin's to the right, so they never cover each other.
 */
export function stageSvg(s: StageInput, frame: Frame, uid: string, yaw = YAW, px = frame.width): Stage {
  const { layout } = s;
  const v = fitView(layout.map, frame, yaw);
  const R = layout.map.radius;
  const P = (x: number, y: number, z = 0) => project(v, x, y, z);
  const ring = (r: Ring, z = 0) => Array.from({ length: r.length / 2 }, (_, i) => P(r[2 * i], r[2 * i + 1], z));
  const c = P(layout.map.center[0], layout.map.center[1]);
  let body =
    `<defs><pattern id="cc-hatch-${uid}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
    `<path d="M0 0V6" stroke="rgba(7,11,20,.6)" stroke-width="1.6"/></pattern></defs>` +
    `<ellipse cx="${r1(c[0])}" cy="${r1(c[1])}" rx="${r1(R * 1.04 * v.k)}" ry="${r1(R * 1.04 * v.k * 0.5)}" fill="rgba(17,28,54,.55)" stroke="rgba(120,150,230,.35)"/>`;

  const sides = [
    { tone: "home" as const, o: layout.home, b: layout.homeBorders, d: s.home },
    { tone: "twin" as const, o: layout.twin, b: layout.twinBorders, d: s.twin },
  ];
  // Larger first, so the smaller one's edge is on top.
  const order = layout.smaller === "home" ? [sides[1], sides[0]] : sides;
  for (const { tone, o, b } of order) {
    const d = o.map((r) => pathOf(ring(r))).join("");
    const edge = `stroke="${css(TONE[tone], EDGE_OPACITY)}" stroke-width="1"`;
    body += `<path d="${d}" fill="${css(TONE[tone], FILL_OPACITY)}" fill-rule="evenodd" ${edge}/>`;
    if (b.length) body += `<path d="${b.map((l) => lineOf(ring(l))).join("")}" fill="none" ${edge}/>`;
  }

  // Columns: one per region, on one linear scale from zero, the higher rate at the combined map's top height.
  const max = Math.max(s.home.value, s.twin.value) || 1;
  const top = topHeight(layout.map);
  const [ax, ay] = layout.anchor;
  const half = PILLAR_HALF * R;
  const labels: StageLabel[] = [];
  const columns = sides.map((side, i) => {
    const x = ax + (i === 0 ? -1 : 1) * PILLAR_GAP * R;
    const sq: Ring = [x - half, ay - half, x + half, ay - half, x + half, ay + half, x - half, ay + half];
    return { ...side, x, y: ay, h: (Math.max(0, side.d.value) / max) * top, sq };
  });
  // Far to near.
  columns.sort((a, b) => P(b.x, b.y)[2] - P(a.x, a.y)[2]);
  for (const p of columns) {
    const f = FACES[p.tone];
    const walls: { d: string; lit: number }[] = [];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const [x0, y0, x1, y1] = [p.sq[2 * i], p.sq[2 * i + 1], p.sq[2 * j], p.sq[2 * j + 1]];
      if (!facesViewer(v, x0, y0, x1, y1)) continue;
      walls.push({ d: pathOf([P(x0, y0), P(x1, y1), P(x1, y1, p.h), P(x0, y0, p.h)]), lit: shade(y1 - y0, -(x1 - x0), 0) });
    }
    // The brighter wall is the front, in the region's colour; the other is the darker side.
    walls.sort((a, b) => a.lit - b.lit);
    const topFace = pathOf(ring(p.sq, p.h));
    if (s.outline) {
      const st = `fill="#0E1626" fill-opacity="0.6" stroke="${f.front}" stroke-width="1.5" stroke-dasharray="5 4"`;
      body += walls.map((w) => `<path d="${w.d}" ${st}/>`).join("") + `<path d="${topFace}" ${st}/>`;
    } else {
      body +=
        walls.map((w, i) => `<path d="${w.d}" fill="${i === walls.length - 1 ? f.front : f.side}"/>`).join("") +
        `<path d="${topFace}" fill="${f.top}" stroke="#070B14" stroke-opacity="0.35" stroke-width="0.8"/>` +
        (p.d.small ? `<path d="${topFace}" fill="url(#cc-hatch-${uid})"/>` : "");
    }
    const tp = ring(p.sq, p.h);
    const box = { x0: 0, y0: 0, x1: 0, y1: 0 };
    labels.push({ tone: p.tone, side: "l", name: p.d.name, figure: p.d.figure, x: P(p.x, p.y, p.h)[0], y: Math.min(...tp.map((q) => q[1])), box, pin: "right" });
  }
  labels.sort((a, b) => a.x - b.x);
  labels[1].side = "r";
  placeLabels(labels, frame, px);
  const svg = `<svg viewBox="0 0 ${frame.width} ${frame.height}" width="${frame.width}" height="${frame.height}" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
  const e = layout.enlarged;
  const scales: Stage["scales"] = e
    ? (["home", "twin"] as const).map((tone) => ({ tone, ...scaleBar(v, { ...layout.map, unitKm: tone === e.side ? 1 / e.factor : 1 }) }))
    : [{ tone: null, ...scaleBar(v, layout.map) }];
  return { svg, labels, scales, view: v };
}

/**
 * Boxes for the two labels on a stage `px` CSS pixels wide: the left one ends 4 px past its column's centre line
 * and the right one starts 4 px before its own, 8 px above the column. Each slides inward only as far as the frame
 * needs; when the two would still meet, the taller column's label rises above the other instead.
 */
/** A label's CSS position on the page: its pinned side and bottom edge, in % of the stage. */
export function labelCss(l: StageLabel, frame: Frame): string {
  const p = (v: number) => (v * 100).toFixed(2);
  const x = l.pin === "left" ? `left:${p(l.box.x0 / frame.width)}%` : `right:${p((frame.width - l.box.x1) / frame.width)}%`;
  return `${x};bottom:${p((frame.height - l.box.y1) / frame.height)}%`;
}

function placeLabels(labels: StageLabel[], frame: Frame, px: number) {
  const k = frame.width / px;
  const fig = px < LABEL.smallBelow ? LABEL.small : LABEL.figure;
  const edge = LABEL.edge * k;
  for (const l of labels) {
    const w = Math.max(textEm(l.name) * LABEL.name, textEm(l.figure) * fig * 1.1) * k;
    const h = (LABEL.name + fig) * LABEL.line * k;
    const y1 = l.y - LABEL.gap * k;
    let x0 = l.side === "l" ? l.x + edge - w : l.x - edge;
    l.pin = l.side === "l" ? "right" : "left";
    if (x0 < edge) (x0 = edge), (l.pin = "left");
    if (x0 + w > frame.width - edge) (x0 = frame.width - edge - w), (l.pin = "right");
    l.box = { x0, x1: x0 + w, y0: y1 - h, y1 };
  }
  const [a, b] = labels.map((l) => l.box);
  if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) {
    const [taller, other] = labels[0].y <= labels[1].y ? labels : [labels[1], labels[0]];
    const h = taller.box.y1 - taller.box.y0;
    taller.box.y1 = other.box.y0 - 2 * k;
    taller.box.y0 = taller.box.y1 - h;
  }
}

/**
 * The labels drawn into the SVG itself, for share images (no HTML there): the name over the figure in the
 * region's colour with a dark halo; home's right edge 4 px past its column's centre line, twin's left edge 4 px
 * before its own, so they open away from each other. `k` scales the page's 12 px name and 20 px figure.
 */
export function svgLabels(labels: StageLabel[], k = 1): string {
  const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  return labels
    .map((l) => {
      const x = l.side === "l" ? l.x + 4 : l.x - 4;
      const a = `text-anchor="${l.side === "l" ? "end" : "start"}" fill="${css(TONE[l.tone])}" stroke="#070B14" stroke-width="${r1(3 * k)}" stroke-opacity="0.85" paint-order="stroke"`;
      const fy = l.y - 8 * k;
      return (
        `<text x="${r1(x)}" y="${r1(fy - 20 * k)}" font-size="${r1(12 * k)}" font-weight="500" ${a}>${esc(l.name)}</text>` +
        `<text x="${r1(x)}" y="${r1(fy)}" font-size="${r1(20 * k)}" font-weight="700" ${a}>${esc(l.figure)}</text>`
      );
    })
    .join("");
}
