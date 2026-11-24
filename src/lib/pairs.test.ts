import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { allPairs, catalanRegions, optionsFor, orient } from "./pairs.ts";

const curated: { home: string; twin: string }[] = JSON.parse(readFileSync(new URL("../data/pairs.json", import.meta.url), "utf8"));
const key = (p: { home: string; twin: string }) => `${p.home}|${p.twin}`;

test("the Catalan regions keep the fixed order of the design", () => {
  assert.deepEqual(catalanRegions, [
    "es-catalonia",
    "es-barcelona-province",
    "es-girona-province",
    "es-lleida-province",
    "es-tarragona-province",
    "es-barcelona",
  ]);
});

test("orient: Catalan pairs follow the fixed order, and a region abroad goes second", () => {
  assert.deepEqual(orient("es-barcelona", "es-girona-province"), { home: "es-girona-province", twin: "es-barcelona", swapped: true });
  assert.deepEqual(orient("es-lleida-province", "es-tarragona-province"), {
    home: "es-lleida-province",
    twin: "es-tarragona-province",
    swapped: false,
  });
  assert.deepEqual(orient("us-new-york-city", "es-catalonia"), { home: "es-catalonia", twin: "us-new-york-city", swapped: true });
  assert.deepEqual(orient("es-barcelona", "us-bronx"), { home: "es-barcelona", twin: "us-bronx", swapped: false });
});

test("allPairs: the pairs abroad as curated, then the 15 inside Catalonia, each once and in address order", () => {
  const all = allPairs();
  assert.equal(all.length, curated.length + 15);
  assert.deepEqual(all.slice(0, curated.length), curated.map(({ home, twin }) => ({ home, twin })));
  const inside = all.slice(curated.length);
  assert.equal(new Set(inside.map(key)).size, 15);
  for (const p of inside) {
    assert.ok(catalanRegions.indexOf(p.home as never) < catalanRegions.indexOf(p.twin as never), key(p));
  }
  assert.deepEqual(inside[0], { home: "es-catalonia", twin: "es-barcelona-province" });
  assert.deepEqual(inside[14], { home: "es-tarragona-province", twin: "es-barcelona" });
  assert.equal(new Set(all.map(key)).size, all.length);
  // A curated pair written the other way round still gets its one address.
  assert.deepEqual(allPairs([{ home: "us-bronx", twin: "es-barcelona" }])[0], { home: "es-barcelona", twin: "us-bronx" });
});

test("optionsFor: regions abroad first, then the other five Catalan regions", () => {
  const cat = optionsFor("es-catalonia");
  assert.deepEqual(cat.region, catalanRegions);
  const abroad = curated.filter((p) => p.home === "es-catalonia").map((p) => p.twin);
  assert.deepEqual(cat.compare, [...abroad, ...catalanRegions.filter((id) => id !== "es-catalonia")]);

  // Barcelona city sits last in the order, yet the other five still follow it in the fixed order.
  assert.deepEqual(optionsFor("es-barcelona").compare.slice(-5), catalanRegions.slice(0, 5));

  // The smaller provinces list their eight regions abroad too, ahead of the other Catalan regions.
  assert.deepEqual(optionsFor("es-girona-province").compare, [
    "fr-haute-savoie", "fr-pyrenees-atlantiques", "fr-gard", "at-tyrol", "it-genoa", "ch-vaud", "gb-suffolk", "gb-dorset",
    ...catalanRegions.filter((id) => id !== "es-girona-province"),
  ]);
  assert.deepEqual(optionsFor("es-lleida-province").compare.slice(0, 8), [
    "fr-pyrenees-orientales", "fr-savoie", "at-vorarlberg", "at-salzburg", "it-south-tyrol", "pt-algarve", "ch-luzern", "gb-cumbria",
  ]);

  // A region abroad shows itself above the six Catalan regions and compares with its Catalan partner only.
  assert.deepEqual(optionsFor("us-new-york-city"), { region: ["us-new-york-city", ...catalanRegions], compare: ["es-catalonia"] });
});
