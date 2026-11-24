import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { allShares, duelShare, pairMeasures, whoShare, type OgData } from "./cards.ts";
import { duelMaps } from "./maps.ts";
import { renderPng } from "./svg.ts";
import { duel } from "../compare.ts";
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

test("Who cards show the split down to continent level, on the same basis, with its tags", () => {
  const data = seed();
  const f = (group: string, count: number, share: number | null, extra: Partial<Factor> = {}): Factor => ({
    stage: "arrests",
    year: 2030,
    basis: "nationality",
    group,
    numerator: { count, total: 1000, unit: "events", unknownShare: 0, includesNonResidents: true },
    denominators: share === null ? [] : [{ basis: "nationality", share, count: null, total: null, year: 2030, sourceId: "es-ine-ecp" }],
    sourceId: "es-idescat-prison",
    caveats: ["who-visitors-not-separated"],
    ...extra,
  });
  // No nationals entry: nationals are 1,000 less 600 foreign (40%) and 80% of residents. Continents leave
  // 600 - 570 = 30 events (3.0%) and 20% - 18% = 2% of residents as "other". Morocco must not appear.
  data.factors.set(CAT, [
    f("foreign", 600, 0.2),
    f("africa", 300, 0.05, { parent: "foreign" }),
    f("americas", 150, 0.06, { parent: "foreign" }),
    f("europe", 100, 0.05, { parent: "foreign" }),
    f("asia", 20, 0.02, { parent: "foreign" }),
    f("ma", 200, 0.01, { parent: "africa" }),
  ]);
  const s = whoShare(data, "en", CAT)!;
  assert.match(s.text, /Foreign nationals: 60\.0% of arrests, 20\.0% of residents/);
  assert.match(s.text, /same basis: nationality; residents and visitors not separated/);
  assert.ok(s.card.kind === "split");
  if (s.card.kind !== "split") return;
  assert.deepEqual(s.card.tags.map((t) => t.text), ["Same basis: nationality", "Counts events, not people", "Residents and visitors not separated"]);
  assert.deepEqual(s.card.legend.map((l) => l.text), [
    "Africa 30.0% · 5.0%",
    "The Americas 15.0% · 6.0%",
    "Europe 10.0% · 5.0%",
    "Asia 2.0% · 2.0%",
    "Other 3.0% · 2.0%",
  ]);
  const [stageBar, residentsBar] = s.card.bars;
  assert.equal(stageBar.left.text, "Nationals 40.0%");
  assert.equal(residentsBar.left.text, "Nationals 80.0%");
  assert.ok(!JSON.stringify(s.card).includes("Morocco"));

  // Foreign nationals against residents by birthplace only: mixed basis, so no card.
  data.factors.set(CAT, [
    { ...f("foreign", 600, null), denominators: [{ basis: "birth", share: 0.25, count: null, total: null, year: 2030, sourceId: "es-ine-ecp" }] },
  ]);
  assert.equal(whoShare(data, "en", CAT), null);

  // Residence basis: non-residents have no resident population, so they are hatched and never headline.
  const r = (group: string, count: number, share: number | null) => {
    const x = f(group, count, share);
    return { ...x, basis: "residence" as const, denominators: x.denominators.map((d) => ({ ...d, basis: "residence" as const })) };
  };
  data.factors.set(CAT, [r("nationals", 500, 0.7), r("foreign-residents", 280, 0.29), r("asylum", 22, 0.01), r("non-residents", 198, null)]);
  const ch = whoShare(data, "en", CAT)!;
  assert.match(ch.text, /Foreign residents: 28\.0% of arrests, 29\.0% of residents/);
  assert.match(ch.text, /residents and visitors separated/);
  assert.ok(ch.card.kind === "split" && ch.card.legend.some((l) => l.hatched && l.text === "Foreign non-residents 19.8%"));
});

test("duel maps share one scale, never mix sources, and credit their licences", () => {
  const data = seed();
  const side = (id: string) => ({ id, observations: data.observations.get(id) ?? [] });
  const mapsOf = (a: string, b: string, m: "rob" | "bur") => duelMaps(data, duel(side(a), side(b), m)!, m, { a, b })!;
  // Barcelona's districts only have Mossos figures, so against Vienna (another source) every district
  // takes the city's own duel rate: one level, no breakdown from a second source.
  const v = duelShare(data, "en", "es-barcelona", "at-vienna", "rob")!;
  const [bcn, vie] = mapsOf("es-barcelona", "at-vienna", "rob");
  const rates = v.card.kind === "bars" ? v.card.bars.map((b) => b.amount) : [];
  assert.equal(bcn.input.items.length, 10);
  assert.ok(bcn.input.items.every((i) => i.value === rates[0]));
  assert.equal(bcn.input.max, vie.input.max);
  assert.equal(bcn.input.plane?.value, rates[1]);
  assert.equal(vie.credit, "© OpenStreetMap contributors");
  assert.equal(mapsOf("es-barcelona", "ch-zurich", "rob")[1].credit, "Federal Office of Topography swisstopo");
  // The card draws the comparison stage and prints the same credits.
  const zh = duelShare(data, "en", "es-barcelona", "ch-zurich", "rob")!;
  assert.ok(zh.card.kind === "bars" && zh.card.stage!.credits.includes("Federal Office of Topography swisstopo"));
  assert.match(bcn.credit!, /Ajuntament de Barcelona.*CC BY 4\.0/);
  // Catalonia's provinces have Balance figures like the duel, so they keep their own rates.
  assert.ok(new Set(mapsOf(CAT, "gb-greater-london", "bur")[0].input.items.map((i) => i.value)).size > 1);
});

test("Catalan regions compare on all recorded offences too, with cards and town columns; pairs abroad do not", () => {
  const data = seed();
  const ids = (home: string, twin: string) => pairMeasures(data, home, twin).map((x) => x.m.id);
  // Both sides come from the Balance, so the total is grade A between Catalan regions.
  const inside = pairMeasures(data, "es-girona-province", "es-lleida-province");
  assert.ok(ids("es-girona-province", "es-lleida-province").includes("tot"));
  assert.equal(inside.find((x) => x.m.id === "tot")!.d.grade, "A");
  assert.ok(!ids(CAT, NYC).includes("tot"));
  const images = new Set(allShares(data).map((s) => s.image));
  assert.ok(images.has("/og/es/compare/es-girona-province-vs-es-lleida-province/tot.png"));
  assert.ok(images.has("/og/en/compare/es-barcelona-province-vs-es-barcelona.png"));
  assert.ok(!images.has(`/og/en/compare/${CAT}-vs-${NYC}/tot.png`));
  // On the duel page a province map is one area with its towns as columns, on the same scale as the other side.
  // (Share cards draw only one column per region.)
  const gd = pairMeasures(data, "es-girona-province", "es-tarragona-province").find((x) => x.m.id === "rob")!.d;
  const [a, b] = duelMaps(data, gd, "rob", { a: "", b: "" })!;
  assert.equal(a.input.items.length, 1);
  assert.ok(a.input.towers!.length >= 5 && b.input.towers!.length >= 5);
  assert.ok(a.input.towers!.every((t) => t.population > 20000));
  assert.ok(a.input.max! >= Math.max(...a.input.towers!.map((t) => t.value), ...b.input.towers!.map((t) => t.value)));
});

test("every share text fits a post with its link, and every image stays under 60 KB at 1200×630", () => {
  const shares = allShares(seed());
  assert.ok(shares.length > 0);
  for (const s of shares) assert.ok(s.text.length + 24 <= 280, `${s.image}: ${s.text.length} characters`);
  assert.equal(new Set(shares.map((s) => s.image)).size, shares.length, "image paths are unique");
  // No card prints the recorded-crime chip; Who cards keep their stage (arrests, convictions, prison).
  const recorded = new Set(["Fets registrats", "Hechos registrados", "Recorded crime"]);
  for (const s of shares) assert.ok(!s.card.chips.some((c) => recorded.has(c.text)), `${s.image} prints the recorded-crime chip`);
  assert.ok(shares.some((s) => s.image.includes("/who/") && s.card.chips.some((c) => c.text === "Arrests")));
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
