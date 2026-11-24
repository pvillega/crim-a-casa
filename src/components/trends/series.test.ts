import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { change, pickFamily, segments, seriesOf } from "./series.ts";
import type { Observation } from "../../lib/types.ts";

const catalonia: Observation[] = JSON.parse(readFileSync(new URL("../../data/observations/es-catalonia.json", import.meta.url), "utf8"));

test("Catalonia since 2016: home burglary −38%, assault +31%", () => {
  const pct = (m: "bur" | "asl") => {
    const pts = seriesOf(catalonia, m, pickFamily(catalonia, m)!);
    assert.equal(pts[0].year, 2016);
    return Math.round(change(pts)! * 100);
  };
  assert.equal(pct("bur"), -38);
  assert.equal(pct("asl"), 31);
});

// Barcelona city's assault count in the Balance: 17, then 3,650 from 2017, then 483 from 2020.
const counts: [number, number][] = [[2016, 17], [2017, 3650], [2018, 3553], [2019, 3292], [2020, 483], [2021, 688], [2022, 993]];
const asl = (flagged: number[]): Observation[] =>
  counts.map(([year, count]) => ({
    measure: "asl",
    period: { year, kind: "calendar", end: `${year}-12-31` },
    count,
    population: 1.6e6,
    rate: (count / 1.6e6) * 1e5,
    sourceId: "s",
    family: "es-balance",
    provisional: false,
    flags: flagged.includes(year) ? ["series-break"] : [],
    caveats: [],
  }));

test("a flagged series is cut at each break and has no change", () => {
  const pts = seriesOf(asl([2017, 2020]), "asl", "es-balance");
  assert.deepEqual(
    segments(pts).map((s) => s.map((p) => p.year)),
    [[2016], [2017, 2018, 2019], [2020, 2021, 2022]],
  );
  assert.equal(change(pts), null);
  // A break flagged on the first year shown changes nothing: the series starts there.
  const fromBreak = seriesOf(asl([2017]), "asl", "es-balance").slice(1);
  assert.equal(segments(fromBreak).length, 1);
  assert.notEqual(change(fromBreak), null);
});

test("a missing year cuts the line but keeps the change; fewer than 20 cases in an end year removes it", () => {
  const pts = seriesOf(asl([]), "asl", "es-balance").filter((p) => p.year !== 2019);
  assert.equal(segments(pts).length, 2);
  assert.equal(change(pts), null); // 2016 has 17 cases
  assert.ok(change(pts.slice(1))! < 0);
});

test("the family with more years wins; on a tie, the one the Catalonia line uses", () => {
  const two = [...asl([]), ...asl([]).map((o) => ({ ...o, family: "es-mossos" }))];
  assert.equal(pickFamily(two, "asl", ["es-balance"]), "es-balance");
  assert.equal(pickFamily(two, "asl", ["es-mossos"]), "es-mossos");
  assert.equal(pickFamily([...two, { ...two.at(-1)!, period: { year: 2023, kind: "calendar", end: "2023-12-31" } }], "asl", ["es-balance"]), "es-mossos");
});
