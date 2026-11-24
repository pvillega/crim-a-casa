// Text widths for the share images, read from the same font files resvg draws with, so long names can be
// shrunk or wrapped before rasterising. Ignores kerning, so callers leave a few per cent of slack.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Static 400 and 700 instances of public/fonts/space-grotesk.ttf (resvg-js 2.6 ignores variation axes,
// so the variable file renders every weight alike). Regenerate them from that file with fontTools'
// instancer when the subset changes: family "Space Grotesk", styles Regular and Bold.
// Resolved from the project root, where `astro build` and `npm test` run: the build bundles this module
// elsewhere, so a path relative to import.meta.url would not find the files.
export const fontFiles = {
  400: resolve("src/lib/og/fonts/space-grotesk-400.ttf"),
  700: resolve("src/lib/og/fonts/space-grotesk-700.ttf"),
} as const;
export type Weight = keyof typeof fontFiles;

interface Metrics {
  unitsPerEm: number;
  advance: (codePoint: number) => number;
}

function parse(buf: Buffer): Metrics {
  const tables = new Map<string, number>();
  for (let i = 0, n = buf.readUInt16BE(4); i < n; i++) {
    const rec = 12 + i * 16;
    tables.set(buf.toString("latin1", rec, rec + 4), buf.readUInt32BE(rec + 8));
  }
  const head = tables.get("head")!;
  const hhea = tables.get("hhea")!;
  const hmtx = tables.get("hmtx")!;
  const cmap = tables.get("cmap")!;
  const unitsPerEm = buf.readUInt16BE(head + 18);
  const numberOfHMetrics = buf.readUInt16BE(hhea + 34);

  // Windows Unicode BMP subtable, format 4.
  let sub = -1;
  for (let i = 0, n = buf.readUInt16BE(cmap + 2); i < n; i++) {
    const rec = cmap + 4 + i * 8;
    const offset = cmap + buf.readUInt32BE(rec + 4);
    if (buf.readUInt16BE(rec) === 3 && buf.readUInt16BE(rec + 2) === 1 && buf.readUInt16BE(offset) === 4) sub = offset;
  }
  if (sub < 0) throw new Error("font has no format 4 cmap");
  const segCount = buf.readUInt16BE(sub + 6) / 2;
  const ends = sub + 14;
  const starts = ends + segCount * 2 + 2;
  const deltas = starts + segCount * 2;
  const ranges = deltas + segCount * 2;

  const glyph = (cp: number): number => {
    for (let s = 0; s < segCount; s++) {
      if (cp > buf.readUInt16BE(ends + s * 2)) continue;
      const start = buf.readUInt16BE(starts + s * 2);
      if (cp < start) return 0;
      const delta = buf.readInt16BE(deltas + s * 2);
      const range = buf.readUInt16BE(ranges + s * 2);
      if (range === 0) return (cp + delta) & 0xffff;
      const g = buf.readUInt16BE(ranges + s * 2 + range + (cp - start) * 2);
      return g === 0 ? 0 : (g + delta) & 0xffff;
    }
    return 0;
  };
  const cache = new Map<number, number>();
  const advance = (cp: number) => {
    let w = cache.get(cp);
    if (w === undefined) {
      const g = Math.min(glyph(cp), numberOfHMetrics - 1);
      w = buf.readUInt16BE(hmtx + g * 4);
      cache.set(cp, w);
    }
    return w;
  };
  return { unitsPerEm, advance };
}

const metrics = new Map<Weight, Metrics>();

/** Width in pixels of `text` set in Space Grotesk at `size` px. */
export function textWidth(text: string, size: number, weight: Weight = 400): number {
  let m = metrics.get(weight);
  if (!m) metrics.set(weight, (m = parse(readFileSync(fontFiles[weight]))));
  let units = 0;
  for (const ch of text) units += m.advance(ch.codePointAt(0)!);
  return (units / m.unitsPerEm) * size;
}

/** The largest size from `size` down to `min` at which `text` fits `width`. */
export function fitSize(text: string, width: number, size: number, min: number, weight: Weight = 400): number {
  while (size > min && textWidth(text, size, weight) > width) size -= 2;
  return Math.max(size, min);
}

/** Splits `text` into at most `maxLines` lines no wider than `width`; the last line ends in "…" if cut. */
export function wrap(text: string, width: number, size: number, weight: Weight = 400, maxLines = 2): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && textWidth(next, size, weight) > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last && textWidth(`${last}…`, size, weight) > width) last = last.replace(/\s*\S+$/, "");
  kept[maxLines - 1] = `${last}…`;
  return kept;
}
