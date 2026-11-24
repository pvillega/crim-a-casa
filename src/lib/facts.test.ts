import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { facts } from "./facts.ts";
import type { OgData } from "./og/cards.ts";
import type { Observation } from "./types.ts";

const dir = new URL("../data/", import.meta.url);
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

test("today's data gives 39 facts: Catalonia or Barcelona higher in 21, lower in 18", () => {
  for (const lang of ["ca", "es", "en"] as const) {
    const list = facts(seed(), lang);
    assert.equal(list.length, 39, lang);
    assert.equal(list.filter((f) => f.up).length, 21, lang);
  }
});

test("a fact reads as its comparison page and links to it", () => {
  const f = facts(seed(), "en").find((x) => x.b === "Philadelphia" && x.measure === "Homicide")!;
  assert.equal(f.line, "29× higher in Philadelphia");
  assert.equal(f.than, "than in Barcelona");
  assert.equal(f.up, false);
  assert.equal(f.grade, "A");
  assert.equal(f.years, "2023–2025");
  assert.equal(f.href, "/en/compare/barcelona-vs-philadelphia/homicide/");
  const ca = facts(seed(), "ca").find((x) => x.b === "El Bronx" && x.href.endsWith("/homicidis/"))!;
  assert.equal(ca.line, "13× més alt al Bronx");
  assert.equal(ca.than, "que a Barcelona");
});

test("each rule excludes a fact on its own: grade, ratio, year and pairs inside Catalonia", () => {
  const data = seed();
  const CAT = "es-catalonia";
  const NYC = "us-new-york-city";
  // Control: Catalonia against New York City on homicide is a fact (5.1×, grade A, 2025).
  const base = data.observations.get(NYC)!;
  const run = (patch: (o: Observation) => Observation | null, pairs = [{ home: CAT, twin: NYC }]) => {
    const observations = new Map(data.observations);
    observations.set(NYC, base.map((o) => (o.measure === "hom" ? patch(o) : o)).filter((o): o is Observation => !!o));
    return facts({ ...data, observations, pairs }, "en").filter((f) => f.measure === "Homicide");
  };
  assert.equal(run((o) => o).length, 1, "control");
  assert.equal(run((o) => ({ ...o, flags: [...o.flags, "not-comparable"] })).length, 0, "grade C");
  // 1.9× is a "higher" verdict but under 2×; 2.1× is a fact.
  const catHom = data.observations.get(CAT)!.find((o) => o.measure === "hom" && o.period.year === 2025 && o.family === "es-balance")!;
  assert.equal(run((o) => (o.period.year === 2025 ? { ...o, rate: catHom.rate * 1.9 } : o)).length, 0, "under 2×");
  assert.equal(run((o) => (o.period.year === 2025 ? { ...o, rate: catHom.rate * 2.1 } : o)).length, 1, "over 2×");
  // Only years before 2023 left in common: no fact.
  assert.equal(run((o) => (o.period.year >= 2023 ? null : o)).length, 0, "too old");
});

test("only Catalonia, Barcelona province and Barcelona city against a region abroad become facts", () => {
  const data = seed();
  const before = facts(data, "en").map((f) => f.href);
  // Girona against New York City and Catalonia against Barcelona city both have clear 2× verdicts on
  // homicide or burglary; neither may enter, so new pairs leave the list as it is.
  const pairs = [...data.pairs, { home: "es-girona-province", twin: "us-new-york-city" }, { home: "es-catalonia", twin: "es-barcelona" }];
  assert.deepEqual(facts({ ...data, pairs }, "en").map((f) => f.href), before);
  const control = facts({ ...data, pairs: [{ home: "es-catalonia", twin: "us-new-york-city" }] }, "en");
  assert.ok(control.length > 0, "control: the same twin does give facts against Catalonia");
});
