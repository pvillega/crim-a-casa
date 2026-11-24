import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { allShares, duelShare, pickWhoFactor, whoShare, type OgData } from "./cards.ts";
import { renderPng } from "./svg.ts";
import { wrap, textWidth } from "./font.ts";
import type { Factor, Observation } from "../types.ts";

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

test("duel share text carries the verdict, both rates, the unit and the year", () => {
  // Seed figures: Catalonia 0.71 and New York 3.6 homicides per 100,000 in 2025; 3.6 / 0.71 = 5.07.
  const s = duelShare(seed(), "en", CAT, NYC, "hom")!;
  assert.equal(s.image, `/og/en/compare/${CAT}-vs-${NYC}/hom.png`);
  assert.match(s.text, /5\.1× higher in New York City/);
  assert.match(s.text, /Catalonia 0\.71 vs New York City 3\.6 per 100,000 residents/);
  assert.match(s.text, /2025/);
  // Robbery points the other way (303 against 176), and Catalan formats numbers its own way.
  const ca = duelShare(seed(), "ca", CAT, NYC, "rob")!;
  assert.match(ca.text, /1,7× més alt a Catalunya/);
  assert.equal(ca.card.chips[0].grade, "B");
});

test("a grade C duel says the figures are not comparable and draws outlines", () => {
  const data = seed();
  const tot: Observation = {
    measure: "tot",
    period: { year: 2025, kind: "calendar", end: "2025-12-31" },
    count: 400000,
    population: 8580000,
    rate: 46.6,
    sourceId: "us-nypd-complaints",
    family: "us-nypd",
    provisional: false,
    flags: [],
    caveats: [],
  };
  data.observations.set(NYC, [...data.observations.get(NYC)!, tot]);
  data.measures = data.measures.map((m) => (m.id === "tot" ? { ...m, core: true } : m));
  const s = duelShare(data, "en", CAT, NYC, "tot")!;
  assert.match(s.text, /not comparable/);
  assert.doesNotMatch(s.text, /higher/);
  assert.equal(s.card.kind === "bars" && s.card.outline, true);
  assert.equal(s.card.chips[0].grade, "C");
  assert.equal(s.card.note, read("caveats/tot-not-comparable.json").short.en);
});

test("Who cards need the same basis on both sides and print it", () => {
  const data = seed();
  const prison: Factor = {
    stage: "prison",
    year: 2024,
    basis: "nationality",
    group: "foreign",
    numerator: { count: 4454, total: 8594, unit: "people", unknownShare: 0, includesNonResidents: true },
    denominators: [{ basis: "nationality", share: 0.1874, count: null, total: null, year: 2025, sourceId: "es-ine-ecp" }],
    sourceId: "es-idescat-prison",
    caveats: ["who-not-adjusted"],
  };
  // Arrests by nationality against residents by birthplace: mixed basis, so it never headlines,
  // even though it is the later year and arrests come first.
  const mixed: Factor = {
    ...prison,
    stage: "arrests",
    year: 2030,
    denominators: [{ basis: "birth", share: 0.25, count: null, total: null, year: 2030, sourceId: "es-ine-ecp" }],
  };
  data.factors.set(CAT, [mixed, prison]);
  const s = whoShare(data, "en", CAT)!;
  // 4,454 of 8,594 is 51.8%, against 18.7% of residents.
  assert.match(s.text, /51\.8% of the prison population, 18\.7% of residents/);
  assert.ok(s.card.chips.some((c) => c.text === "Same basis: nationality"));

  assert.equal(pickWhoFactor([mixed]), null);
  data.factors.set(CAT, [mixed]);
  assert.equal(whoShare(data, "en", CAT), null);
});

test("every share text fits a post with its link, and every image stays under 60 KB at 1200×630", () => {
  const shares = allShares(seed());
  assert.ok(shares.length > 0);
  for (const s of shares) assert.ok(s.text.length + 24 <= 280, `${s.image}: ${s.text.length} characters`);
  assert.equal(new Set(shares.map((s) => s.image)).size, shares.length, "image paths are unique");
  // Rendering all of them takes minutes (the build does it); the longest text of each card type stands in.
  // home, region, who, scorecard (compare/<pair>.png) or duel (compare/<pair>/<measure>.png).
  const kind = (s: (typeof shares)[number]) => {
    const parts = s.image.split("/");
    return `${parts[3]}:${parts.length}`;
  };
  const sample = new Map<string, (typeof shares)[number]>();
  for (const s of shares) {
    const prev = sample.get(kind(s));
    if (!prev || JSON.stringify(s.card).length > JSON.stringify(prev.card).length) sample.set(kind(s), s);
  }
  for (const s of sample.values()) {
    const png = renderPng(s.card);
    assert.ok(png.length < 60 * 1024, `${s.image}: ${png.length} bytes`);
    assert.equal(png.readUInt32BE(16), 1200);
    assert.equal(png.readUInt32BE(20), 630);
  }
});

test("wrap keeps every line inside the width and marks a cut", () => {
  const long = "Robatoris amb violència i intimidació registrats a la província de Barcelona durant tot l'any";
  const lines = wrap(long, 400, 30, 700, 2);
  assert.equal(lines.length, 2);
  for (const l of lines) assert.ok(textWidth(l, 30, 700) <= 400, l);
  assert.ok(lines[1].endsWith("…"));
  assert.ok(textWidth("WWW", 30, 700) > textWidth("iii", 30, 700));
});
