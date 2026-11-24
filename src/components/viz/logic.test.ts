import assert from "node:assert/strict";
import { test } from "node:test";
import type { Caveat, Factor } from "../../lib/types.ts";
import { pickCaveats, rankItems, shareAxisMax, shareComparison, sparkSegments } from "./logic.ts";

const cav = (severity: Caveat["severity"], tag: string): Caveat => ({
  severity,
  short: { ca: `${tag} ca`, es: `${tag} es`, en: `${tag} short` },
  long: { ca: `${tag} ca long`, es: `${tag} es long`, en: `${tag} long` },
  link: null,
});

test("the visible caveat is the most severe, ties keep the given order, and the expansion holds at most three", () => {
  const picked = pickCaveats([cav("info", "i1"), cav("warn", "w1"), cav("strong", "s1"), cav("warn", "w2"), cav("info", "i2")], "en");
  assert.equal(picked?.lead, "s1 short");
  assert.deepEqual(picked?.more, ["s1 long", "w1 short", "w2 short"]);
  assert.equal(pickCaveats([], "en"), null);
});

test("grade C bars are never ranked and do not take a rank number from comparable bars", () => {
  const { ranked, unranked } = rankItems([
    { id: "a", value: 3 },
    { id: "c", value: 99, outline: true },
    { id: "b", value: 7 },
  ]);
  assert.deepEqual(ranked.map((r) => [r.id, r.rank]), [["b", 1], ["a", 2]]);
  assert.deepEqual(unranked.map((r) => r.id), ["c"]);
});

test("a sparkline starts its axis at zero and breaks the line at a missing year", () => {
  const { paths, xy } = sparkSegments(
    [
      { year: 2023, value: 10 },
      { year: 2020, value: 20 },
      { year: 2021, value: 15 },
    ],
    100,
    40,
    0,
  );
  assert.equal(paths.length, 2);
  assert.deepEqual(xy({ year: 2020, value: 20 }), [0, 0]);
  // Half the maximum sits halfway down, not at the bottom (no truncated axis).
  assert.deepEqual(xy({ year: 2023, value: 10 }), [100, 20]);
});

const factor: Factor = {
  stage: "arrests",
  year: 2025,
  basis: "nationality",
  group: "foreign",
  numerator: { count: 69157, total: 129899, unit: "events", unknownShare: 0, includesNonResidents: true },
  denominators: [
    { basis: "nationality", share: 0.187, count: null, total: null, year: 2025, sourceId: "es-ine-ecp" },
    { basis: "birth", share: 0.251, count: null, total: null, year: 2025, sourceId: "es-ine-padron" },
  ],
  sourceId: "es-mir-arrests",
  caveats: [],
};

test("the Who ratio uses the chosen resident basis and marks a mixed basis", () => {
  const same = shareComparison(factor);
  assert.equal(same.matched, true);
  assert.equal(same.other?.basis, "birth");
  assert.ok(Math.abs(same.ratio - 69157 / 129899 / 0.187) < 1e-9);

  const mixed = shareComparison(factor, "birth");
  assert.equal(mixed.matched, false);
  assert.equal(mixed.other?.basis, "nationality");
  assert.ok(Math.abs(mixed.ratio - 69157 / 129899 / 0.251) < 1e-9);

  assert.throws(() => shareComparison(factor, "residence"));
  assert.throws(() => shareComparison({ ...factor, numerator: null }));
});

test("the share axis leaves room above the largest share and never passes 100%", () => {
  assert.equal(shareAxisMax([0.532, 0.187]), 0.7);
  assert.equal(shareAxisMax([0.95]), 1);
});
