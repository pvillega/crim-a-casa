// Who pages: the split of Spanish nationals and foreign nationals at each justice stage, on the
// nationality basis, for Catalonia and its four provinces. Arrests (Ministry of the Interior), convictions
// (INE) and prison (Idescat, Catalonia only), against residents by nationality (INE Estadística Continua
// de Población; Idescat for single countries) and by country of birth.
//
// A split is the entries sharing stage, year, basis, measure and unit. `nationals` and `foreign` add up
// to the total less the unknown share; continents have parent `foreign`, countries their continent.
import type { Factor, MeasureId } from "../../src/lib/types.ts";
import { int, readRaw, round, semicolonRows } from "./lib.ts";

const firstYear = 2016;
const share = (n: number, total: number) => round(n / total, 4);
type Denominator = Factor["denominators"][number];
type Numerator = NonNullable<Factor["numerator"]>;
// Each place's codes: INE geography label, Ministry geography label, Idescat file key.
const places = {
  "es-catalonia": { ine: "09 Cataluña", mir: "CATALUÑA", idescat: "catalunya" },
  "es-barcelona-province": { ine: "08 Barcelona", mir: "Barcelona", idescat: "barcelona" },
  "es-girona-province": { ine: "17 Girona", mir: "Girona", idescat: "girona" },
  "es-lleida-province": { ine: "25 Lleida", mir: "Lleida", idescat: "lleida" },
  "es-tarragona-province": { ine: "43 Tarragona", mir: "Tarragona", idescat: "tarragona" },
} as const;
type Place = keyof typeof places;
const placeIds = Object.keys(places) as Place[];
const isProvince = (place: Place) => place !== "es-catalonia";

const continents = ["africa", "americas", "asia", "europe", "oceania", "other"] as const;
type Continent = (typeof continents)[number];

// Resident groups by nationality in the INE tables. Europe is the EU plus the rest of Europe, under
// the UE28 labels before 2020 and the UE27_2020 labels after.
const ecpGroups: Record<string, string[][]> = {
  nationals: [["Española"]],
  foreign: [["Extranjera"]],
  africa: [["De Africa"]],
  americas: [["De América del Norte", "De Centro América y Caribe", "De Sudamérica"]],
  asia: [["De Asia"]],
  europe: [
    ["País de la UE27_2020 sin España", "País de Europa menos UE27_2020"],
    ["País de la UE28 sin España", "País de Europa menos UE28"],
  ],
  oceania: [["De Oceanía"]],
  other: [["Apátridas"]],
};

type Pop = { total: number; byNationality: Map<string, number>; bornAbroad: number | null; bornInSpain: number | null };

/** Residents on 1 January by nationality group and country of birth, per place and year. */
function residents(): Map<Place, Map<number, Pop>> {
  const out = new Map<Place, Map<number, Pop>>(placeIds.map((p) => [p, new Map()]));
  const geoOf = (g: string): Place | null => placeIds.find((p) => places[p].ine === g) ?? null;
  const at = (place: Place, year: number) => {
    const byYear = out.get(place)!;
    if (!byYear.has(year)) byYear.set(year, { total: 0, byNationality: new Map(), bornAbroad: null, bornInSpain: null });
    return byYear.get(year)!;
  };
  const jan = (p: string) => Number(/^1 de enero de (\d{4})$/.exec(p)?.[1] ?? 0);
  for (const file of [
    "population_nationality/ine_ecp_t77019_ccaa_nacionalidad_edad_sexo.csv.gz",
    "population_nationality/ine_ecp_t77023_provincias_nacionalidad_edad_sexo.csv.gz",
  ]) {
    for (const [geo, age, nat, sex, period, value] of semicolonRows(file)) {
      const place = geoOf(geo);
      const year = jan(period);
      const n = int(value);
      if (!place || age !== "Todas las edades" || sex !== "Total" || year < firstYear || n === null) continue;
      const pop = at(place, year);
      if (nat === "Total") pop.total = n;
      else pop.byNationality.set(nat, n);
    }
  }
  for (const file of [
    "population_nationality/ine_ecp_t79277_ccaa_nacionalidad_pais_nacimiento.csv.gz",
    "population_nationality/ine_ecp_t79278_provincias_nacionalidad_pais_nacimiento.csv.gz",
  ]) {
    for (const [geo, sex, nat, birth, period, value] of semicolonRows(file)) {
      const place = geoOf(geo);
      const year = jan(period);
      const n = int(value);
      if (!place || sex !== "Total" || nat !== "Total" || year < firstYear || n === null) continue;
      if (birth === "Extranjero") at(place, year).bornAbroad = n;
      if (birth === "España") at(place, year).bornInSpain = n;
    }
  }
  return out;
}

/**
 * Foreign residents by country (Idescat, 1 January), keyed by Idescat's Catalan name. Idescat publishes
 * no provincial figures for 2024, so those years have no file.
 */
function idescatCountries(place: Place, year: number): Map<string, number> | null {
  let text: string;
  try {
    text = readRaw(`population_nationality/idescat_poblacio_estrangera_per_pais_${places[place].idescat}_${year}.csv`, "latin1");
  } catch {
    return null;
  }
  const result = new Map<string, number>();
  for (const line of text.split(/\r?\n/)) {
    const [name, , , total] = line.split(";");
    const n = int(total);
    if (name && n !== null) result.set(name, n);
  }
  return result;
}

// Ministry nationality labels (arrests) -> ISO 3166-1 alpha-2 code, continent, and Idescat's name.
const mirCountries: [string, string, Continent, string][] = [
  ["Marruecos", "ma", "africa", "Marroc, el"],
  ["Argelia", "dz", "africa", "Algèria"],
  ["Senegal", "sn", "africa", "Senegal"],
  ["Nigeria", "ng", "africa", "Nigèria"],
  ["Guinea Ecuatorial", "gq", "africa", "Guinea Equatorial"],
  ["Ghana", "gh", "africa", "Ghana"],
  ["Mali", "ml", "africa", "Mali"],
  ["Camerún", "cm", "africa", "Camerun"],
  ["Gambia", "gm", "africa", "Gàmbia"],
  ["Guinea Bisau", "gw", "africa", "Guinea Bissau"],
  ["Ecuador", "ec", "americas", "Equador"],
  ["Colombia", "co", "americas", "Colòmbia"],
  ["Rep. Dominicana", "do", "americas", "República Dominicana"],
  ["Bolivia", "bo", "americas", "Bolívia"],
  ["Perú", "pe", "americas", "Perú"],
  ["Argentina", "ar", "americas", "Argentina"],
  ["Brasil", "br", "americas", "Brasil"],
  ["Cuba", "cu", "americas", "Cuba"],
  ["Venezuela", "ve", "americas", "Veneçuela"],
  ["Paraguay", "py", "americas", "Paraguai"],
  ["Chile", "cl", "americas", "Xile"],
  ["Uruguay", "uy", "americas", "Uruguai"],
  ["China", "cn", "asia", "Xina"],
  ["Paquistán", "pk", "asia", "Pakistan"],
  ["India", "in", "asia", "Índia"],
  ["Bangladesh", "bd", "asia", "Bangladesh"],
  ["Irán", "ir", "asia", "Iran"],
  ["Filipinas", "ph", "asia", "Filipines"],
  ["Rumanía", "ro", "europe", "Romania"],
  ["Bulgaría", "bg", "europe", "Bulgària"],
  ["Reino Unido", "gb", "europe", "Regne Unit"],
  ["Portugal", "pt", "europe", "Portugal"],
  ["Francia", "fr", "europe", "França"],
  ["Italia", "it", "europe", "Itàlia"],
  ["Alemania", "de", "europe", "Alemanya"],
  ["Polonia", "pl", "europe", "Polònia"],
  ["Ucrania", "ua", "europe", "Ucraïna"],
  ["Rusia", "ru", "europe", "Rússia"],
  ["Lituania", "lt", "europe", "Lituània"],
  ["Holanda", "nl", "europe", "Països Baixos"],
  ["Bélgica", "be", "europe", "Bèlgica"],
];
const mirContinents: Record<string, Continent> = {
  "1.-CONTINENTE AFRICANO": "africa",
  "2.-CONTINENTE AMERICANO": "americas",
  "3.-CONTINENTE ASIÁTICO": "asia",
  "4.-CONTINENTE EUROPEO": "europe",
  "5.-OCEANÍA": "oceania",
  "6.-OTROS": "other",
};
const parentOf = (group: string): string | undefined =>
  group === "nationals" || group === "foreign" ? undefined : (continents as readonly string[]).includes(group) ? "foreign" : mirCountries.find((c) => c[1] === group)?.[2];

/** Residents for a group: by nationality always; by country of birth for nationals and all foreign. */
function denominators(pop: Pop | undefined, group: string, year: number, countryCount?: number): Denominator[] {
  if (!pop || !pop.total) return [];
  const list: Denominator[] = [];
  const count =
    countryCount ??
    ecpGroups[group]
      ?.map((labels) => labels.reduce((s, l) => s + (pop.byNationality.get(l) ?? NaN), 0))
      .find(Number.isFinite);
  if (count !== undefined)
    list.push({ basis: "nationality", share: share(count, pop.total), count, total: pop.total, year, sourceId: countryCount !== undefined ? "es-idescat-foreign" : "es-ine-ecp" });
  const born = group === "foreign" ? pop.bornAbroad : group === "nationals" ? pop.bornInSpain : null;
  if (born !== null) list.push({ basis: "birth", share: share(born, pop.total), count: born, total: pop.total, year, sourceId: "es-ine-ecp" });
  return list;
}

function factor(
  stage: Factor["stage"],
  year: number,
  group: string,
  numerator: Numerator,
  denoms: Denominator[],
  sourceId: string,
  caveats: string[],
  measure?: MeasureId,
): Factor {
  const parent = parentOf(group);
  return {
    stage,
    year,
    basis: "nationality",
    group,
    ...(parent ? { parent } : {}),
    ...(measure ? { measure } : {}),
    numerator,
    denominators: denoms,
    sourceId,
    caveats,
  } as Factor;
}

// Shared caveats come from the WP0 schema change; the es- ones are written in src/data/caveats/.
const shared = ["who-split-not-crimes", "who-visitors-not-separated", "who-naturalised-count-as-nationals", "who-not-adjusted"];
const arrestCaveats = ["es-mossos-solved", "es-arrests-events", "es-who-non-residents", ...shared];
const convictionCaveats = ["es-convictions-court", "es-who-non-residents", ...shared];
const prisonCaveats = ["es-prison-stock", ...shared];

// Arrest series labels for each core measure (03001 totals, 03005 foreign nationals).
const arrestMeasures: [MeasureId, string][] = [
  ["hom", "1.1.1.-Homicidios dolosos/asesinatos consumados"],
  ["rob", "5.3.-Robos con violencia o intimidación"],
  ["bur", "5.2.2.-Robos con fuerza en viviendas"],
  ["the", "5.1.-Hurtos"],
  ["veh", "5.4.-Sustracción de vehículos"],
  ["asl", "1.2.-Lesiones"],
];
const allOffences = "TOTAL INFRACCIONES PENALES";

/**
 * Arrests and people investigated (Ministry of the Interior annual series). Mossos d'Esquadra records
 * enter these series only in 2020, so earlier years are left out.
 */
function arrests(place: Place, pops: Map<number, Pop>): Factor[] {
  const geo = places[place].mir;
  const [all, foreign, byNat] = isProvince(place) ? ["03002", "03006", "03008"] : ["03001", "03005", "03007"];
  const labels = new Map<string, MeasureId | "all">([[allOffences, "all"], ...arrestMeasures.map(([m, l]) => [l, m] as [string, MeasureId])]);
  const totals = new Map<string, number>(); // `${measure}:${year}`
  const foreigners = new Map<string, number>();
  for (const [g, label, year, value] of semicolonRows(`mir_series/${all}.csv.gz`)) {
    const m = labels.get(label);
    if (g === geo && m && int(value) !== null) totals.set(`${m}:${year}`, int(value)!);
  }
  for (const [g, label, sex, year, value] of semicolonRows(`mir_series/${foreign}.csv.gz`)) {
    const m = labels.get(label);
    if (g === geo && m && sex === "Ambos sexos" && int(value) !== null) foreigners.set(`${m}:${year}`, int(value)!);
  }
  const groups = new Map<number, Map<string, number>>(); // all offences, foreign groups by year
  const countryOf = new Map(mirCountries.map((c) => [c[0], c[1]]));
  for (const [g, label, sex, year, value] of semicolonRows(`mir_series/${byNat}.csv.gz`)) {
    if (g !== geo || sex !== "Ambos sexos") continue;
    const group = mirContinents[label] ?? countryOf.get(label.replace(/^\d\.\d{2}\.-/, ""));
    const n = int(value);
    if (!group || n === null) continue;
    const y = Number(year);
    if (!groups.has(y)) groups.set(y, new Map());
    groups.get(y)!.set(group, n);
  }

  const list: Factor[] = [];
  for (let year = 2020; year <= 2025; year++) {
    const pop = pops.get(year);
    for (const m of ["all", ...arrestMeasures.map(([id]) => id)] as const) {
      const total = totals.get(`${m}:${year}`);
      const foreign = foreigners.get(`${m}:${year}`);
      if (!total || foreign === undefined) continue;
      const measure = m === "all" ? undefined : m;
      const num = (count: number): Numerator => ({ count, total, unit: "events", unknownShare: 0, includesNonResidents: true });
      list.push(factor("arrests", year, "nationals", num(total - foreign), denominators(pop, "nationals", year), "es-mir-arrests", arrestCaveats, measure));
      list.push(factor("arrests", year, "foreign", num(foreign), denominators(pop, "foreign", year), "es-mir-arrests", arrestCaveats, measure));
      if (measure) continue;
      const byGroup = groups.get(year)!;
      const continentSum = continents.reduce((s, c) => s + (byGroup.get(c) ?? 0), 0);
      if (continentSum !== foreign) throw new Error(`${place} ${year}: continents ${continentSum} != foreign ${foreign}`);
      const countries = idescatCountries(place, year);
      for (const [group, count] of byGroup) {
        const country = mirCountries.find((c) => c[1] === group);
        const countryCount = country ? countries?.get(country[3]) : undefined;
        if (country && countryCount === undefined) continue; // no residents by country that year
        list.push(factor("arrests", year, group, num(count), denominators(pop, group, year, countryCount), "es-mir-arrests", arrestCaveats));
      }
    }
  }
  return list;
}

/** Adults convicted (INE), by place of conviction: people by nationality, and offences by continent. */
function convictions(place: Place, pops: Map<number, Pop>): Factor[] {
  const list: Factor[] = [];
  const [peopleFile, geo] = [isProvince(place) ? "t25708" : "t25704", places[place].ine];
  const people = new Map<number, Record<string, number>>();
  for (const [g, sex, nat, year, value] of semicolonRows(`ine_condenados/ine_cona_conm_${peopleFile}.csv`)) {
    if (g !== geo || sex !== "Total" || int(value) === null) continue;
    const y = Number(year);
    people.set(y, { ...people.get(y), [nat]: int(value)! });
  }
  for (const [year, row] of [...people].sort((a, b) => a[0] - b[0])) {
    if (year < firstYear) continue;
    const unknownShare = share(row.Total - row["Española"] - row.Extranjera, row.Total);
    const num = (count: number): Numerator => ({ count, total: row.Total, unit: "people", unknownShare, includesNonResidents: true });
    for (const [group, label] of [["nationals", "Española"], ["foreign", "Extranjera"]])
      list.push(factor("convictions", year, group, num(row[label]), denominators(pops.get(year), group, year), "es-ine-convictions", convictionCaveats));
  }

  // Offences by nationality group, by province; Catalonia is the sum of its four provinces.
  const provinces: string[] = isProvince(place) ? [geo] : placeIds.filter(isProvince).map((p) => places[p].ine);
  const offences = new Map<number, Map<string, number>>();
  for (const [g, nat, year, value] of semicolonRows("ine_condenados/ine_cona_conm_t76641.csv")) {
    const n = int(value);
    if (!provinces.includes(g) || n === null) continue;
    const y = Number(year);
    if (!offences.has(y)) offences.set(y, new Map());
    offences.get(y)!.set(nat, (offences.get(y)!.get(nat) ?? 0) + n);
  }
  const groupLabels: Record<string, string[][]> = {
    africa: [["De Africa"]],
    americas: [["De América"]],
    asia: [["De Asia"]],
    europe: [
      ["País de la UE27_2020 sin España", "País de Europa menos UE27_2020"],
      ["País de la UE28 sin España", "País de Europa menos UE28"],
    ],
    oceania: [["De Oceanía"]],
  };
  for (const [year, row] of [...offences].sort((a, b) => a[0] - b[0])) {
    const total = row.get("Total");
    const nationals = row.get("Española");
    if (year < firstYear || !total || nationals === undefined) continue;
    const counts = Object.entries(groupLabels).map(
      ([group, alternatives]) => [group, alternatives.map((ls) => ls.reduce((s, l) => s + (row.get(l) ?? NaN), 0)).find(Number.isFinite)] as const,
    );
    if (counts.some(([, n]) => n === undefined)) continue;
    const foreign = counts.reduce((s, [, n]) => s + n!, 0);
    const unknownShare = share(Math.max(0, total - nationals - foreign), total);
    const num = (count: number): Numerator => ({ count, total, unit: "offences", unknownShare, includesNonResidents: true });
    const pop = pops.get(year);
    list.push(factor("convictions", year, "nationals", num(nationals), denominators(pop, "nationals", year), "es-ine-convictions", convictionCaveats));
    list.push(factor("convictions", year, "foreign", num(foreign), denominators(pop, "foreign", year), "es-ine-convictions", convictionCaveats));
    for (const [group, n] of counts) list.push(factor("convictions", year, group, num(n!), denominators(pop, group, year), "es-ine-convictions", convictionCaveats));
  }
  return list;
}

/**
 * People in Catalan prisons on 31 December (Idescat), compared with residents on the next 1 January.
 * Idescat's regions map to continents: Maghreb and Africa to Africa, Middle East and Asia to Asia,
 * stateless people to other.
 */
function prison(pops: Map<number, Pop>): Factor[] {
  const lines = readRaw("prisons/idescat_poblacio_penitenciaria_nacionalitat_aec15859.csv").split(/\r?\n/);
  const header = lines.find((l) => l.startsWith(";Nacionalitat espanyola"))!.split(";");
  const col = (name: string) => header.indexOf(name);
  const groups: Record<string, string[]> = {
    nationals: ["Nacionalitat espanyola"],
    foreign: ["Nacionalitat estrangera"],
    africa: ["Magrib", "Àfrica"],
    americas: ["Amèrica Central i del Sud", "Amèrica del Nord"],
    asia: ["Pròxim Orient", "Àsia"],
    europe: ["Unió Europea", "Resta d'Europa"],
    oceania: ["Oceania"],
    other: ["Apàtrida"],
  };
  for (const names of Object.values(groups)) for (const n of names) if (col(n) < 0) throw new Error(`prison column ${n}`);
  const list: Factor[] = [];
  for (const line of lines) {
    const cells = line.split(";");
    const year = Number(cells[0]);
    if (!/^\d{4}$/.test(cells[0]) || year < firstYear) continue;
    const total = int(cells[col("Total")])!;
    const unknownShare = share(total - int(cells[col("Nacionalitat espanyola")])! - int(cells[col("Nacionalitat estrangera")])!, total);
    for (const [group, names] of Object.entries(groups)) {
      const count = names.reduce((s, n) => s + (int(cells[col(n)]) ?? NaN), 0);
      if (!Number.isFinite(count)) continue;
      list.push(
        factor(
          "prison",
          year,
          group,
          { count, total, unit: "people", unknownShare, includesNonResidents: true },
          denominators(pops.get(year + 1), group, year + 1),
          "es-idescat-prison",
          prisonCaveats,
        ),
      );
    }
  }
  return list;
}

const groupRank = (g: string) => (g === "nationals" ? 0 : g === "foreign" ? 1 : (continents as readonly string[]).includes(g) ? 2 + continents.indexOf(g as Continent) : 10);
const measureRank = (m?: string) => (m ? 1 + arrestMeasures.findIndex(([id]) => id === m) : 0);
const stageRank = (s: string) => ["arrests", "convictions", "prison"].indexOf(s);
const sorted = (list: Factor[]) =>
  list.sort(
    (a, b) =>
      stageRank(a.stage) - stageRank(b.stage) ||
      a.year - b.year ||
      (a.numerator?.unit ?? "").localeCompare(b.numerator?.unit ?? "") ||
      measureRank((a as { measure?: string }).measure) - measureRank((b as { measure?: string }).measure) ||
      groupRank(a.group) - groupRank(b.group) ||
      (b.numerator?.count ?? 0) - (a.numerator?.count ?? 0),
  );

export function buildFactors(): Map<string, Factor[]> {
  const pops = residents();
  return new Map<string, Factor[]>(
    placeIds.map((place) => {
      const pop = pops.get(place)!;
      const list = [...arrests(place, pop), ...convictions(place, pop), ...(isProvince(place) ? [] : prison(pop))];
      return [place, sorted(list)];
    }),
  );
}
