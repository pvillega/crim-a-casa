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
  // Pixels as 0xRRGGBB. Cards have long runs of one colour, so each loop remembers the last lookup.
  const px = new Uint32Array(width * height);
  for (let i = 0, j = 0; j < px.length; i += 4, j++) px[j] = (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2];
  const counts = new Map<number, number>();
  for (let j = 0; j < px.length; ) {
    const c = px[j];
    let k = j + 1;
    while (k < px.length && px[k] === c) k++;
    counts.set(c, (counts.get(c) ?? 0) + k - j);
    j = k;
  }
  const palette = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 256)
    .map(([c]) => c);
  const index = new Map(palette.map((c, i) => [c, i]));
  const nearest = (c: number) => {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < palette.length; i++) {
      const p = palette[i];
      const d = ((p >> 16) - (c >> 16)) ** 2 + (((p >> 8) & 255) - ((c >> 8) & 255)) ** 2 + ((p & 255) - (c & 255)) ** 2;
      if (d < bestD) [best, bestD] = [i, d];
    }
    index.set(c, best);
    return best;
  };

  // Each row is prefixed with its filter type: Sub (1) or Up (2) when that sums smaller than None (0).
  const raw = Buffer.alloc(height * (width + 1));
  const row = new Uint8Array(width);
  const prev = new Uint8Array(width);
  const sub = new Uint8Array(width);
  const up = new Uint8Array(width);
  const cost = (b: Uint8Array) => {
    let s = 0;
    for (let i = 0; i < b.length; i++) s += b[i] < 128 ? b[i] : 256 - b[i];
    return s;
  };
  let lastC = -1;
  let lastI = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const c = px[y * width + x];
      if (c !== lastC) {
        lastC = c;
        lastI = index.get(c) ?? nearest(c);
      }
      row[x] = lastI;
      sub[x] = (lastI - (x ? row[x - 1] : 0)) & 255;
      up[x] = (lastI - prev[x]) & 255;
    }
    const options: [number, Uint8Array][] = [
      [0, row],
      [1, sub],
      [2, up],
    ];
    let [filter, data] = options[0];
    let best = cost(row);
    for (const [f, d] of options.slice(1)) {
      const c = cost(d);
      if (c < best) [filter, data, best] = [f, d, c];
    }
    const at = y * (width + 1);
    raw[at] = filter;
    raw.set(data, at + 1);
    prev.set(row);
  }

  // Level 6 is about 13 times faster than 9 and 5% larger; 9 only for the rare card that would end near the budget.
  let idat = deflateSync(raw, { level: 6 });
  if (idat.length > 56 * 1024) idat = deflateSync(raw, { level: 9 });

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
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
