import assert from "node:assert/strict";
import { test } from "node:test";
import type { Caveat, Factor } from "../../lib/types.ts";
import {
  pickCaveats,
  rankItems,
  shareAxisMax,
  shareComparison,
  mapSplit,
  sparkSegments,
  splitComparison,
  liftFromVisual,
  type SplitFactor,
} from "./logic.ts";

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

test("a sparkline never joins the points across a series break", () => {
  // Barcelona city's assault count: 17 in 2016, then a new definition from 2017 and again from 2019.
  const { paths } = sparkSegments(
    [
      { year: 2016, value: 1 },
      { year: 2017, value: 211, seriesBreak: true },
      { year: 2018, value: 200 },
      { year: 2019, value: 42, seriesBreak: true },
      { year: 2020, value: 28 },
    ],
    100,
    40,
    0,
  );
  assert.equal(paths.length, 3);
  assert.deepEqual(paths.map((d) => d.split(" L").length), [1, 2, 2]);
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

// ---------- splitComparison ----------

const RES = 8124126;
const sf = (group: string, count: number, parent: string | null, residents: number | null, extra: Partial<SplitFactor> = {}): SplitFactor => ({
  stage: "arrests",
  year: 2025,
  basis: "nationality",
  group,
  ...(parent ? { parent } : {}),
  numerator: { count, total: 129899, unit: "events", unknownShare: null, includesNonResidents: true },
  denominators:
    residents === null ? [] : [{ basis: "nationality", share: residents / RES, count: residents, total: RES, year: 2025, sourceId: "es-ine-ecp" }],
  sourceId: "es-mir-arrests",
  caveats: [],
  ...extra,
});

// Catalonia 2025 arrests from the design, with three African countries.
const catalonia = [
  sf("nationals", 60742, null, 6601307),
  sf("foreign", 69157, null, 1522819),
  sf("africa", 29439, "foreign", 353807),
  sf("americas", 20239, "foreign", 499146),
  sf("europe", 15956, "foreign", 454624),
  sf("asia", 3233, "foreign", 213505),
  sf("other", 290, "foreign", 1737),
  sf("ma", 18332, "africa", 252843),
  sf("dz", 7268, "africa", 13691),
  sf("gq", 12, "africa", 5000),
];

test("the split puts continents in the bar, countries one level deeper, and the rest as a derived remainder", () => {
  const s = splitComparison(catalonia);
  assert.ok(s.recorded);
  assert.deepEqual(s.rows.map((r) => r.group), ["nationals", "foreign"]);
  assert.deepEqual(s.segments.map((r) => r.group), ["nationals", "africa", "americas", "europe", "asia", "other"]);
  assert.ok(Math.abs(s.segments.reduce((t, r) => t + r.share, 0) - 1) < 1e-9);
  const africa = s.rows[1].children[0];
  assert.deepEqual(africa.children.map((c) => [c.group, c.count]), [["ma", 18332], ["dz", 7268], ["gq", 12], ["other", 29439 - 18332 - 7268 - 12]]);
  const rest = africa.children[3];
  assert.equal(rest.remainder, true);
  assert.equal(rest.ratio, null);
  assert.ok(Math.abs(rest.resident! - (353807 - 252843 - 13691 - 5000) / RES) < 1e-12);
  // Foreign nationals: 53.2% of arrests against 18.7% of residents.
  assert.ok(Math.abs(s.rows[1].ratio! - 69157 / 129899 / (1522819 / RES)) < 1e-9);
  assert.equal(s.separation, "not-separated");
});

test("a ratio needs 20 cases and a group of at least 0.5% of residents", () => {
  const s = splitComparison(catalonia);
  assert.ok(s.recorded);
  const [ma, dz, gq] = s.rows[1].children[0].children;
  assert.ok(Math.abs(ma.ratio! - 18332 / 129899 / (252843 / RES)) < 1e-9);
  assert.equal(dz.ratio, null); // 5.6% of arrests, 0.17% of residents
  assert.equal(dz.why, "small");
  assert.equal(gq.ratio, null);
  assert.equal(gq.why, "few");
  // Exactly at both limits gives a ratio.
  const edge = splitComparison([sf("nationals", 129879, null, RES - 40621), sf("foreign", 20, null, 40621)]);
  assert.ok(edge.recorded && edge.rows[1].ratio !== null && 40621 / RES >= 0.005);
});

test("non-residents have no resident population: hatched, no ratio, and the split counts as separated", () => {
  const total = 92147;
  const ch = (g: string, c: number, res: number | null) =>
    sf(g, c, null, null, {
      basis: "residence",
      numerator: { count: c, total, unit: "people", unknownShare: 0, includesNonResidents: true },
      denominators: res === null ? [] : [{ basis: "residence", share: res, count: null, total: null, year: 2024, sourceId: "ch-bfs" }],
    });
  const s = splitComparison([ch("non-residents", 18215, null), ch("asylum", 5386, 0.0068), ch("nationals", 38821, 0.725), ch("foreign-residents", 29725, 0.268)]);
  assert.ok(s.recorded);
  assert.deepEqual(s.segments.map((r) => r.group), ["nationals", "foreign-residents", "asylum", "non-residents"]);
  const nonres = s.segments[3];
  assert.equal(nonres.colour, null);
  assert.equal(nonres.why, "none");
  assert.equal(s.separation, "separated");
});

test("shares leave out the unknown share, and nationals are derived when the source gives only the foreign part", () => {
  const london = sf("foreign", 35672, null, 0.233 * RES, {
    numerator: { count: 35672, total: 125770, unit: "events", unknownShare: 0.1069, includesNonResidents: true },
  });
  const s = splitComparison([london]);
  assert.ok(s.recorded);
  const known = 125770 * (1 - 0.1069);
  assert.equal(s.rows[0].group, "nationals");
  assert.equal(s.rows[0].derived, true);
  assert.ok(Math.abs(s.rows[1].share - 35672 / known) < 1e-9); // 31.8% of arrests with a recorded nationality
  assert.ok(Math.abs(s.local!.resident! - 0.767) < 1e-9);

  // London 2024 as published: the rounded unknown share leaves the two groups 5 arrests over total × (1 − unknown).
  const unk = { total: 125770, unit: "events" as const, unknownShare: 0.1069, includesNonResidents: true };
  const both = splitComparison([
    sf("nationals", 76658, null, 0.767 * RES, { numerator: { count: 76658, ...unk } }),
    sf("foreign", 35672, null, 0.233 * RES, { numerator: { count: 35672, ...unk } }),
  ]);
  assert.ok(both.recorded);
  assert.equal(both.known, 76658 + 35672);
  assert.ok(Math.abs(both.segments.reduce((t, r) => t + r.share, 0) - 1) < 1e-12);
});

test("a split without numerators is not recorded, and mixed splits or overfull children are refused", () => {
  const us = sf("non-citizen", 0, null, null, { numerator: null, sourceId: "us-nypd-arrests" });
  assert.deepEqual(splitComparison([us]), { recorded: false, sourceId: "us-nypd-arrests", caveats: [] });
  assert.throws(() => splitComparison([catalonia[0], { ...catalonia[1], year: 2024 }]));
  assert.throws(() => splitComparison([sf("foreign", 100, null, 1), sf("africa", 101, "foreign", 1)]));
  assert.throws(() => splitComparison([sf("africa", 10, "foreign", 1)]));
});

// ---------- mapSplit ----------

const rob = (group: string, count: number, residents: number, extra: Partial<SplitFactor> = {}) =>
  sf(group, count, null, residents, {
    measure: "rob",
    numerator: { count, total: 3382, unit: "events", unknownShare: null, includesNonResidents: true },
    ...extra,
  });
const province = [
  ...catalonia,
  rob("nationals", 889, 6601307),
  rob("foreign", 2493, 1522819),
  // An older year must not win over 2025.
  rob("foreign", 2000, 1522819, { year: 2024, numerator: { count: 2000, total: 3000, unit: "events", unknownShare: null, includesNonResidents: true } }),
  rob("nationals", 1000, 6601307, { year: 2024, numerator: { count: 1000, total: 3000, unit: "events", unknownShare: null, includesNonResidents: true } }),
];
const regions = [
  { id: "es-catalonia", parent: null },
  { id: "es-barcelona-province", parent: "es-catalonia" },
  { id: "es-barcelona", parent: "es-barcelona-province" },
  { id: "es-ciutat-vella", parent: "es-barcelona" },
];

test("the map uses the latest police split for the measure, with bands bottom first and the top three countries of all offences", () => {
  const m = mapSplit("es-barcelona-province", "rob", { "es-barcelona-province": province }, regions);
  assert.ok(m && m.split.recorded);
  assert.equal(m.region, "es-barcelona-province");
  assert.equal(m.measure, "rob");
  assert.equal(m.year, 2025);
  assert.deepEqual(m.bands.map((b) => b.group), ["nationals", "foreign"]);
  assert.ok(Math.abs(m.bands[1].share - 2493 / 3382) < 1e-12);
  // Countries come from the all-offences split and are shares of all its arrests.
  assert.deepEqual(m.top?.items.map((i) => [i.group, i.count]), [["ma", 18332], ["dz", 7268], ["gq", 12]]);
  assert.ok(Math.abs(m.top!.items[0].share - 18332 / 129899) < 1e-12);
  // Convictions never feed the map.
  const convictions = province.map((f) => ({ ...f, stage: "convictions" as const }));
  assert.equal(mapSplit("es-barcelona-province", "rob", { "es-barcelona-province": convictions }, regions), null);
});

test("without a split for the measure the map falls back to all offences, then walks up the parents", () => {
  const all = mapSplit("es-barcelona-province", "the", { "es-barcelona-province": province }, regions);
  assert.equal(all?.measure, null);
  assert.equal(all?.region, "es-barcelona-province");
  const up = mapSplit("es-ciutat-vella", "rob", { "es-barcelona-province": province }, regions);
  assert.equal(up?.region, "es-barcelona-province");
  assert.equal(up?.measure, "rob");
  assert.equal(mapSplit("es-ciutat-vella", "rob", {}, regions), null);
});

test("residence groups win over nationality for the bands, non-residents are flagged, and unknowns get a band", () => {
  const ch = (g: string, n: number, res: number | null) =>
    sf(g, n, null, null, {
      basis: "residence",
      numerator: { count: n, total: 1000, unit: "people", unknownShare: 0.1, includesNonResidents: true },
      denominators: res === null ? [] : [{ basis: "residence", share: res, count: null, total: null, year: 2024, sourceId: "ch-bfs" }],
    });
  const nat = sf("foreign", 500, null, 0.27 * RES, { numerator: { count: 500, total: 1000, unit: "people", unknownShare: 0, includesNonResidents: true } });
  const m = mapSplit("ch-zurich", "rob", { "ch-zurich": [nat, ch("nationals", 400, 0.7), ch("foreign-residents", 300, 0.29), ch("non-residents", 200, null)] }, []);
  assert.ok(m && m.split.recorded);
  assert.deepEqual(m.bands.map((b) => [b.group, b.noResidents]), [["nationals", false], ["foreign-residents", false], ["non-residents", true], ["unknown", false]]);
  assert.ok(Math.abs(m.bands.reduce((t, b) => t + b.share, 0) - 1) < 1e-12);
  assert.ok(Math.abs(m.bands[3].share - 0.1) < 1e-12);
  assert.equal(m.top, null);
});

test("a region whose source records no nationality returns a split that is not recorded", () => {
  const us = sf("non-citizen", 0, null, null, { numerator: null, sourceId: "us-nypd-arrests" });
  const m = mapSplit("us-new-york-city", "rob", { "us-new-york-city": [us] }, []);
  assert.equal(m?.split.recorded, false);
  assert.deepEqual(m?.bands, []);
});

test("a figure lifts sources, map credits and notes out of its visual and leaves the rest in place", () => {
  const note = (body: string) =>
    `<cc-lift data-note data-astro-cid-x><cc-popup><a class="pop-trigger" href="/m/">How</a><dialog class="pop" id="p"><div class="pop-in"><div class="pop-h"><span>How</span></div><div class="pop-b astro-y" data-pop-body>${body}</div>\n<p class="pop-more astro-y" data-pop-more><a href="/m/">Sources and method</a></p></div></dialog></cc-popup></cc-lift>`;
  const html = [
    `<div class="map"><svg></svg></div><p class="cc-credit">© OpenStreetMap contributors</p>`,
    `<cc-lift data-maps="es-catalonia"><cc-popup>credits</cc-popup></cc-lift>`,
    `<div>bars</div>`,
    note(`<p>Ratio: <b>share</b> ÷ share.</p><div><p>nested</p></div>`),
    `<cc-lift data-sources="us-nypd es-mir">x</cc-lift><cc-lift data-maps="es-catalonia us-nyc"></cc-lift>`,
  ].join("");
  const lifted = liftFromVisual(html);
  assert.equal(lifted.html, `<div class="map"><svg></svg></div><p class="cc-credit">© OpenStreetMap contributors</p><div>bars</div>`);
  assert.deepEqual(lifted.maps, ["es-catalonia", "us-nyc"]);
  assert.deepEqual(lifted.sources, ["us-nypd", "es-mir"]);
  assert.deepEqual(lifted.notes, [`<p>Ratio: <b>share</b> ÷ share.</p><div><p>nested</p></div>`]);
  assert.deepEqual(liftFromVisual("<p>plain</p>"), { html: "<p>plain</p>", sources: [], maps: [], notes: [] });
});
