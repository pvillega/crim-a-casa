// Builds every Spanish file under src/data/ (regions, observations, factors with the es- prefix) from
// the raw files in data/spain/raw/. Sources and caveats are hand-written in src/data/{sources,caveats}/.
// Run: node pipeline/es/build.ts
import { existsSync, readFileSync } from "node:fs";
import type { Observation, Region } from "../../src/lib/types.ts";
import type { Locale } from "../../src/i18n.ts";
import { formatShare } from "../../src/lib/format.ts";
import { buildFactors } from "./factors.ts";
import { kebab, writeJson } from "./lib.ts";
import {
  balanceMunicipalities,
  balanceObservations,
  districtResidents,
  mossosBarcelona,
  mossosExtra,
  mossosSolved,
  municipalityMatcher,
  observationsFromCounts,
  padron,
  lastYear,
  townAssault,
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

// Home regions. Every home region has a map.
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
// Every province is a home region with its own map (outline and town columns), so each has a Region page.
// Only Barcelona has a size tier: the others have no region of their size abroad to pair with.
for (const p of provinces) {
  region(
    {
      id: `es-${p.key}-province`,
      tier: p.key === "barcelona" ? "M" : "none",
      role: "home",
      parent: "es-catalonia",
      country: "ES",
      name: { ca: `Província de ${p.name}`, es: `Provincia de ${p.name}`, en: `${p.name} province` },
      slug: { ca: `provincia-de-${p.key}`, es: `provincia-de-${p.key}`, en: `${p.key}-province` },
      map: `es-${p.key}-province`,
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
const factors = buildFactors();
for (const [id, list] of factors) writeJson(`factors/${id}.json`, list);

// The Who split counts people, not crimes: this caveat carries how many recorded offences were solved.
const solved = mossosSolved(lastYear);
// Whole percentages, written as the site writes them ("34 %" in Catalan and Spanish, "34%" in English).
const percent = (lang: Locale, n: number) => formatShare(lang, n / 100, 0);
writeJson("caveats/es-mossos-solved.json", {
  severity: "strong",
  short: {
    ca: `Els Mossos van resoldre el ${percent("ca", solved.all)} dels fets coneguts el ${lastYear}: la resta no té cap persona identificada.`,
    es: `Los Mossos resolvieron el ${percent("es", solved.all)} de los hechos conocidos en ${lastYear}: el resto no tiene ninguna persona identificada.`,
    en: `The Mossos solved ${percent("en", solved.all)} of recorded offences in ${lastYear}; the rest have no identified suspect.`,
  },
  long: {
    ca: `Aquesta divisió compta persones detingudes o investigades, no delictes. La majoria de fets registrats no tenen cap sospitós identificat: el ${lastYear} els Mossos d'Esquadra en van resoldre el ${percent("ca", solved.all)}, i el ${percent("ca", solved.theft)} dels furts.`,
    es: `Esta división cuenta personas detenidas o investigadas, no delitos. La mayoría de hechos registrados no tienen ningún sospechoso identificado: en ${lastYear} los Mossos d'Esquadra resolvieron el ${percent("es", solved.all)}, y el ${percent("es", solved.theft)} de los hurtos.`,
    en: `This split counts people arrested or investigated, not crimes. Most recorded offences have no identified suspect: in ${lastYear} the Mossos d'Esquadra solved ${percent("en", solved.all)} of them, and ${percent("en", solved.theft)} of thefts.`,
  },
  link: null,
});


console.log(`${regions.length} regions, ${[...observations.values()].reduce((s, l) => s + l.length, 0)} observations`);
console.log(`Barcelona offences the Mossos assign to no district: ${[...mossos.unassigned].map(([y, n]) => `${y} ${n}`).join(", ")}`);

// The design document quotes these figures; the pipeline fails if they stop reproducing.
const rate = (id: string, family: string, measure: string, year: number) =>
  observations.get(id)!.find((o) => o.family === family && o.measure === measure && o.period.year === year)!.rate;
const cat = factors.get("es-catalonia")!;
const entry = (stage: string, year: number, group: string, unit: string, measure?: string) =>
  cat.find((x) => x.stage === stage && x.year === year && x.group === group && x.numerator!.unit === unit && (x as { measure?: string }).measure === measure)!;
const pct = (stage: string, year: number, unit: string) => Math.round((entry(stage, year, "foreign", unit).numerator!.count / entry(stage, year, "foreign", unit).numerator!.total) * 100);
const arrests2025 = (group: string, measure?: string) => entry("arrests", 2025, group, "events", measure).numerator!.count;
const expected: [string, unknown, unknown][] = [
  ["Barcelona robbery 2025, Balance", Math.round(rate("es-barcelona", "es-balance", "rob", 2025)), 730],
  ["Barcelona robbery 2025, Mossos", Math.round(rate("es-barcelona", "es-mossos", "rob", 2025)), 737],
  ["Catalonia homicide 2025", rate("es-catalonia", "es-balance", "hom", 2025), 0.71],
  ["Catalonia robbery 2025", rate("es-catalonia", "es-balance", "rob", 2025), 303.1],
  ["Catalan towers", municipalities.length, 70],
  ["Foreign share of arrests 2025, convictions 2025 and prisoners 2024", [pct("arrests", 2025, "events"), pct("convictions", 2025, "people"), pct("prison", 2024, "people")], [53, 43, 52]],
  ["Foreign share of residents 2025", Math.round(entry("arrests", 2025, "foreign", "events").denominators[0].share * 1000) / 10, 18.7],
  ["Arrests 2025: total, Spanish, foreign", [entry("arrests", 2025, "foreign", "events").numerator!.total, arrests2025("nationals"), arrests2025("foreign")], [129899, 60742, 69157]],
  ["Arrests 2025 by continent", ["africa", "americas", "europe", "asia"].map((g) => arrests2025(g)), [29439, 20239, 15956, 3233]],
  ["Violent robbery arrests 2025: foreign, total", [arrests2025("foreign", "rob"), entry("arrests", 2025, "foreign", "events", "rob").numerator!.total], [2949, 4118]],
  ["Mossos solved share 2025, overall and theft", [solved.all, solved.theft], [34, 23]],
];
// The split on the map: each province's arrests for robbery and for all offences, foreign of total.
const provinceIds = provinces.map((p) => `es-${p.key}-province`);
const foreignOf = (id: string, measure?: string) => {
  const f = factors.get(id)!.find((x) => x.stage === "arrests" && x.year === 2025 && x.group === "foreign" && (x as { measure?: string }).measure === measure)!;
  return [f.numerator!.count, f.numerator!.total];
};
const top3 = factors
  .get("es-barcelona-province")!
  .filter((x) => x.stage === "arrests" && x.year === 2025 && /^[a-z]{2}$/.test(x.group) && !(x as { measure?: string }).measure)
  .sort((a, b) => b.numerator!.count - a.numerator!.count)
  .slice(0, 3)
  .map((x) => [x.group, x.numerator!.count]);
const foreignResidents = (id: string) => factors.get(id)!.find((x) => x.stage === "arrests" && x.year === 2025 && x.group === "foreign")!.denominators[0].count!;
expected.push(
  ["Province robbery arrests 2025, foreign of total", provinceIds.map((id) => foreignOf(id, "rob")), [[2493, 3382], [230, 355], [89, 129], [137, 252]]],
  ["Province arrests 2025, foreign of total", provinceIds.map((id) => foreignOf(id)), [[53370, 95936], [7788, 14433], [2869, 6529], [5130, 13001]]],
  ["Barcelona province top three countries 2025", top3, [["ma", 12332], ["dz", 6497], ["ro", 4392]]],
  ["Barcelona province robberies recorded 2025", observations.get("es-barcelona-province")!.find((o) => o.family === "es-balance" && o.measure === "rob" && o.period.year === 2025)!.count, 22034],
  ["Foreign residents 2025: Catalonia less the four provinces", foreignResidents("es-catalonia") - provinceIds.reduce((s, id) => s + foreignResidents(id), 0), 0],
);
// The breaks in the Catalan municipal assault series (see townAssault in recorded.ts).
const assault = (id: string) =>
  observations.get(id)!.filter((o) => o.family === "es-balance" && o.measure === "asl" && [2016, 2017, 2019, 2020].includes(o.period.year)).map((o) => [o.period.year, o.count, o.flags.join()]);
expected.push(
  ["Barcelona city assault with breaks", assault("es-barcelona"), [[2016, 17, ""], [2017, 3650, "series-break"], [2019, 729, "series-break"], [2020, 483, ""]]],
  ["Badalona assault with breaks", assault("es-badalona"), [[2016, 1, ""], [2017, 395, "series-break"], [2019, 107, "series-break"], [2020, 89, ""]]],
);
// From the last break on, a province's towns never add up to more assaults than the province.
for (const p of provinces)
  for (const year of years.filter((y) => y >= townAssault.breaks.at(-1)!)) {
    const count = (id: string) => observations.get(id)?.find((o) => o.family === "es-balance" && o.measure === "asl" && o.period.year === year)?.count ?? 0;
    const towns = municipalities.filter((m) => m.code.startsWith(p.code)).reduce((s, m) => s + count(municipalityId.get(m.code)!), 0);
    if (towns > count(`es-${p.key}-province`)) throw new Error(`${p.name} ${year}: towns record ${towns} assaults, the province ${count(`es-${p.key}-province`)}`);
  }
for (const [what, got, want] of expected)
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: got ${JSON.stringify(got)}, design says ${JSON.stringify(want)}`);
console.log("design figures reproduce");
