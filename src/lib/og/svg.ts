// Lays out a 1200×630 share card as SVG and rasterises it with resvg at build time.
// Cards arrive with every string already localised (see cards.ts); this module only places them.
import { Resvg } from "@resvg/resvg-js";
import type { Grade } from "../types.ts";
import { fitSize, fontFiles, textWidth, wrap } from "./font.ts";
import { encodeIndexedPng } from "./png.ts";

export const WIDTH = 1200;
export const HEIGHT = 630;
const P = 56; // outer margin
const INNER = WIDTH - 2 * P;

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
};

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
}
export type Card = Frame &
  (
    | { kind: "bars"; headline: string; bars: Bar[]; max: number; outline: boolean; /** "" for none. */ unit: string }
    | { kind: "rows"; title: Run[]; subtitle?: string; rows: Row[] }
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

function chips(list: Chip[], y: number): { svg: string; width: number } {
  let x = P;
  let svg = "";
  const h = 40;
  const size = 20;
  for (const chip of list) {
    const letter = chip.grade ? `${chip.grade} ` : "";
    const w = 40 + textWidth(letter, size, 700) + textWidth(chip.text, size);
    const dash = chip.grade === "C" ? ` stroke-dasharray="6 4"` : "";
    svg += `<rect x="${n(x)}" y="${y}" width="${n(w)}" height="${h}" rx="${h / 2}" fill="${C.panel}" stroke="${C.lineStrong}" stroke-width="1.5"${dash}/>`;
    svg += `<text x="${n(x + 20)}" y="${y + 27}" font-size="${size}" fill="${C.text}">`;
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
    `<defs><pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="${C.line}" stroke-opacity="0.5"/></pattern></defs>` +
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
  for (size of [64, 56, 48]) {
    lines = wrap(card.headline, INNER, size, 700, 9);
    if (lines.length <= 2) break;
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
  for (const bar of card.bars) {
    const fill = colour(bar.tone);
    const len = card.max > 0 ? Math.max(bar.amount > 0 ? 4 : 0, (bar.amount / card.max) * INNER) : 0;
    const valueSize = 30;
    const valueW = textWidth(bar.value, valueSize, 700);
    svg += text(P, y, bar.label, fitSize(bar.label, INNER - valueW - 24, 26, 16), { fill });
    svg += text(WIDTH - P, y, bar.value, valueSize, { weight: 700, fill, anchor: "end" });
    svg += `<rect x="${P}" y="${y + 16}" width="${INNER}" height="30" rx="6" fill="${C.panel}"/>`;
    svg += card.outline
      ? `<rect x="${P + 1}" y="${y + 17}" width="${n(Math.max(len - 2, 2))}" height="28" rx="6" fill="none" stroke="${fill}" stroke-width="2" stroke-dasharray="8 6"/>`
      : `<rect x="${P}" y="${y + 16}" width="${n(len)}" height="30" rx="6" fill="${fill}"/>`;
    y += 92;
  }
  if (card.unit) svg += text(WIDTH - P, y - 20, card.unit, 20, { fill: C.dim, anchor: "end" });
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
  const rowH = Math.min(62, (bottom - top) / Math.max(card.rows.length, 1));
  const size = Math.min(26, Math.floor(rowH * 0.5));
  for (const [i, row] of card.rows.entries()) {
    const rowTop = top + i * rowH;
    const base = rowTop + rowH / 2 + size * 0.36;
    svg += `<rect x="${P}" y="${n(rowTop)}" width="${INNER}" height="1" fill="${C.line}"/>`;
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
    const room = WIDTH - P - (x + labelW + 32);
    svg += text(WIDTH - P, base, row.value, fitSize(row.value, room, size, 14, 700), { weight: 700, fill: colour(row.tone), anchor: "end" });
  }
  return svg;
}

export function cardSvg(card: Card): string {
  return frame(card, card.kind === "bars" ? bars(card) : rows(card));
}

/** The card as a PNG, drawn only with the bundled Space Grotesk files. */
export function renderPng(card: Card): Buffer {
  const resvg = new Resvg(cardSvg(card), {
    font: { fontFiles: [fontFiles[400], fontFiles[700]], loadSystemFonts: false, defaultFontFamily: "Space Grotesk" },
  });
  const img = resvg.render();
  return encodeIndexedPng(img.width, img.height, img.pixels);
}
