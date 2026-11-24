import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { duel, gradeFor, type DuelInput } from "./compare.ts";
import type { ComparabilityRow, Observation } from "./types.ts";

const table: ComparabilityRow[] = [
  { measure: "rob", families: ["fam-x", "fam-y"], grade: "B", caveats: ["c-def"] },
  { measure: "rob", families: ["fam-x", "fam-z"], grade: "A", caveats: [] },
  { measure: "hom", families: ["fam-x", "fam-y"], grade: "A", caveats: [] },
];

function obs(year: number, count: number, population: number, family = "fam-x", extra: Partial<Observation> = {}): Observation {
  return {
    measure: "rob",
    period: { year, kind: "calendar", end: `${year}-12-31` },
    count,
    population,
    rate: (count / population) * 100000,
    sourceId: "s",
    family,
    provisional: false,
    flags: [],
    caveats: [],
    ...extra,
  };
}
const side = (id: string, observations: Observation[]): DuelInput => ({ id, observations });

test("grade lookup: either family order, missing pair is C", () => {
  assert.equal(gradeFor("rob", "fam-x", "fam-y", table).grade, "B");
  assert.equal(gradeFor("rob", "fam-y", "fam-x", table).grade, "B");
  assert.deepEqual(gradeFor("rob", "fam-y", "fam-x", table).caveats, ["c-def"]);
  assert.equal(gradeFor("bur", "fam-x", "fam-y", table).grade, "C");
  assert.equal(gradeFor("rob", "fam-y", "fam-z", table).grade, "C");
});

test("grade C withholds the verdict but keeps both numbers", () => {
  const d = duel(side("a", [obs(2025, 500, 1e6, "fam-y")]), side("b", [obs(2025, 100, 1e6, "fam-z")]), "rob", table)!;
  assert.equal(d.grade, "C");
  assert.deepEqual(d.verdict, { kind: "none", reason: "not-comparable" });
  assert.equal(d.a.count, 500);
});

test("a not-comparable flag forces grade C", () => {
  const flagged = obs(2025, 500, 1e6, "fam-x", { flags: ["not-comparable"] });
  const d = duel(side("a", [flagged]), side("b", [obs(2025, 100, 1e6, "fam-y")]), "rob", table)!;
  assert.equal(d.grade, "C");
  assert.equal(d.verdict.kind, "none");
});

test("a flagged family pair ranks as C, and ties go to the unflagged pair", () => {
  // Spain's theft: the Balance, and a Eurostat figure flagged not-comparable. The twin has only Eurostat.
  const eurostat: ComparabilityRow = { measure: "the", families: ["eurostat", "eurostat"], grade: "A", caveats: [] };
  const theft = (year: number, count: number, family: string, flags: Observation["flags"] = []) =>
    obs(year, count, 1e6, family, { measure: "the", flags });
  const spain = side("es", [theft(2024, 6000, "eurostat", ["not-comparable"]), theft(2023, 20000, "es-balance")]);
  const twin = side("at", [theft(2023, 15000, "eurostat"), theft(2024, 15000, "eurostat")]);
  const d = duel(spain, twin, "the", [eurostat])!;
  assert.equal(d.grade, "C");
  assert.deepEqual(d.verdict, { kind: "none", reason: "not-comparable" });
  // The outline shows the Balance figure, even though the flagged Eurostat pair has a later year.
  assert.equal(d.a.observation.family, "es-balance");
  assert.equal(d.a.count, 20000);
  assert.equal(d.year, 2023);
});

test("same grade and year: the pair with one family on both sides wins", () => {
  // Spain has homicide in the Balance and in Eurostat; a European twin only in Eurostat. Both pairs are A.
  const rows: ComparabilityRow[] = [
    { measure: "hom", families: ["es-balance", "eurostat"], grade: "A", caveats: [] },
    { measure: "hom", families: ["eurostat", "eurostat"], grade: "A", caveats: [] },
  ];
  const hom = (year: number, count: number, family: string) => obs(year, count, 1e6, family, { measure: "hom" });
  const twin = side("ch", [hom(2024, 40, "eurostat"), hom(2025, 40, "eurostat")]);
  const d = duel(side("es", [hom(2024, 69, "es-balance"), hom(2024, 66, "eurostat")]), twin, "hom", rows)!;
  assert.equal(d.a.observation.family, "eurostat");
  assert.equal(d.a.count, 66);
  // The later year still comes first: a 2025 Balance figure beats the 2024 Eurostat one.
  const later = duel(side("es", [hom(2025, 70, "es-balance"), hom(2024, 66, "eurostat")]), twin, "hom", rows)!;
  assert.equal(later.year, 2025);
  assert.equal(later.a.observation.family, "es-balance");
});

test("best grade wins over a later year, then latest common year", () => {
  const a = side("a", [obs(2025, 300, 1e6, "fam-x"), obs(2024, 300, 1e6, "fam-x")]);
  const b = side("b", [obs(2025, 100, 1e6, "fam-y"), obs(2024, 100, 1e6, "fam-z")]);
  const d = duel(a, b, "rob", table)!;
  assert.equal(d.grade, "A");
  assert.equal(d.year, 2024);
  const only = duel(a, side("b", [obs(2025, 100, 1e6, "fam-y"), obs(2023, 100, 1e6, "fam-y")]), "rob", table)!;
  assert.equal(only.year, 2025);
  assert.equal(duel(side("a", [obs(2025, 300, 1e6)]), side("b", [obs(2024, 300, 1e6, "fam-y")]), "rob", table), null);
});

test("20-event rule: 19 events withholds, 20 gives a verdict", () => {
  const big = obs(2025, 1000, 1e6, "fam-y");
  assert.deepEqual(duel(side("a", [obs(2025, 19, 1e5)]), side("b", [big]), "rob", table)!.verdict, {
    kind: "none",
    reason: "few-events",
  });
  const ok = duel(side("a", [obs(2025, 20, 1e5)]), side("b", [big]), "rob", table)!;
  assert.equal(ok.verdict.kind, "higher");
  assert.equal(ok.pooled, false);
});

test("20-event rule pools three years when both sides have them", () => {
  // 8 + 7 + 6 = 21 events over 300,000 person-years: 7 per 100,000.
  const a = side("a", [obs(2023, 8, 100000), obs(2024, 7, 100000), obs(2025, 6, 100000)]);
  const b = side("b", [2023, 2024, 2025].map((y) => obs(y, 1000, 1e6, "fam-y")));
  const d = duel(a, b, "rob", table)!;
  assert.equal(d.pooled, true);
  assert.deepEqual(d.years, [2023, 2025]);
  assert.equal(d.a.count, 21);
  assert.ok(Math.abs(d.a.rate - 7) < 1e-9);
  assert.equal(d.a.observation.period.year, 2025);
  assert.deepEqual(d.verdict, { kind: "higher", side: "b", ratio: 100 / 7 });

  // Pooled but still under 20, and pooling impossible when the other side lacks a year.
  const few = side("a", [obs(2023, 5, 100000), obs(2024, 5, 100000), obs(2025, 5, 100000)]);
  assert.equal(duel(few, b, "rob", table)!.verdict.kind, "none");
  const gap = duel(a, side("b", [obs(2024, 1000, 1e6, "fam-y"), obs(2025, 1000, 1e6, "fam-y")]), "rob", table)!;
  assert.equal(gap.pooled, false);
  assert.deepEqual(gap.verdict, { kind: "none", reason: "few-events" });
});

test("10% rule: under 10% above the lower rate is about the same", () => {
  const b = side("b", [obs(2025, 1000, 1e6, "fam-y")]); // 100 per 100,000
  const at = (count: number) => duel(side("a", [obs(2025, count, 1e6)]), b, "rob", table)!.verdict;
  assert.equal(at(1099).kind, "same"); // 9.9% higher
  assert.deepEqual(at(1100), { kind: "higher", side: "a", ratio: 1.1 }); // exactly 10%
  // Measured from the lower rate: 91 vs 100 is 9.9% above 91, so the same; 90 vs 100 is 11.1%.
  assert.equal(at(910).kind, "same");
  assert.equal(at(900).kind, "higher");
  assert.equal((at(900) as { side: string }).side, "b");
});

test("seed data reproduces the design's Catalonia vs New York verdicts", () => {
  const load = (id: string) =>
    side(id, JSON.parse(readFileSync(new URL(`../data/observations/${id}.json`, import.meta.url), "utf8")));
  const cat = load("es-catalonia");
  const nyc = load("us-new-york-city");
  const hom = duel(cat, nyc, "hom")!;
  assert.equal(hom.grade, "A");
  assert.equal(hom.verdict.kind === "higher" && hom.verdict.side, "b");
  assert.equal(hom.verdict.kind === "higher" && hom.verdict.ratio.toFixed(1), "5.1");
  const rob = duel(cat, nyc, "rob")!;
  assert.equal(rob.grade, "B");
  assert.equal(rob.verdict.kind === "higher" && rob.verdict.side, "a");
  assert.equal(rob.verdict.kind === "higher" && rob.verdict.ratio.toFixed(1), "1.7");
  assert.ok(rob.caveats.includes("rob-us-es-definition"));
  // Barcelona city has 10 homicides in 2025, so both sides pool 2023 to 2025 and the verdict stands.
  const bcn = duel(load("es-barcelona"), nyc, "hom")!;
  assert.deepEqual([bcn.pooled, bcn.years, bcn.a.small], [true, [2023, 2025], false]);
  assert.equal(bcn.verdict.kind === "higher" && bcn.verdict.side, "b");
});

test("Spain's violent robbery gets no verdict against European twins, whose robbery leaves out snatch thefts", () => {
  const load = (id: string): DuelInput => ({ id, observations: JSON.parse(readFileSync(new URL(`../data/observations/${id}.json`, import.meta.url), "utf8")) });
  // Before: Barcelona 56× Prague (Balance against Eurostat, B) and Catalonia 44× Hungary (Eurostat both sides, A).
  for (const [home, twin] of [["es-barcelona", "cz-prague"], ["es-catalonia", "hu-hungary"], ["es-barcelona", "ch-zurich"]]) {
    const d = duel(load(home), load(twin), "rob")!;
    assert.equal(d.grade, "C", `${home} vs ${twin}`);
    assert.deepEqual(d.verdict, { kind: "none", reason: "not-comparable" });
  }
  // Against the UK and the US the same Balance figure keeps its verdict.
  assert.notEqual(duel(load("es-catalonia"), load("gb-greater-london"), "rob")!.grade, "C");
});

test("Swiss vehicle theft gets no verdict, because Eurostat's Swiss figure counts e-bikes and e-scooters", () => {
  const load = (id: string): DuelInput => ({ id, observations: JSON.parse(readFileSync(new URL(`../data/observations/${id}.json`, import.meta.url), "utf8")) });
  // Before: Catalonia A against Switzerland (Eurostat both sides, "4.2× higher in Switzerland") and Barcelona B against Zurich.
  for (const [home, twin] of [["es-catalonia", "ch-switzerland"], ["es-barcelona", "ch-zurich"]]) {
    const d = duel(load(home), load(twin), "veh")!;
    assert.equal(d.grade, "C", `${home} vs ${twin}`);
    assert.deepEqual(d.verdict, { kind: "none", reason: "not-comparable" });
    assert.ok(d.caveats.includes("ch-vehicle-theft-ebikes"));
  }
  // Austria counts motor vehicles and mopeds, as Spain does, and keeps its verdict.
  assert.equal(duel(load("es-catalonia"), load("at-austria"), "veh")!.verdict.kind, "higher");
});

test("Czech assault gets no verdict, because Czechia records only injuries serious enough to be a crime", () => {
  const load = (id: string): DuelInput => ({ id, observations: JSON.parse(readFileSync(new URL(`../data/observations/${id}.json`, import.meta.url), "utf8")) });
  // Before: Catalonia 5.2× Czechia (Eurostat both sides, A).
  const d = duel(load("es-catalonia"), load("cz-czechia"), "asl")!;
  assert.equal(d.grade, "C");
  assert.deepEqual(d.verdict, { kind: "none", reason: "not-comparable" });
  assert.ok(d.caveats.includes("eurostat-assault-czechia"));
  // Portugal sends minor assault too and keeps its verdict.
  assert.notEqual(duel(load("es-catalonia"), load("pt-portugal"), "asl")!.grade, "C");
});

test("Swiss burglary is graded B at most, because Switzerland appears to count sneak-in thefts", () => {
  const load = (id: string): DuelInput => ({ id, observations: JSON.parse(readFileSync(new URL(`../data/observations/${id}.json`, import.meta.url), "utf8")) });
  // Before: Catalonia against Switzerland was A (Eurostat both sides).
  const d = duel(load("es-catalonia"), load("ch-switzerland"), "bur")!;
  assert.equal(d.grade, "B");
  assert.equal(d.verdict.kind, "higher");
  assert.ok(d.caveats.includes("ch-burglary-sneak-in"));
  // The cap never lifts a grade: Barcelona against Zurich stays B, and Catalonia against Austria stays A.
  assert.equal(duel(load("es-barcelona"), load("ch-zurich"), "bur")!.grade, "B");
  assert.equal(duel(load("es-catalonia"), load("at-austria"), "bur")!.grade, "A");
});
