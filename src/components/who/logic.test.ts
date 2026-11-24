import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import type { Caveat, Factor, MeasureId, Region } from "../../lib/types.ts";
import { limitCaveats, planSplits, populationFactor, splitForMeasure, standIn } from "./logic.ts";

const data = (p: string) => JSON.parse(readFileSync(new URL(`../../data/${p}`, import.meta.url), "utf8"));
const factors = (id: string): Factor[] => data(`factors/${id}.json`);
const measures: MeasureId[] = ["hom", "rob", "bur", "the", "veh", "asl"];

test("Catalonia opens on 2025 arrests for all offences, and convictions offer offences by continent before people", () => {
  const plan = planSplits(factors("es-catalonia"), measures)!;
  assert.equal(plan.initial.key, "arrests|nationality|events|");
  assert.equal(plan.initial.year, 2025);
  const arrests = plan.stages[0];
  assert.deepEqual(arrests.variants[0].measures, measures);
  const conv = plan.stages.find((s) => s.stage === "convictions")!;
  assert.deepEqual(conv.variants.map((v) => v.unit), ["offences", "people"]);
  assert.deepEqual(plan.stages.map((s) => s.stage), ["arrests", "convictions", "prison"]);
  // Prison's latest year is 2024; it must not borrow another stage's year.
  assert.equal(plan.splits.find((s) => s.stage === "prison")!.year, 2024);
});

test("Switzerland opens on residence groups, not on its residents-only nationality split", () => {
  const plan = planSplits(factors("ch-switzerland"), measures)!;
  assert.equal(plan.initial.basis, "residence");
  assert.deepEqual(plan.stages[0].variants.map((v) => v.basis), ["residence", "nationality"]);
  assert.equal(splitForMeasure(plan, "the"), null);
  assert.equal(splitForMeasure(plan, "rob")!.key, "arrests|residence|people|rob");
});

test("a fragment measure the opening stage lacks opens the first stage that splits it", () => {
  const entry = (stage: Factor["stage"], group: string, count: number, measure?: MeasureId): Factor => ({
    stage, year: 2025, basis: "nationality", group, ...(measure ? { measure } : {}),
    numerator: { count, total: 10, unit: "people", unknownShare: 0, includesNonResidents: true },
    denominators: [], sourceId: "x", caveats: [],
  });
  const plan = planSplits(
    [
      entry("arrests", "nationals", 6), entry("arrests", "foreign", 4),
      entry("convictions", "nationals", 7), entry("convictions", "foreign", 3),
      entry("convictions", "nationals", 7, "hom"), entry("convictions", "foreign", 3, "hom"),
      // A per-offence split without its all-offences split has no variant to hang from.
      entry("prison", "nationals", 7, "rob"), entry("prison", "foreign", 3, "rob"),
    ],
    measures,
  )!;
  assert.equal(splitForMeasure(plan, "hom")!.key, "convictions|nationality|people|hom");
  assert.equal(splitForMeasure(plan, "rob"), null);
  assert.deepEqual(plan.stages.map((s) => s.stage), ["arrests", "convictions"]);
});

test("the population view compares convicted people, not offences, when both exist", () => {
  const plan = planSplits(factors("es-catalonia"), measures)!;
  const conv = populationFactor(plan, "convictions")!;
  assert.equal(conv.numerator!.unit, "people");
  assert.equal(conv.numerator!.count, 21085);
  assert.equal(populationFactor(plan, "arrests")!.group, "foreign");
  const ch = planSplits(factors("ch-switzerland"), measures)!;
  assert.equal(populationFactor(ch, "arrests")!.group, "foreign-residents");
});

test("a region without a split borrows its nearest larger region's", () => {
  const regions = readdirSync(new URL("../../data/regions/", import.meta.url)).map((f) => {
    const r: Region = data(`regions/${f}`);
    return { id: r.id, parent: r.parent, country: r.country, population: r.population.at(-1)!.value };
  });
  const has = (id: string) => {
    try {
      return planSplits(factors(id), measures) !== null;
    } catch {
      return false;
    }
  };
  assert.equal(standIn("es-barcelona", regions, has), "es-barcelona-province");
  assert.equal(standIn("gb-inner-london-west", regions, has), "gb-greater-london");
  assert.equal(standIn("at-vienna", regions, has), "at-austria");
  assert.equal(standIn("it-milan", regions, has), null);
});

test("the limits keep one people-not-crimes line, the naturalised and age lines, and at most four", () => {
  const all = new Map(
    readdirSync(new URL("../../data/caveats/", import.meta.url)).map((f) => [f.slice(0, -5), data(`caveats/${f}`) as Caveat]),
  );
  const ids = factors("es-catalonia").find((f) => f.stage === "arrests" && f.group === "foreign" && !f.measure)!.caveats;
  const picked = limitCaveats(ids.map((id) => ({ id, ...all.get(id)! }))).map((c) => c.id);
  assert.equal(picked.length, 4);
  assert.equal(picked[0], "es-mossos-solved");
  assert.ok(!picked.includes("who-split-not-crimes"));
  assert.ok(picked.includes("who-not-adjusted") && picked.includes("who-naturalised-count-as-nationals"));
});
