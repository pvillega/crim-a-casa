// Lays out a 1200×630 share card as SVG and rasterises it with resvg at build time.
// Cards arrive with every string already localised (see cards.ts); this module only places them.
import { Resvg } from "@resvg/resvg-js";
import type { Grade } from "../types.ts";
import { fitSize, fontFiles, textWidth, wrap } from "./font.ts";
import { encodeIndexedPng } from "./png.ts";
import { fitView, FRAME, project } from "../map3d/project.ts";
import { loadPlanar, type CardMap } from "./maps.ts";
import { stageSvg, svgLabels, type StageInput } from "../../views/data/compareLayout.ts";

export const WIDTH = 1200;
export const HEIGHT = 630;
const P = 56; // outer margin
const INNER = WIDTH - 2 * P;
/** Width of the text column when the card carries maps; the maps fill the rest. */
const COL = 540;
const MAPS_X = P + COL + 24;

// The design tokens of src/styles/tokens.css.
const C = {
  ink: "#070B14",
  panel: "#0E1626",
  line: "#22304F",
  lineStrong: "#5C6F9E",
  text: "#EAF0FF",
  dim: "#9AA8C9",
  home: "#FFC53D",
  twin: "#3DE1FF",
  // Who split groups (--group-* in tokens.css).
  nationals: "#C9D4F0",
  foreign: "#9B8CFF",
  g1: "#56B4E9",
  g2: "#2FBF8F",
  g3: "#F0E442",
  g4: "#D78BC0",
  other: "#7C8AAE",
};

export type SplitColour = "nationals" | "foreign" | "g1" | "g2" | "g3" | "g4" | "other" | "unknown";
export interface SplitBar {
  label: string;
  /** Shares of 100%, left to right; what they leave is drawn empty (unknown). */
  segments: { share: number; colour: SplitColour; hatched?: boolean }[];
  left: { text: string; colour: SplitColour };
  right: { text: string; colour: SplitColour };
}
export interface LegendItem {
  text: string;
  colour: SplitColour;
  hatched?: boolean;
}

/** Amber is always the home region and cyan the compared one; plain and dim carry no region. */
export type Tone = "home" | "twin" | "plain" | "dim";
const colour = (tone: Tone = "plain") => ({ home: C.home, twin: C.twin, plain: C.text, dim: C.dim })[tone];

export interface Chip {
  text: string;
  /** Draws the chip as a grade badge: the letter in bold, dashed when C. */
  grade?: Grade;
}
export interface Bar {
  label: string;
  value: string;
  /** Length on a scale from zero to the card's `max`. */
  amount: number;
  tone: Tone;
}
export interface Row {
  label: string;
  value: string;
  grade?: Grade;
  tone?: Tone;
}
export interface Run {
  text: string;
  tone?: Tone;
}

interface Frame {
  /** Top right, beside the brand: measure and year, tier, or stage. */
  kicker: string;
  /** Grade and basis, bottom left. Every card prints them, so they survive screenshots. */
  chips: Chip[];
  /** One caveat or source line above the footer. */
  note?: string;
  /** The page address without https://, bottom right. */
  url: string;
  /** Static 3D maps in a panel at the right (duel: both sides; region: its parts). */
  maps?: CardMap[];
  /** The comparison stage in the same panel: both outlines overlapping and the two pillars, as on the page. */
  stage?: { input: StageInput; credits: string[] };
}
export type Card = Frame &
  (
    | { kind: "bars"; headline: string; bars: Bar[]; max: number; outline: boolean; /** "" for none. */ unit: string }
    | { kind: "rows"; title: Run[]; subtitle?: string; rows: Row[] }
    | { kind: "split"; headline: string; tags: Chip[]; bars: SplitBar[]; legend: LegendItem[] }
  );

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n = (v: number) => Math.round(v * 10) / 10;

function text(
  x: number,
  y: number,
  content: string,
  size: number,
  { weight = 400, fill = C.text, anchor = "start" }: { weight?: 400 | 700; fill?: string; anchor?: "start" | "middle" | "end" } = {},
) {
  const a = anchor === "start" ? "" : ` text-anchor="${anchor}"`;
  return `<text x="${n(x)}" y="${n(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}"${a}>${esc(content)}</text>`;
}

function chips(list: Chip[], y: number, h = 40, size = 20): { svg: string; width: number } {
  let x = P;
  let svg = "";
  for (const chip of list) {
    const letter = chip.grade ? `${chip.grade} ` : "";
    const w = 40 + textWidth(letter, size, 700) + textWidth(chip.text, size);
    const dash = chip.grade === "C" ? ` stroke-dasharray="6 4"` : "";
    svg += `<rect x="${n(x)}" y="${y}" width="${n(w)}" height="${h}" rx="${h / 2}" fill="${C.panel}" stroke="${C.lineStrong}" stroke-width="1.5"${dash}/>`;
    svg += `<text x="${n(x + 20)}" y="${n(y + h / 2 + size * 0.35)}" font-size="${size}" fill="${C.text}">`;
    if (letter) svg += `<tspan font-weight="700">${esc(letter)}</tspan>`;
    svg += `${esc(chip.text)}</text>`;
    x += w + 12;
  }
  return { svg, width: x - P };
}

function frame(card: Frame, body: string): string {
  const brand =
    `<rect x="${P}" y="58" width="8" height="30" rx="2" fill="${C.home}"/>` +
    `<rect x="${P + 12}" y="68" width="8" height="20" rx="2" fill="${C.twin}"/>` +
    text(P + 32, 86, "crimacasa", 30, { weight: 700 });
  const kickerWidth = INNER - 260;
  const kicker = text(WIDTH - P, 84, card.kicker, fitSize(card.kicker, kickerWidth, 24, 16), { fill: C.dim, anchor: "end" });
  const note = card.note ? text(P, 528, wrap(card.note, INNER, 20, 400, 1)[0], 20, { fill: C.dim }) : "";
  const footer = chips(card.chips, 560);
  const urlWidth = INNER - footer.width - 12;
  const url = text(WIDTH - P, 587, card.url, fitSize(card.url, urlWidth, 22, 14), { fill: C.dim, anchor: "end" });
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" font-family="Space Grotesk">` +
    `<defs><pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="${C.line}" stroke-opacity="0.5"/></pattern>` +
    `<pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="${C.panel}"/><rect width="3" height="8" fill="${C.other}"/></pattern></defs>` +
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="${C.ink}"/><rect width="${WIDTH}" height="${HEIGHT}" fill="url(#grid)"/>` +
    `<rect width="${WIDTH / 2}" height="6" fill="${C.home}"/><rect x="${WIDTH / 2}" width="${WIDTH / 2}" height="6" fill="${C.twin}"/>` +
    brand +
    kicker +
    body +
    note +
    footer.svg +
    url +
    `</svg>`
  );
}

function bars(card: Extract<Card, { kind: "bars" }>): string {
  let size = 64;
  let lines: string[] = [];
  // With maps, shrink the headline to keep it on one line, so the map panel below it keeps its full height.
  const panel = !!(card.maps || card.stage);
  for (size of panel ? [64, 56, 48, 44, 40] : [64, 56, 48]) {
    lines = wrap(card.headline, INNER, size, 700, 9);
    if (lines.length <= (panel ? 1 : 2)) break;
  }
  lines = wrap(card.headline, INNER, size, 700, 2);
  const lineH = Math.round(size * 1.12);
  let y = 132 + size;
  let svg = "";
  for (const line of lines) {
    svg += text(P, y, line, size, { weight: 700 });
    y += lineH;
  }
  y += 50 - lineH;
  const top = y;
  const W = panel ? COL : INNER;
  const R = P + W;
  for (const bar of card.bars) {
    const fill = colour(bar.tone);
    const len = card.max > 0 ? Math.max(bar.amount > 0 ? 4 : 0, (bar.amount / card.max) * W) : 0;
    const valueSize = 30;
    const valueW = textWidth(bar.value, valueSize, 700);
    svg += text(P, y, bar.label, fitSize(bar.label, W - valueW - 24, 26, 16), { fill });
    svg += text(R, y, bar.value, valueSize, { weight: 700, fill, anchor: "end" });
    svg += `<rect x="${P}" y="${y + 16}" width="${W}" height="30" rx="6" fill="${C.panel}"/>`;
    svg += card.outline
      ? `<rect x="${P + 1}" y="${y + 17}" width="${n(Math.max(len - 2, 2))}" height="28" rx="6" fill="none" stroke="${fill}" stroke-width="2" stroke-dasharray="8 6"/>`
      : `<rect x="${P}" y="${y + 16}" width="${n(len)}" height="30" rx="6" fill="${fill}"/>`;
    y += 92;
  }
  if (card.unit) svg += text(R, y - 20, card.unit, fitSize(card.unit, W, 20, 14), { fill: C.dim, anchor: "end" });
  if (card.maps) svg += mapsPanel(card.maps, top - 24, 508);
  if (card.stage) svg += stagePanel(card.stage, top - 24, 508);
  return svg;
}

/** The comparison stage in the right panel, with its labels drawn in and the licence credits below. */
function stagePanel(st: NonNullable<Extract<Card, { kind: "bars" }>["stage"]>, top: number, bottom: number): string {
  const creditW = WIDTH - P - MAPS_X;
  const creditLines = st.credits.flatMap((c) => wrap(c, creditW, 11, 400, 2));
  const h = Math.round(bottom - top - (creditLines.length ? creditLines.length * 13 + 6 : 0));
  const w = Math.round(WIDTH - P - MAPS_X);
  const stage = stageSvg(st.input, { width: w, height: h }, "og");
  let svg = stage.svg.replace("<svg ", `<svg x="${n(MAPS_X)}" y="${n(top)}" `).replace("</svg>", `${svgLabels(stage.labels, 1.2)}</svg>`);
  // The scale bars: one grey bar bottom left, or home's (amber, left) and twin's (cyan, right) when one is enlarged.
  for (const sc of stage.scales) {
    const right = sc.tone === "twin";
    const fill = sc.tone ? colour(sc.tone) : C.dim;
    const x0 = right ? MAPS_X + w - 8 - sc.px : MAPS_X + 8;
    const y = top + h - 22;
    svg += `<path d="M${n(x0)} ${n(y - 4)}V${n(y)}H${n(x0 + sc.px)}V${n(y - 4)}" fill="none" stroke="${fill}" stroke-width="1.5"/>`;
    svg += text(right ? x0 + sc.px : x0, y + 14, `${sc.km} km`, 11, { fill, anchor: right ? "end" : undefined });
  }
  for (const [i, line] of creditLines.entries())
    svg += text(WIDTH - P, bottom - 6 - (creditLines.length - 1 - i) * 13, line, 11, { fill: C.dim, anchor: "end" });
  return svg;
}

const TONE_SHADES = {
  home: { front: C.home, side: "#B8891F", top: "#FFDD85" },
  twin: { front: C.twin, side: "#1F9DB6", top: "#9AF0FF" },
};

/** A map's outline seen at the cards' 30° tilt, as screen points per ring, with its bounds. */
function flatOutline(mapId: string) {
  const planar = loadPlanar(mapId)!;
  const view = fitView(planar, FRAME, -0.3);
  const rings: number[][][] = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const part of planar.parts)
    for (const poly of part.polygons)
      for (const r of poly) {
        const pts: number[][] = [];
        for (let i = 0; i < r.length; i += 2) {
          const [x, y] = project(view, r[i], r[i + 1], 0);
          pts.push([x, y]);
          x0 = Math.min(x0, x); x1 = Math.max(x1, x);
          y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
        rings.push(pts);
      }
  return { rings, x0, y0, w: x1 - x0, h: y1 - y0 };
}

/** One column standing on (cx, base): front, side and top faces in its tone; dashed and unfilled for grade C. */
function column(cx: number, base: number, h: number, tone: "home" | "twin", outline: boolean): string {
  const w = 38, dx = 14, dy = -9;
  const x = cx - w / 2 - dx / 2;
  const t = base - h;
  const sh = TONE_SHADES[tone];
  const poly = (pts: number[][]) => pts.map((p) => `${n(p[0])},${n(p[1])}`).join(" ");
  const front = poly([[x, t], [x + w, t], [x + w, base], [x, base]]);
  const side = poly([[x + w, t], [x + w + dx, t + dy], [x + w + dx, base + dy], [x + w, base]]);
  const top = poly([[x, t], [x + dx, t + dy], [x + w + dx, t + dy], [x + w, t]]);
  let svg = `<ellipse cx="${n(cx)}" cy="${n(base - 2)}" rx="${w * 0.75}" ry="7" fill="${C.ink}" fill-opacity="0.55"/>`;
  if (outline) {
    const st = `fill="${C.panel}" fill-opacity="0.6" stroke="${sh.front}" stroke-width="1.5" stroke-dasharray="5 4"`;
    return svg + `<polygon points="${side}" ${st}/><polygon points="${front}" ${st}/><polygon points="${top}" ${st}/>`;
  }
  return (
    svg +
    `<polygon points="${side}" fill="${sh.side}"/><polygon points="${front}" fill="${sh.front}"/>` +
    `<polygon points="${top}" fill="${sh.top}" stroke="${C.ink}" stroke-opacity="0.35" stroke-width="0.8"/>`
  );
}

/**
 * The right panel: every map flat on one ground level, overlapping a little, and one column per region
 * rising where they overlap. Heights share one scale from zero; each column carries its region's name and
 * figure. Below, the licence credits the geometry asks for, each wrapped onto at most two lines.
 */
function mapsPanel(maps: CardMap[], top: number, bottom: number): string {
  const credits = [...new Set(maps.flatMap((m) => (m.credit ? [m.credit] : [])))];
  const x0 = MAPS_X;
  const x1 = WIDTH - P;
  const creditLines = credits.flatMap((c) => wrap(c, x1 - x0, 11, 400, 2));
  const floor = bottom - (creditLines.length ? creditLines.length * 13 + 10 : 0);

  // Maps sit in the lower part of the panel; the columns rise above them.
  const bandH = Math.min(150, (floor - top) * 0.5);
  const base = floor - bandH / 2;
  const outlines = maps.map((m) => flatOutline(m.mapId));
  const boxW = maps.length > 1 ? (x1 - x0) * 0.6 : (x1 - x0) * 0.8;
  let scales = outlines.map((o) => Math.min(boxW / o.w, bandH / o.h));
  const widths = () => outlines.map((o, i) => o.w * scales[i]);
  // The maps overlap by a fifth of the narrower one.
  const overlap = () => (maps.length > 1 ? Math.min(...widths()) * 0.2 : 0);
  const total = () => widths().reduce((a, b) => a + b, 0) - overlap();
  if (total() > x1 - x0) scales = scales.map((k) => (k * (x1 - x0)) / total());
  const ws = widths();
  let left = x0 + (x1 - x0 - total()) / 2;
  const meet = maps.length > 1 ? left + ws[0] - overlap() / 2 : left + ws[0] / 2;

  let svg = "";
  for (const [i, o] of outlines.entries()) {
    const k = scales[i];
    const ox = left - o.x0 * k;
    const oy = base - (o.y0 + o.h / 2) * k;
    const d = o.rings
      .map((r) => r.map((p, j) => `${j ? "L" : "M"}${Math.round(ox + p[0] * k)} ${Math.round(oy + p[1] * k)}`).join("") + "z")
      .join("");
    const c = colour(maps[i].tone);
    svg += `<path d="${d}" fill="${c}" fill-opacity="0.2" fill-rule="evenodd" stroke="${c}" stroke-opacity="0.85" stroke-width="1" stroke-linejoin="round"/>`;
    left += ws[i] - overlap();
  }

  // Columns where the maps overlap, on one scale from zero, with room above the tallest for its two label lines.
  const max = Math.max(...maps.map((m) => m.rate), 1e-9);
  const H = base - top - 52;
  const spacing = 48;
  for (const [i, m] of maps.entries()) {
    const cx = maps.length > 1 ? meet + (i === 0 ? -spacing / 2 : spacing / 2) : meet;
    const h = m.rate > 0 ? Math.max(3, (m.rate / max) * H) : 0;
    svg += column(cx, base, h, m.tone, m.outline);
    // Labels open outwards (left column to the left, right column to the right), so they never collide.
    const anchor = maps.length === 1 ? "middle" : i === 0 ? "end" : "start";
    const lx = maps.length === 1 ? cx : i === 0 ? cx + 12 : cx - 12;
    const room = maps.length === 1 ? x1 - x0 : i === 0 ? lx - x0 : x1 - lx;
    const ty = base - h - 16;
    svg += text(lx, ty, m.value, fitSize(m.value, room, 24, 14, 700), { weight: 700, fill: colour(m.tone), anchor });
    svg += text(lx, ty - 26, m.label, fitSize(m.label, room, 15, 11), { fill: colour(m.tone), anchor });
  }

  for (const [i, line] of creditLines.entries())
    svg += text(x1, bottom - 6 - (creditLines.length - 1 - i) * 13, line, 11, { fill: C.dim, anchor: "end" });
  return svg;
}

function rows(card: Extract<Card, { kind: "rows" }>): string {
  let svg = "";
  let y: number;
  const plain = card.title.length === 1 && !card.title[0].tone;
  if (plain) {
    // A sentence: wrap it on up to two lines.
    let size = 56;
    let lines: string[] = [];
    for (size of [56, 48, 40]) {
      lines = wrap(card.title[0].text, INNER, size, 700, 9);
      if (lines.length <= 2) break;
    }
    lines = wrap(card.title[0].text, INNER, size, 700, 2);
    y = 128 + size;
    for (const [i, line] of lines.entries()) svg += text(P, y + i * size * 1.12, line, size, { weight: 700 });
    y += (lines.length - 1) * size * 1.12;
  } else {
    // Names in their region colours on one line.
    const whole = card.title.map((r) => r.text).join("");
    const size = fitSize(whole, INNER, 64, 32, 700);
    y = 128 + size;
    svg += `<text x="${P}" y="${y}" font-size="${size}" font-weight="700">`;
    for (const run of card.title) svg += `<tspan fill="${colour(run.tone)}">${esc(run.text)}</tspan>`;
    svg += `</text>`;
  }
  if (card.subtitle) {
    y += 44;
    svg += text(P, y, card.subtitle, fitSize(card.subtitle, INNER, 26, 16), { fill: C.dim });
  }
  const top = y + 30;
  const bottom = card.note ? 500 : 536;
  const W = card.maps ? COL : INNER;
  const R = P + W;
  const rowH = Math.min(62, (bottom - top) / Math.max(card.rows.length, 1));
  const size = Math.min(26, Math.floor(rowH * 0.5));
  for (const [i, row] of card.rows.entries()) {
    const rowTop = top + i * rowH;
    const base = rowTop + rowH / 2 + size * 0.36;
    svg += `<rect x="${P}" y="${n(rowTop)}" width="${W}" height="1" fill="${C.line}"/>`;
    let x = P;
    if (row.grade) {
      const b = Math.min(32, rowH - 10);
      const dash = row.grade === "C" ? ` stroke-dasharray="5 3"` : "";
      svg += `<rect x="${P}" y="${n(rowTop + (rowH - b) / 2)}" width="${b}" height="${b}" rx="6" fill="${C.panel}" stroke="${C.lineStrong}" stroke-width="1.5"${dash}/>`;
      svg += text(P + b / 2, base, row.grade, size - 4, { weight: 700, anchor: "middle" });
      x += b + 16;
    }
    const labelW = textWidth(row.label, size);
    svg += text(x, base, row.label, size, { fill: C.dim });
    const room = R - (x + labelW + 32);
    svg += text(R, base, row.value, fitSize(row.value, room, size, 14, 700), { weight: 700, fill: colour(row.tone), anchor: "end" });
  }
  if (card.maps) svg += mapsPanel(card.maps, top, bottom + 8);
  return svg;
}

/** Headline on up to two lines, shrinking until it fits. Returns the SVG and the last baseline. */
function headlineText(headline: string, sizes: number[]): { svg: string; y: number; size: number } {
  let size = sizes[0];
  for (size of sizes) if (wrap(headline, INNER, size, 700, 9).length <= 2) break;
  const lines = wrap(headline, INNER, size, 700, 2);
  let y = 132 + size;
  let svg = "";
  for (const [i, line] of lines.entries()) svg += text(P, y + i * Math.round(size * 1.12), line, size, { weight: 700 });
  return { svg, y: y + (lines.length - 1) * Math.round(size * 1.12), size };
}

function split(card: Extract<Card, { kind: "split" }>): string {
  const head = headlineText(card.headline, [56, 48, 42]);
  let svg = head.svg;
  let y = head.y + 18;
  svg += chips(card.tags, y, 32, 17).svg;
  y += 32 + 32;
  const fillOf = (c: SplitColour) => (c === "unknown" ? C.panel : C[c]);
  for (const bar of card.bars) {
    // Bar label at the left in dim; the local and foreign end labels sit at each end of the same line.
    const rightW = textWidth(bar.right.text, 20, 700);
    const leftW = textWidth(bar.left.text, 20, 700);
    const labelW = textWidth(bar.label, 20);
    svg += text(P, y, bar.label, 20, { fill: C.dim });
    svg += text(P + labelW + 20, y, bar.left.text, 20, { weight: 700, fill: fillOf(bar.left.colour) });
    if (P + labelW + 20 + leftW + 24 < WIDTH - P - rightW)
      svg += text(WIDTH - P, y, bar.right.text, 20, { weight: 700, fill: fillOf(bar.right.colour), anchor: "end" });
    const top = y + 12;
    const h = 38;
    svg += `<rect x="${P}" y="${top}" width="${INNER}" height="${h}" rx="6" fill="${C.panel}"/>`;
    svg += `<clipPath id="c${top}"><rect x="${P}" y="${top}" width="${INNER}" height="${h}" rx="6"/></clipPath><g clip-path="url(#c${top})">`;
    let x = P;
    const scale = Math.min(1, 1 / Math.max(bar.segments.reduce((s, g) => s + g.share, 0), 1e-9));
    for (const seg of bar.segments) {
      const w = seg.share * scale * INNER;
      if (w <= 0) continue;
      svg += `<rect x="${n(x)}" y="${top}" width="${n(w)}" height="${h}" fill="${seg.hatched ? "url(#hatch)" : fillOf(seg.colour)}"/>`;
      x += w;
      // A 2 px ink gap between parts, so neighbours never rely on colour alone.
      svg += `<rect x="${n(x - 1)}" y="${top}" width="2" height="${h}" fill="${C.ink}"/>`;
    }
    svg += `</g>`;
    y += 84;
  }
  // Legend: one swatch per foreign part, with its share of the stage and of residents.
  if (card.legend.length) {
    const ly = y - 18;
    let size = 18;
    const width = (s: number) => card.legend.reduce((w, l) => w + 26 + textWidth(l.text, s) + 22, 0);
    while (size > 13 && width(size) > INNER) size--;
    let x = P;
    for (const item of card.legend) {
      const sw = item.colour === "unknown" ? `fill="none" stroke="${C.lineStrong}" stroke-dasharray="3 2"` : `fill="${item.hatched ? "url(#hatch)" : C[item.colour]}"`;
      svg += `<rect x="${n(x)}" y="${ly - size * 0.75}" width="16" height="16" rx="3" ${sw}/>`;
      svg += text(x + 24, ly, item.text, size, { fill: C.text });
      x += 26 + textWidth(item.text, size) + 22;
    }
  }
  return svg;
}

export function cardSvg(card: Card): string {
  return frame(card, card.kind === "bars" ? bars(card) : card.kind === "rows" ? rows(card) : split(card));
}

/** The card as a PNG, drawn only with the bundled Space Grotesk files. */
export function renderPng(card: Card): Buffer {
  const resvg = new Resvg(cardSvg(card), {
    font: { fontFiles: [fontFiles[400], fontFiles[700]], loadSystemFonts: false, defaultFontFamily: "Space Grotesk" },
  });
  const img = resvg.render();
  return encodeIndexedPng(img.width, img.height, img.pixels);
}
