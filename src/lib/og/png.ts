// Encodes resvg's pixels as an indexed (palette) PNG. resvg writes unfiltered RGBA, about 100 KB per card;
// a card has only a few hundred colours (flat fills plus text antialiasing), so 256 palette entries hold
// nearly all of them and the file drops to about 40 KB, inside the 60 KB budget. The rare extra shades
// are mapped to the nearest palette colour. Assumes an opaque image: alpha is dropped.
import { crc32, deflateSync } from "node:zlib";

function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length);
  head.write(type, 4, "latin1");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])));
  return Buffer.concat([head, data, crc]);
}

export function encodeIndexedPng(width: number, height: number, rgba: Uint8Array): Buffer {
  const rgb = (i: number) => (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2];
  const counts = new Map<number, number>();
  for (let i = 0; i < rgba.length; i += 4) counts.set(rgb(i), (counts.get(rgb(i)) ?? 0) + 1);
  const palette = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 256)
    .map(([c]) => c);
  const index = new Map(palette.map((c, i) => [c, i]));
  const nearest = (c: number) => {
    let best = 0;
    let bestD = Infinity;
    for (const [i, p] of palette.entries()) {
      const d = ((p >> 16) - (c >> 16)) ** 2 + (((p >> 8) & 255) - ((c >> 8) & 255)) ** 2 + ((p & 255) - (c & 255)) ** 2;
      if (d < bestD) [best, bestD] = [i, d];
    }
    index.set(c, best);
    return best;
  };

  // Each row is prefixed with its filter type: Sub (1) or Up (2) when that sums smaller than None (0).
  const raw = Buffer.alloc(height * (width + 1));
  const row = Buffer.alloc(width);
  const prev = Buffer.alloc(width);
  const sub = Buffer.alloc(width);
  const up = Buffer.alloc(width);
  const cost = (b: Buffer) => b.reduce((s, v) => s + (v < 128 ? v : 256 - v), 0);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const c = rgb((y * width + x) * 4);
      row[x] = index.get(c) ?? nearest(c);
      sub[x] = (row[x] - (x ? row[x - 1] : 0)) & 255;
      up[x] = (row[x] - prev[x]) & 255;
    }
    const options: [number, Buffer][] = [
      [0, row],
      [1, sub],
      [2, up],
    ];
    const [filter, data] = options.reduce((a, b) => (cost(b[1]) < cost(a[1]) ? b : a));
    const at = y * (width + 1);
    raw[at] = filter;
    data.copy(raw, at + 1);
    row.copy(prev);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 3; // indexed colour
  const plte = Buffer.alloc(palette.length * 3);
  palette.forEach((c, i) => plte.writeUIntBE(c, i * 3, 3));
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("PLTE", plte),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
