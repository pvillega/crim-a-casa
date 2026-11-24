import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { gameData } from "./rounds.ts";
import { daySeed, decodeResult, encodeResult, pickRounds } from "./pick.ts";
import type { OgData } from "../og/cards.ts";
import type { Observation } from "../types.ts";

const dir = new URL("../../data/", import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, dir), "utf8"));
const byFile = (sub: string) =>
  new Map(readdirSync(new URL(`${sub}/`, dir)).map((f) => [f.replace(/\.json$/, ""), read(`${sub}/${f}`)]));
const seed = (): OgData => ({
  regions: byFile("regions"),
  observations: byFile("observations"),
  factors: byFile("factors"),
  caveats: byFile("caveats"),
  sources: byFile("sources"),
  measures: read("measures.json").sort((a: { order: number }, b: { order: number }) => a.order - b.order),
  pairs: read("pairs.json"),
});

const CAT = "es-catalonia";
const NYC = "us-new-york-city";
const only = (data: OgData, home: string, twin: string): OgData => ({ ...data, pairs: [{ home, twin }] });

test("rounds keep the duel's answer and wording: New York higher on homicide, lower on robbery", () => {
  // Seed figures: homicide 0.71 against 3.6 (twin higher), violent robbery 303 against 176 (twin lower).
  const g = gameData(only(seed(), CAT, NYC), "en");
  const byMeasure = (slug: string) => g.rounds.find((r) => g.measures[r.m].slug === slug)!;
  const hom = byMeasure("homicide");
  assert.equal(hom.up, 1);
  assert.equal(hom.ra, "0.71");
  assert.equal(hom.v, "5.1× higher in New York City");
  assert.equal(g.pairs[hom.p].path + "homicide/", "/en/compare/catalonia-vs-new-york-city/homicide/");
  const rob = byMeasure("violent-robbery");
  assert.equal(rob.up, 0);
  assert.equal(rob.g, "B");
});

test("grade C, too few events and 'about the same' never become rounds", () => {
  const data = seed();
  const all = gameData(data, "en");
  assert.ok(all.rounds.length > 0);
  assert.ok(all.rounds.every((r) => r.g === "A" || r.g === "B"));

  // Same pair three times: flagged not comparable, under 20 events, and within 10% of each other.
  const base = data.observations.get(CAT)!.find((o) => o.measure === "hom" && o.family === "es-balance")!;
  const twin = (patch: Partial<Observation>): Observation => ({ ...base, ...patch });
  const variant = (obs: Observation) => {
    const observations = new Map(data.observations);
    observations.set(NYC, [obs]);
    observations.set(CAT, [base]);
    return gameData({ ...only(data, CAT, NYC), observations }, "en").rounds;
  };
  assert.equal(variant(twin({ rate: base.rate * 3, count: base.count * 3 })).length, 1, "control: a clear difference is a round");
  assert.equal(variant(twin({ rate: base.rate * 3, count: base.count * 3, flags: ["not-comparable"] })).length, 0);
  assert.equal(variant(twin({ rate: base.rate * 3, count: 12 })).length, 0);
  assert.equal(variant(twin({ rate: base.rate * 1.05, count: base.count })).length, 0);
});

test("every round links each source to the Sources and method page by its record id", () => {
  const data = seed();
  const g = gameData(data, "ca");
  for (const r of g.rounds) for (const i of r.s) assert.ok(data.sources.has(g.sources[i].id), g.sources[i].id);
  assert.ok(g.sources.every((s) => !/\.(json|csv|xlsx?|parquet)$/.test(s.label)), "labels name a publisher, not a file");
});

test("one day's rounds are the same for everyone and differ from the next day's", () => {
  const day = daySeed(new Date("2026-11-24T23:30:00Z"));
  assert.equal(day, 20261124);
  const a = pickRounds(100, 10, day);
  assert.deepEqual(a, pickRounds(100, 10, day));
  assert.equal(new Set(a).size, 10);
  assert.ok(a.every((i) => i >= 0 && i < 100));
  assert.notDeepEqual(a, pickRounds(100, 10, daySeed(new Date("2026-11-25T00:30:00Z"))));
  assert.equal(pickRounds(4, 10, day).length, 4);
});

test("a shared result code decodes to the same day, mode and marks, and edited codes are rejected", () => {
  const cases = [
    { day: 20261124, practice: false, results: [true, false, true, true, false, false, true, true, true, false] },
    { day: 20200101, practice: true, results: [false, false, false, false, false, false, false, false, false, false] },
    { day: 20341231, practice: false, results: [true, true, true, true, true, true, true, true, true, true] },
    { day: 20270301, practice: false, results: [true, false, true, false] },
  ];
  const codes = cases.map(encodeResult);
  cases.forEach((c, i) => assert.deepEqual(decodeResult(codes[i]), c));
  // Two results that differ in one round get different codes, and the score is not readable from the code.
  assert.notEqual(codes[0], encodeResult({ ...cases[0], results: cases[0].results.map((r, i) => (i === 9 ? !r : r)) }));
  // Changing any one character of a code is caught by the check character or the range checks.
  let accepted = 0;
  for (const code of codes)
    for (let i = 0; i < code.length; i++)
      for (const ch of "0123456789abcdefghijklmnopqrstuvwxyz")
        if (ch !== code[i] && decodeResult(code.slice(0, i) + ch + code.slice(i + 1))) accepted++;
  assert.equal(accepted, 0);
  for (const bad of ["", "zzzzzzzzz", "ABC", "12", "../x"]) assert.equal(decodeResult(bad), null);
});
