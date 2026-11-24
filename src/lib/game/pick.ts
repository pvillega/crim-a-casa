// Round selection for the higher-or-lower game. No imports, so the page script bundles only this.

/** Rounds in one game. */
export const ROUNDS = 10;

/** A deterministic shuffle (mulberry32 seeded), so everyone who plays on one day gets the same rounds. */
export function pickRounds(total: number, count: number, seed: number): number[] {
  let t = seed >>> 0;
  const rand = () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const order = Array.from({ length: total }, (_, i) => i);
  for (let i = total - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.slice(0, Math.min(count, total));
}

/** The day's seed: the UTC date as a number, such as 20261124. */
export const daySeed = (date: Date) => date.getUTCFullYear() * 10000 + (date.getUTCMonth() + 1) * 100 + date.getUTCDate();

/** The score line to share: one mark per round, in order. */
export const marks = (results: boolean[]) => results.map((r) => (r ? "✅" : "❌")).join("");

/** A finished game, as a shared link carries it. */
export interface Result {
  /** The day played, as daySeed gives it, such as 20261124. */
  day: number;
  /** Free rounds rather than the day's game. */
  practice: boolean;
  /** One entry per round, in order: right or wrong. */
  results: boolean[];
}

// The code packs days since 2020-01-01 (14 bits), the practice flag, the number of rounds (4 bits) and one bit
// per round (10 bits) into 29 bits, scrambles them with a fixed key so the code does not read as a score, and
// adds a check character so an edited code is rejected rather than read as another score. Reversible on purpose:
// the page decodes it in the browser.
const EPOCH = Date.UTC(2020, 0, 1);
const KEY = 0x0b5a3c5f;
const DAY = 86400000;
// Weights coprime with 36, so changing any one character always changes the check.
const WEIGHTS = [5, 7, 11, 13, 17, 19, 23, 25, 29, 31, 35, 1];
const check = (s: string) => [...s].reduce((t, c, i) => t + parseInt(c, 36) * WEIGHTS[i % WEIGHTS.length], 7) % 36;

export function encodeResult(r: Result): string {
  const y = Math.floor(r.day / 10000);
  const days = (Date.UTC(y, Math.floor(r.day / 100) % 100 - 1, r.day % 100) - EPOCH) / DAY;
  if (days < 0 || days >= 1 << 14 || r.results.length === 0 || r.results.length > 10) throw new Error("encodeResult: out of range");
  const bits = r.results.reduce((b, ok, i) => b | (ok ? 1 << i : 0), 0);
  const n = (((days * 2 + (r.practice ? 1 : 0)) * 16 + r.results.length) * 1024 + bits) ^ KEY;
  const body = (n >>> 0).toString(36);
  return body + check(body).toString(36);
}

/** The result a code carries, or null when the code is not one encodeResult wrote. */
export function decodeResult(code: string): Result | null {
  if (!/^[0-9a-z]{2,8}$/.test(code)) return null;
  const body = code.slice(0, -1);
  if (check(body).toString(36) !== code.slice(-1)) return null;
  const n = (parseInt(body, 36) ^ KEY) >>> 0;
  if (n >= 2 ** 29) return null;
  const bits = n % 1024;
  const len = Math.floor(n / 1024) % 16;
  const practice = Math.floor(n / 16384) % 2 === 1;
  const days = Math.floor(n / 32768);
  if (len === 0 || len > 10 || bits >= 1 << len) return null;
  const d = new Date(EPOCH + days * DAY);
  return { day: daySeed(d), practice, results: Array.from({ length: len }, (_, i) => (bits & (1 << i)) !== 0) };
}
