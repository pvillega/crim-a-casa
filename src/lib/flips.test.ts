import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { flips, shortList } from "./flips.ts";
import { allPairs, catalanRegions } from "./pairs.ts";
import type { Measure, MeasureId, Observation } from "./types.ts";

const read = (p: string) => JSON.parse(readFileSync(new URL(`../data/${p}`, import.meta.url), "utf8"));
const measures: Measure[] = read("measures.json");

test("on today's data 32 pairs abroad and 13 inside Catalonia flip", () => {
  const pairs = allPairs();
  const ids = [...new Set(pairs.flatMap((p) => [p.home, p.twin]))];
  const observations = new Map<string, Observation[]>(
    ids.map((id) => [id, existsSync(new URL(`../data/observations/${id}.json`, import.meta.url)) ? read(`observations/${id}.json`) : []]),
  );
  const list = flips({ observations, measures }, pairs);
  const inside = list.filter((f) => (catalanRegions as readonly string[]).includes(f.twin));
  assert.equal(list.length - inside.length, 32);
  assert.equal(inside.length, 13);
});

// Rates per 100,000 on one million residents: count 300 is a rate of 30. Same family on both sides, so grade A.
const obs = (measure: MeasureId, count: number): Observation => ({
  measure,
  period: { year: 2025, kind: "calendar", end: "2025-12-31" },
  count,
  population: 1e6,
  rate: count / 10,
  sourceId: "s",
  family: "es-balance",
  provisional: false,
  flags: [],
  caveats: [],
});

test("strength is the weaker direction's largest ratio, and the strongest flip comes first", () => {
  const observations = new Map<string, Observation[]>([
    // a is 3× higher on robbery; b is 2× higher on burglary and 1.25× on homicide: strength 2.
    ["a", [obs("rob", 300), obs("bur", 100), obs("hom", 400)]],
    ["b", [obs("rob", 100), obs("bur", 200), obs("hom", 500)]],
    // c is 6× higher on robbery, d 1.3× higher on burglary: strength 1.3, despite the larger ratio.
    ["c", [obs("rob", 600), obs("bur", 100)]],
    ["d", [obs("rob", 100), obs("bur", 130)]],
    // e is higher on everything: no flip.
    ["e", [obs("rob", 300), obs("bur", 300)]],
    ["f", [obs("rob", 100), obs("bur", 100)]],
  ]);
  const list = flips({ observations, measures }, [
    { home: "c", twin: "d" },
    { home: "a", twin: "b" },
    { home: "e", twin: "f" },
  ]);
  assert.deepEqual(
    list.map((f) => [f.home, f.twin, +f.strength.toFixed(3)]),
    [
      ["a", "b", 2],
      ["c", "d", 1.3],
    ],
  );
  assert.deepEqual(
    list[0].rows.map((r) => [r.measure.id, r.side]),
    [
      ["hom", "b"],
      ["rob", "a"],
      ["bur", "b"],
    ],
  );
});

test("short list: up to six strong flips, or the three strongest when fewer than three are strong", () => {
  const f = (strength: number) => ({ home: "x", twin: "y", rows: [], strength });
  const many = [3, 2.5, 2, 1.9, 1.8, 1.7, 1.6, 1.2].map(f);
  assert.deepEqual(shortList(many).shown.map((x) => x.strength), [3, 2.5, 2, 1.9, 1.8, 1.7]);
  assert.equal(shortList(many).rest.length, 2);
  const few = [2, 1.4, 1.3, 1.2].map(f);
  assert.deepEqual(shortList(few).shown.map((x) => x.strength), [2, 1.4, 1.3]);
  const three = [1.6, 1.5, 1.5, 1.2].map(f);
  assert.deepEqual(shortList(three).shown.map((x) => x.strength), [1.6, 1.5, 1.5]);
  assert.deepEqual(shortList([f(1.1)]).shown.length, 1);
});
