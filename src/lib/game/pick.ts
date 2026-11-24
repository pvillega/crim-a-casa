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
