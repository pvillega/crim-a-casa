// Readers and writers shared by the Spanish pipeline. Raw files are read from data/spain/raw/ as
// downloaded (see data/spain/README.md); generated files go to src/data/.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

export const raw = (path: string) => new URL(`../../data/spain/raw/${path}`, import.meta.url);
const out = (path: string) => new URL(`../../src/data/${path}`, import.meta.url);

/** Reads a raw file, gunzipping `.gz`, dropping a UTF-8 BOM, and decoding Latin-1 when asked. */
export function readRaw(path: string, encoding: "utf8" | "latin1" = "utf8"): string {
  let buf = readFileSync(raw(path));
  if (path.endsWith(".gz")) buf = gunzipSync(buf);
  return buf.toString(encoding).replace(/^\uFEFF/, "");
}

/** Rows of a `;`-separated file without its header, with surrounding quotes removed from each cell. */
export function semicolonRows(path: string, encoding: "utf8" | "latin1" = "utf8"): string[][] {
  return readRaw(path, encoding)
    .split(/\r?\n/)
    .slice(1)
    .filter((line) => line.trim() !== "")
    .map((line) => line.split(";").map((cell) => cell.replace(/^"(.*)"$/, "$1").trim()));
}

/** Rows of a comma-separated file with quoted cells, as objects keyed by the header. */
export function csvObjects(path: string): Record<string, string>[] {
  const lines = readRaw(path).split(/\r?\n/).filter((l) => l !== "");
  const split = (line: string) => {
    const cells: string[] = [];
    let cur = "";
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') (cur += '"'), i++;
        else if (ch === '"') quoted = false;
        else cur += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ",") cells.push(cur), (cur = "");
      else cur += ch;
    }
    cells.push(cur);
    return cells;
  };
  const header = split(lines[0]);
  return lines.slice(1).map((line) => {
    const cells = split(line);
    return Object.fromEntries(header.map((h, i) => [h, cells[i]]));
  });
}

/** Spanish-format integer ("1.234" is 1234); null for empty, ".." or other non-numbers. */
export function int(cell: string | undefined): number | null {
  if (cell === undefined) return null;
  const s = cell.replace(/\./g, "");
  return /^-?\d+$/.test(s) ? Number(s) : null;
}

/** Rounds to two decimals, as every rate and share in src/data is stored. */
export const round = (n: number, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits;

/** Lower case, accents and punctuation removed: for matching names written differently across files. */
export const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

export const kebab = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/·/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export function writeJson(path: string, value: unknown) {
  const url = out(path);
  mkdirSync(new URL(".", url), { recursive: true });
  writeFileSync(url, JSON.stringify(value, null, 2) + "\n");
}
