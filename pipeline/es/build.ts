// Builds every Spanish file under src/data/ (regions, observations, factors with the es- prefix) from
// the raw files in data/spain/raw/. Sources and caveats are hand-written in src/data/{sources,caveats}/.
// Run: node pipeline/es/build.ts
import { existsSync, readFileSync } from "node:fs";
import type { Observation, Region } from "../../src/lib/types.ts";
import { buildFactors } from "./factors.ts";
import { kebab, writeJson } from "./lib.ts";
import {
  balanceMunicipalities,
  balanceObservations,
  districtResidents,
  mossosBarcelona,
  mossosExtra,
  municipalityMatcher,
  observationsFromCounts,
  padron,
  years,
  type BalancePlace,
} from "./recorded.ts";

const pad = padron();
const popSeries = (code: string) => new Map(years.flatMap((y) => (pad.get(code)?.has(y) ? [[y, pad.get(code)!.get(y)!]] : [])));
const catalonia = new Map(years.map((y) => [y, ["08", "17", "25", "43"].reduce((s, c) => s + pad.get(c)!.get(y)!, 0)]));

const regions: Region[] = [];
const populationOf = new Map<string, Map<number, number>>();
const same = (s: string) => ({ ca: s, es: s, en: s });
function region(r: Omit<Region, "population" | "featureId">, population: Map<number, number>, sourceId: string) {
  regions.push({
    ...r,
    population: [...population].map(([year, value]) => ({ year, value, sourceId })),
    featureId: r.id,
  });
  populationOf.set(r.id, population);
}

// Home regions. Every home region has a map (WP5 draws Barcelona province as an outline with its towns).
region(
  {
    id: "es-catalonia",
    tier: "L",
    role: "home",
    parent: null,
    country: "ES",
    name: { ca: "Catalunya", es: "Cataluña", en: "Catalonia" },
    slug: { ca: "catalunya", es: "cataluna", en: "catalonia" },
    map: "es-catalonia",
  },
  catalonia,
  "es-ine-padron",
);

const provinces = [
  { code: "08", key: "barcelona", name: "Barcelona" },
  { code: "17", key: "girona", name: "Girona" },
  { code: "25", key: "lleida", name: "Lleida" },
  { code: "43", key: "tarragona", name: "Tarragona" },
];
for (const p of provinces) {
  const home = p.key === "barcelona";
  region(
    {
      id: `es-${p.key}-province`,
      tier: home ? "M" : "none",
      role: home ? "home" : "part",
      parent: "es-catalonia",
      country: "ES",
      name: { ca: `Província de ${p.name}`, es: `Provincia de ${p.name}`, en: `${p.name} province` },
      slug: { ca: `provincia-de-${p.key}`, es: `provincia-de-${p.key}`, en: `${p.key}-province` },
      map: home ? "es-barcelona-province" : null,
    },
    popSeries(p.code),
    "es-ine-padron",
  );
}

// Municipalities over 20,000 residents: the towers on the Catalonia map. Barcelona is the home city.
// Balance names put the article last ("Masnou (El)"); the site uses the usual order ("El Masnou").
const displayName = (name: string) => name.replace(/^(.*) \((L'|El|La|Els|Les)\)$/, (_, rest, art) => (art === "L'" ? `L'${rest}` : `${art} ${rest}`));
const municipalities = balanceMunicipalities();
const municipalityId = new Map<string, string>();
for (const m of municipalities) {
  const name = displayName(m.name);
  const isBarcelona = m.code === "08019";
  const province = provinces.find((p) => p.code === m.code.slice(0, 2))!;
  // Ids follow WP5's map features: the article first and the apostrophe as a hyphen (es-l-hospitalet-de-llobregat).
  const slug = kebab(name);
  municipalityId.set(m.code, isBarcelona ? "es-barcelona" : `es-${slug}`);
  region(
    {
      id: municipalityId.get(m.code)!,
      tier: isBarcelona ? "S" : "none",
      role: isBarcelona ? "home" : "part",
      parent: `es-${province.key}-province`,
      country: "ES",
      name: same(name),
      slug: same(slug),
      map: isBarcelona ? "es-barcelona" : null,
    },
    popSeries(m.code),
    "es-ine-padron",
  );
}

// Barcelona's ten districts, with residents from the Ajuntament's register.
const districts = [
  "Ciutat Vella",
  "Eixample",
  "Sants-Montjuïc",
  "Les Corts",
  "Sarrià-Sant Gervasi",
  "Gràcia",
  "Horta-Guinardó",
  "Nou Barris",
  "Sant Andreu",
  "Sant Martí",
].map((name, i) => ({ code: i + 1, name, id: `es-barcelona-${kebab(name)}` }));
const bcnResidents = districtResidents();
for (const d of districts) {
  region(
    {
      id: d.id,
      tier: "none",
      role: "part",
      parent: "es-barcelona",
      country: "ES",
      name: same(d.name),
      slug: same(kebab(d.name)),
      map: null,
    },
    new Map(years.map((y) => [y, bcnResidents.get(d.code)!.get(y)!])),
    "es-bcn-padro",
  );
}

// Recorded crime.
const places: BalancePlace[] = [
  { id: "es-catalonia", level: "ccaa", match: (g) => g === "CATALUÑA" },
  ...provinces.map((p): BalancePlace => ({ id: `es-${p.key}-province`, level: "provincias", match: (g) => g === p.name })),
  ...municipalities.map(
    (m): BalancePlace => ({ id: municipalityId.get(m.code)!, level: "municipios", match: municipalityMatcher(m.code, m.name) }),
  ),
];
const observations = balanceObservations(places, (id) => populationOf.get(id)!);

const mossos = mossosBarcelona(districts);
for (const id of ["es-barcelona", ...districts.map((d) => d.id)]) {
  observations.set(id, [
    ...(observations.get(id) ?? []),
    ...observationsFromCounts(mossos.counts.get(id)!, populationOf.get(id)!, { sourceId: "es-mossos-offences", family: "es-mossos" }, mossosExtra),
  ]);
}

// Eurostat rows for Catalonia and Barcelona province, handed over by WP4 and copied unchanged.
// Accepts { "<regionId>": Observation[] } or a list of observations that each carry a regionId.
const eurostatFile = new URL("../eu/out/es-eurostat.json", import.meta.url);
if (existsSync(eurostatFile)) {
  const handoff = JSON.parse(readFileSync(eurostatFile, "utf8")) as
    | Record<string, Observation[]>
    | (Observation & { regionId: string })[];
  const rows: [string, Observation][] = Array.isArray(handoff)
    ? handoff.map(({ regionId, ...o }) => [regionId, o])
    : Object.entries(handoff).flatMap(([id, list]) => list.map((o): [string, Observation] => [id, o]));
  for (const [id, o] of rows) {
    if (!observations.has(id)) throw new Error(`Eurostat hand-off names an unknown region: ${id}`);
    observations.get(id)!.push(o);
  }
  console.log(`merged ${rows.length} Eurostat rows`);
} else {
  console.log("no Eurostat hand-off yet (pipeline/eu/out/es-eurostat.json); skipped");
}

const measureOrder = ["hom", "rob", "bur", "the", "veh", "asl", "tot"];
const familyOrder = (f: string) => (f === "es-balance" ? 0 : f === "es-mossos" ? 1 : 2);
for (const [id, list] of observations) {
  list.sort(
    (a, b) =>
      familyOrder(a.family) - familyOrder(b.family) ||
      a.family.localeCompare(b.family) ||
      measureOrder.indexOf(a.measure) - measureOrder.indexOf(b.measure) ||
      a.period.year - b.period.year,
  );
  writeJson(`observations/${id}.json`, list);
}
for (const r of regions) writeJson(`regions/${r.id}.json`, r);
for (const [id, list] of buildFactors()) writeJson(`factors/${id}.json`, list);

console.log(`${regions.length} regions, ${[...observations.values()].reduce((s, l) => s + l.length, 0)} observations`);
console.log(`Barcelona offences the Mossos assign to no district: ${[...mossos.unassigned].map(([y, n]) => `${y} ${n}`).join(", ")}`);

// The design document quotes these figures; the pipeline fails if they stop reproducing.
const rate = (id: string, family: string, measure: string, year: number) =>
  observations.get(id)!.find((o) => o.family === family && o.measure === measure && o.period.year === year)!.rate;
const foreignShare = (stage: string, year: number) => {
  const f = buildFactors().get("es-catalonia")!.find((x) => x.stage === stage && x.year === year && x.group === "foreign")!;
  return [Math.round((f.numerator!.count / f.numerator!.total) * 100), Math.round(f.denominators[0].share * 1000) / 10];
};
const expected: [string, unknown, unknown][] = [
  ["Barcelona robbery 2025, Balance", Math.round(rate("es-barcelona", "es-balance", "rob", 2025)), 730],
  ["Barcelona robbery 2025, Mossos", Math.round(rate("es-barcelona", "es-mossos", "rob", 2025)), 737],
  ["Catalonia homicide 2025", rate("es-catalonia", "es-balance", "hom", 2025), 0.71],
  ["Catalonia robbery 2025", rate("es-catalonia", "es-balance", "rob", 2025), 303.1],
  ["Catalan towers", municipalities.length, 70],
  ["Foreign share of arrests 2025 and residents", foreignShare("arrests", 2025), [53, 18.7]],
  ["Foreign share of convictions 2025", foreignShare("convictions", 2025)[0], 43],
  ["Foreign share of prisoners 2024", foreignShare("prison", 2024)[0], 52],
];
for (const [what, got, want] of expected)
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: got ${JSON.stringify(got)}, design says ${JSON.stringify(want)}`);
console.log("design figures reproduce");
