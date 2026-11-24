// Static renderer: draws a scene to an SVG string at build time with the painter's algorithm.
// This is what loads first, what readers without JavaScript or WebGL see, and what share images embed.
// Uses only project.ts, so it matches the live three.js scene (live.ts) at the same yaw.
import {
  css,
  facesViewer,
  floor,
  NO_DATA,
  OUTLINE,
  project,
  shade,
  TONE,
  type PlanarMap,
  type Prism,
  type Ring,
  type RGB,
  type Scene,
  type View,
  BASE_WALL,
} from "./project.ts";

const r1 = (v: number) => Math.round(v * 10) / 10;
const pt = (p: number[]) => `${r1(p[0])} ${r1(p[1])}`;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const dim = (c: RGB, m: number): RGB => c.map((v) => Math.round(v * m)) as RGB;

/** Depth of a prism for sorting: its label anchor on the ground; larger is farther. */
export const prismDepth = (v: View, p: Prism) => project(v, p.anchor[0], p.anchor[1], 0)[2];

/** Far to near, bases before towers. */
export function drawOrder(scene: Scene, v: View): Prism[] {
  return [...scene.prisms].sort((a, b) => a.layer - b.layer || prismDepth(v, b) - prismDepth(v, a));
}

export function edgeColor(scene: Scene, p: Prism): string {
  if (p.id === scene.selected) return "#ffffff";
  if (isOutlined(scene, p)) return css(OUTLINE, 0.8);
  if (p.kind === "empty") return css(OUTLINE, 0.35);
  return css(TONE[scene.tone], p.kind === "base" ? 0.55 : 0.85);
}

/** A closed path through screen points, rounded to whole pixels, with relative moves to keep it short. */
export function pathOf(points: number[][]): string {
  let d = "", px = 0, py = 0;
  for (const p of points) {
    const x = Math.round(p[0]), y = Math.round(p[1]);
    if (d && x === px && y === py) continue;
    d += d ? `l${x - px} ${y - py}` : `M${x} ${y}`;
    px = x; py = y;
  }
  return d + "z";
}

/** Whether a prism is drawn as a dashed outline without fill: grade C, or a column without a split. */
export const isOutlined = (scene: Scene, p: Prism) => scene.outline || !!p.dashed;

/**
 * Height of the area on the other side of each shared border, keyed by the border's edge as the near area
 * walks it ("ax,ay,bx,by"). Borders match exactly (simplifyParts), so a wall whose front neighbour is at
 * least as tall is hidden behind it and is not drawn.
 */
export type Fronts = Map<string, number>;

export function frontsOf(scene: Scene): Fronts {
  const fronts: Fronts = new Map();
  for (const p of scene.prisms) {
    if (p.kind === "tower") continue;
    for (const poly of p.polygons) for (const r of poly) for (let i = 0, n = r.length / 2; i < n; i++) {
      const j = (i + 1) % n;
      fronts.set(`${r[2 * i]},${r[2 * i + 1]},${r[2 * j]},${r[2 * j + 1]}`, p.h);
    }
  }
  return fronts;
}

/**
 * One coloured segment of a prism between heights z0 and z1: its walls, then its top unless `top` is false
 * (the part below the plane, whose top is drawn above it).
 */
function segmentSvg(scene: Scene, v: View, p: Prism, z0: number, z1: number, uid: string, color: RGB | null, hatched: boolean, last: boolean, fronts: Fronts, top_ = true): string {
  const base = color ?? NO_DATA;
  const outlined = isOutlined(scene, p);
  const strips: { d: number; s: number; path: string; box: number[] }[] = [];
  let top = "";
  for (const poly of p.polygons) {
    for (const r of poly as Ring[]) {
      const n = r.length / 2;
      const at = (i: number, z: number) => project(v, r[2 * (i % n)], r[2 * (i % n) + 1], z);
      top += pathOf(Array.from({ length: n }, (_, i) => at(i, z1)));
      if (z1 - z0 < 0.01) continue;
      // Each visible edge gets a shade; runs of neighbouring edges with the same shade become one strip.
      const shades = Array.from({ length: n }, (_, i) => {
        const j = (i + 1) % n, ax = r[2 * i], ay = r[2 * i + 1], bx = r[2 * j], by = r[2 * j + 1];
        if (!facesViewer(v, ax, ay, bx, by) || (fronts.get(`${bx},${by},${ax},${ay}`) ?? -1) >= z1 - 1e-6) return -1;
        return p.kind === "base" ? BASE_WALL : shade(by - ay, ax - bx, 0);
      });
      let first = shades.findIndex((sh, i) => sh >= 0 && shades[(i + n - 1) % n] !== sh);
      if (first < 0 && shades[0] >= 0) first = 0; // every edge visible with one shade
      if (first < 0) continue;
      for (let k = 0; k < n; ) {
        const i = (first + k) % n, sh = shades[i];
        if (sh < 0) { k++; continue; }
        let len = 1;
        while (k + len < n && shades[(i + len) % n] === sh) len++;
        const upper = Array.from({ length: len + 1 }, (_, m) => at(i + m, z1));
        const lower = Array.from({ length: len + 1 }, (_, m) => at(i + len - m, z0));
        const depth = lower.reduce((a, q) => a + q[2], 0) / lower.length;
        const all = [...upper, ...lower], xs = all.map((q) => q[0]), ys = all.map((q) => q[1]);
        strips.push({ d: depth, s: sh, path: pathOf(all), box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
        k += len;
      }
    }
  }
  // Far strips first. A strip joins the last element of its shade when nothing drawn after that element
  // overlaps it on screen, so moving it earlier changes no pixel; most walls of one shade become one element.
  strips.sort((a, b) => b.d - a.d);
  const groups: { s: number; d: string; boxes: number[][] }[] = [];
  const meets = (a: number[], b: number[]) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  for (const st of strips) {
    let g = groups.length - 1;
    while (g >= 0 && groups[g].s !== st.s && !groups[g].boxes.some((bx) => meets(bx, st.box))) g--;
    if (g >= 0 && groups[g].s === st.s) {
      groups[g].d += st.path;
      groups[g].boxes.push(st.box);
    } else groups.push({ s: st.s, d: st.path, boxes: [st.box] });
  }
  let out = "";
  for (const { s, d } of groups) {
    const c = css(dim(base, s));
    out += outlined ? `<path d="${d}" fill="${css(OUTLINE, 0.05)}"/>` : `<path d="${d}" fill="${c}" stroke="${c}"/>`;
  }
  if (hatched && !outlined && strips.length) out += `<path d="${strips.map((x) => x.path).join("")}" fill="url(#cc-hatch-${uid})" stroke="none"/>`;
  if (!top_) return out;
  const edge = edgeColor(scene, p);
  const rule = p.polygons.some((poly) => poly.length > 1) ? ` fill-rule="evenodd"` : "";
  if (outlined) {
    if (last) out += `<path d="${top}" fill="${css(OUTLINE, 0.1)}"${rule} stroke="${edge}" stroke-width="1" stroke-dasharray="3 3"/>`;
  } else {
    const stroke = last ? ` stroke="${edge}" stroke-width="${p.id === scene.selected ? 1.8 : 0.8}"` : ` stroke="none"`;
    out += `<path d="${top}" fill="${css(base)}"${rule}${stroke}/>`;
    if (hatched) out += `<path d="${top}" fill="url(#cc-hatch-${uid})"${rule} stroke="none"/>`;
  }
  return out;
}

/**
 * A prism from height zmin to zmax: one segment, or one per band, bottom first. Below its top (zmax under
 * the prism's height) it draws walls only.
 */
function prismSvg(scene: Scene, v: View, p: Prism, zmin: number, zmax: number, uid: string, fronts: Fronts): string {
  let out = "";
  const cut = zmax < p.h;
  if (p.bands) {
    p.bands.forEach((b, i) => {
      const z0 = Math.max(zmin, b.from * p.h), z1 = Math.min(zmax, b.to * p.h);
      if (z1 > z0 + 0.01) out += segmentSvg(scene, v, p, z0, z1, uid, b.color, b.hatched, i === p.bands!.length - 1, fronts, !cut || z1 < zmax);
    });
  } else {
    out = segmentSvg(scene, v, p, zmin, Math.min(zmax, p.h), uid, p.color, p.small, true, fronts, !cut);
  }
  return out ? `<g data-id="${esc(p.id)}">${out}</g>` : "";
}

/**
 * Inline style for an HTML label centred at (x, y) in a frame. Percentages and container units keep the
 * build-time position right when the map is drawn at another width, and let live.ts reuse the same markup.
 */
export function labelStyle(x: number, y: number, stem: number, v: View): string {
  return `left:${r1((x / v.frame.width) * 100)}%;top:${r1((y / v.frame.height) * 100)}%;--stem:${r1((stem / v.frame.width) * 100)}cqw`;
}

/**
 * The whole map as an `<svg>` element sized to the view's frame. `uid` keeps pattern ids unique
 * when a page has several maps.
 */
export function renderSvg(map: PlanarMap, scene: Scene, v: View, uid: string): string {
  const { width: W, height: H } = v.frame;
  const fl = floor(map);
  const c = project(v, map.center[0], map.center[1], 0);
  const grid = fl.grid.map((s) => `M${pt(project(v, s[0], s[1], 0))}L${pt(project(v, s[2], s[3], 0))}`).join("");
  const rx = r1(fl.radius * v.k), ry = r1(fl.radius * v.k * 0.5);
  let body =
    `<defs><pattern id="cc-hatch-${uid}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
    `<path d="M0 0V6" stroke="rgba(7,11,20,.6)" stroke-width="1.6"/></pattern></defs>` +
    `<ellipse cx="${r1(c[0])}" cy="${r1(c[1])}" rx="${rx}" ry="${ry}" fill="rgba(17,28,54,.55)" stroke="rgba(120,150,230,.35)"/>` +
    `<path d="${grid}" stroke="rgba(120,150,230,.13)" fill="none"/>`;
  const order = drawOrder(scene, v);
  const fronts = frontsOf(scene);
  // A prism that rises through the plane draws its walls up to the plane here and the rest above it.
  const through = (p: Prism) => !!scene.plane && p.h > scene.plane.z + 0.01 && p.kind !== "empty";
  for (const p of order) body += prismSvg(scene, v, p, 0, through(p) ? scene.plane!.z : p.h, uid, fronts);
  if (scene.plane) {
    const { z, ring, tone } = scene.plane;
    const d = pathOf(Array.from({ length: ring.length / 2 }, (_, i) => project(v, ring[2 * i], ring[2 * i + 1], z)));
    body += `<path class="plane" d="${d}" fill="${css(TONE[tone], 0.1)}" stroke="${css(TONE[tone])}" stroke-width="1.2" stroke-dasharray="5 4"/>`;
    // The parts that rise through the plane are drawn again above it.
    for (const p of order) if (through(p)) body += prismSvg(scene, v, p, z, p.h, uid, fronts);
  }
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" stroke-width=".6" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}
