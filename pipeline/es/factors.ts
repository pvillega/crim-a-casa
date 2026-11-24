// Who pages: shares of foreign nationals among arrests (Ministry of the Interior), convictions (INE)
// and prison (Idescat), against their shares of residents by nationality and by country of birth
// (INE Estadística Continua de Población; Idescat for single countries in Catalonia).
import type { Factor } from "../../src/lib/types.ts";
import { int, readRaw, round, semicolonRows } from "./lib.ts";

const firstYear = 2016;
const share = (n: number, total: number) => round(n / total, 4);
type Denominator = Factor["denominators"][number];
type Numerator = NonNullable<Factor["numerator"]>;

// Resident groups by nationality in the INE tables. "europe" and "americas" are sums of INE groups.
const ecpGroups: Record<string, string[]> = {
  foreign: ["Extranjera"],
  eu: ["País de la UE27_2020 sin España"],
  "rest-of-europe": ["País de Europa menos UE27_2020"],
  europe: ["País de la UE27_2020 sin España", "País de Europa menos UE27_2020"],
  africa: ["De Africa"],
  americas: ["De América del Norte", "De Centro América y Caribe", "De Sudamérica"],
  asia: ["De Asia"],
};

type Place = "es-catalonia" | "es-barcelona-province";
type Pop = { total: number; byNationality: Map<string, number>; bornAbroad: number | null };

/** Residents on 1 January by nationality group and country of birth, per place and year. */
function residents(): Map<Place, Map<number, Pop>> {
  const out = new Map<Place, Map<number, Pop>>([
    ["es-catalonia", new Map()],
    ["es-barcelona-province", new Map()],
  ]);
  const geoOf = (g: string): Place | null => (g === "09 Cataluña" ? "es-catalonia" : g === "08 Barcelona" ? "es-barcelona-province" : null);
  const at = (place: Place, year: number) => {
    const byYear = out.get(place)!;
    if (!byYear.has(year)) byYear.set(year, { total: 0, byNationality: new Map(), bornAbroad: null });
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
      if (!place || sex !== "Total" || nat !== "Total" || birth !== "Extranjero" || year < firstYear || n === null) continue;
      at(place, year).bornAbroad = n;
    }
  }
  return out;
}

/** Foreign residents of Catalonia by country (Idescat, 1 January), keyed by Idescat's Catalan name. */
function idescatCountries(year: number): Map<string, number> | null {
  let text: string;
  try {
    text = readRaw(`population_nationality/idescat_poblacio_estrangera_per_pais_catalunya_${year}.csv`, "latin1");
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

// Ministry nationality labels (arrests) -> group id and Idescat's name for the same country.
const mirCountries: [string, string, string][] = [
  ["Marruecos", "morocco", "Marroc, el"],
  ["Argelia", "algeria", "Algèria"],
  ["Senegal", "senegal", "Senegal"],
  ["Nigeria", "nigeria", "Nigèria"],
  ["Guinea Ecuatorial", "equatorial-guinea", "Guinea Equatorial"],
  ["Ghana", "ghana", "Ghana"],
  ["Mali", "mali", "Mali"],
  ["Camerún", "cameroon", "Camerun"],
  ["Gambia", "gambia", "Gàmbia"],
  ["Guinea Bisau", "guinea-bissau", "Guinea Bissau"],
  ["Ecuador", "ecuador", "Equador"],
  ["Colombia", "colombia", "Colòmbia"],
  ["Rep. Dominicana", "dominican-republic", "República Dominicana"],
  ["Bolivia", "bolivia", "Bolívia"],
  ["Perú", "peru", "Perú"],
  ["Argentina", "argentina", "Argentina"],
  ["Brasil", "brazil", "Brasil"],
  ["Cuba", "cuba", "Cuba"],
  ["Venezuela", "venezuela", "Veneçuela"],
  ["Paraguay", "paraguay", "Paraguai"],
  ["Chile", "chile", "Xile"],
  ["Uruguay", "uruguay", "Uruguai"],
  ["China", "china", "Xina"],
  ["Paquistán", "pakistan", "Pakistan"],
  ["India", "india", "Índia"],
  ["Bangladesh", "bangladesh", "Bangladesh"],
  ["Irán", "iran", "Iran"],
  ["Filipinas", "philippines", "Filipines"],
  ["Rumanía", "romania", "Romania"],
  ["Bulgaría", "bulgaria", "Bulgària"],
  ["Reino Unido", "united-kingdom", "Regne Unit"],
  ["Portugal", "portugal", "Portugal"],
  ["Francia", "france", "França"],
  ["Italia", "italy", "Itàlia"],
  ["Alemania", "germany", "Alemanya"],
  ["Polonia", "poland", "Polònia"],
  ["Ucrania", "ukraine", "Ucraïna"],
  ["Rusia", "russia", "Rússia"],
  ["Lituania", "lithuania", "Lituània"],
  ["Holanda", "netherlands", "Països Baixos"],
  ["Bélgica", "belgium", "Bèlgica"],
];
const mirContinents: Record<string, string> = {
  "1.-CONTINENTE AFRICANO": "africa",
  "2.-CONTINENTE AMERICANO": "americas",
  "3.-CONTINENTE ASIÁTICO": "asia",
  "4.-CONTINENTE EUROPEO": "europe",
};

/** Denominators for a group: nationality always; country of birth only for all foreign nationals. */
function denominators(pop: Pop | undefined, group: string, year: number, countryCount?: number): Denominator[] {
  if (!pop || !pop.total) return [];
  const list: Denominator[] = [];
  const count = countryCount ?? ecpGroups[group]?.reduce((s, g) => s + (pop.byNationality.get(g) ?? NaN), 0);
  if (count !== undefined && Number.isFinite(count))
    list.push({ basis: "nationality", share: share(count, pop.total), count, total: pop.total, year, sourceId: countryCount !== undefined ? "es-idescat-foreign" : "es-ine-ecp" });
  if (group === "foreign" && pop.bornAbroad !== null)
    list.push({ basis: "birth", share: share(pop.bornAbroad, pop.total), count: pop.bornAbroad, total: pop.total, year, sourceId: "es-ine-ecp" });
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
): Factor {
  return { stage, year, basis: "nationality", group, numerator, denominators: denoms, sourceId, caveats };
}

const arrestCaveats = ["es-arrests-events", "es-who-non-residents", "who-not-adjusted"];
const convictionCaveats = ["es-convictions-court", "es-who-non-residents", "who-not-adjusted"];
const prisonCaveats = ["es-prison-stock", "who-not-adjusted"];

/**
 * Arrests and people investigated (Ministry of the Interior annual series). Mossos d'Esquadra records
 * enter these series only in 2020, so earlier years for Catalonia are left out.
 */
function arrests(place: Place, pops: Map<number, Pop>): Factor[] {
  const [geo, all, foreign, byNat] =
    place === "es-catalonia" ? ["CATALUÑA", "03001", "03005", "03007"] : ["Barcelona", "03002", "03006", "03008"];
  const totals = new Map<number, number>();
  for (const [g, label, year, value] of semicolonRows(`mir_series/${all}.csv.gz`))
    if (g === geo && label === "TOTAL INFRACCIONES PENALES") totals.set(Number(year), int(value)!);
  const groups = new Map<number, Map<string, number>>();
  const put = (year: number, group: string, n: number) => {
    if (!groups.has(year)) groups.set(year, new Map());
    groups.get(year)!.set(group, n);
  };
  for (const [g, label, sex, year, value] of semicolonRows(`mir_series/${foreign}.csv.gz`))
    if (g === geo && label === "TOTAL INFRACCIONES PENALES" && sex === "Ambos sexos") put(Number(year), "foreign", int(value)!);
  const countryNames = new Map(mirCountries.map(([mir, id]) => [mir, id]));
  for (const [g, label, sex, year, value] of semicolonRows(`mir_series/${byNat}.csv.gz`)) {
    if (g !== geo || sex !== "Ambos sexos") continue;
    const continent = mirContinents[label];
    const country = countryNames.get(label.replace(/^\d\.\d{2}\.-/, ""));
    // Single countries only for Catalonia, where Idescat publishes residents by country.
    const group = continent ?? (place === "es-catalonia" ? country : undefined);
    const n = int(value);
    if (group && n !== null) put(Number(year), group, n);
  }

  const list: Factor[] = [];
  for (const [year, byGroup] of [...groups].sort((a, b) => a[0] - b[0])) {
    const total = totals.get(year);
    if (year < 2020 || !total) continue;
    const countries = place === "es-catalonia" ? idescatCountries(year) : null;
    for (const [group, count] of byGroup) {
      const isCountry = !ecpGroups[group];
      const idescatName = mirCountries.find(([, id]) => id === group)?.[2];
      const countryCount = isCountry ? countries?.get(idescatName!) : undefined;
      if (isCountry && countryCount === undefined) continue;
      list.push(
        factor(
          "arrests",
          year,
          group,
          { count, total, unit: "events", unknownShare: null, includesNonResidents: true },
          denominators(pops.get(year), group, year, countryCount),
          "es-mir-arrests",
          arrestCaveats,
        ),
      );
    }
  }
  return list;
}

/** Adults convicted (INE), by place of conviction: people by nationality, offences by nationality group. */
function convictions(place: Place, pops: Map<number, Pop>): Factor[] {
  const list: Factor[] = [];
  const [peopleFile, geo] = place === "es-catalonia" ? ["t25704", "09 Cataluña"] : ["t25708", "08 Barcelona"];
  const people = new Map<number, Record<string, number>>();
  for (const [g, sex, nat, year, value] of semicolonRows(`ine_condenados/ine_cona_conm_${peopleFile}.csv`)) {
    if (g !== geo || sex !== "Total" || int(value) === null) continue;
    const y = Number(year);
    people.set(y, { ...people.get(y), [nat]: int(value)! });
  }
  for (const [year, row] of [...people].sort((a, b) => a[0] - b[0])) {
    if (year < firstYear) continue;
    const unknown = row.Total - row["Española"] - row.Extranjera;
    list.push(
      factor(
        "convictions",
        year,
        "foreign",
        { count: row.Extranjera, total: row.Total, unit: "people", unknownShare: share(unknown, row.Total), includesNonResidents: true },
        denominators(pops.get(year), "foreign", year),
        "es-ine-convictions",
        convictionCaveats,
      ),
    );
  }

  // Offences by nationality group, by province; Catalonia is the sum of its four provinces.
  const provinces = place === "es-catalonia" ? ["08 Barcelona", "17 Girona", "25 Lleida", "43 Tarragona"] : ["08 Barcelona"];
  const offences = new Map<number, Map<string, number>>();
  for (const [g, nat, year, value] of semicolonRows("ine_condenados/ine_cona_conm_t76641.csv")) {
    const n = int(value);
    if (!provinces.includes(g) || n === null) continue;
    const y = Number(year);
    if (!offences.has(y)) offences.set(y, new Map());
    offences.get(y)!.set(nat, (offences.get(y)!.get(nat) ?? 0) + n);
  }
  const groupLabels: Record<string, string[]> = {
    eu: ["País de la UE27_2020 sin España"],
    "rest-of-europe": ["País de Europa menos UE27_2020"],
    africa: ["De Africa"],
    americas: ["De América"],
    asia: ["De Asia"],
  };
  for (const [year, row] of [...offences].sort((a, b) => a[0] - b[0])) {
    const total = row.get("Total");
    if (year < firstYear || !total) continue;
    const known = ["Española", "País de la UE27_2020 sin España", "País de Europa menos UE27_2020", "De Africa", "De América", "De Asia", "De Oceanía"]
      .map((l) => row.get(l))
      .reduce<number>((s, n) => s + (n ?? 0), 0);
    for (const [group, labels] of Object.entries(groupLabels)) {
      const count = labels.reduce((s, l) => s + (row.get(l) ?? NaN), 0);
      if (!Number.isFinite(count)) continue;
      list.push(
        factor(
          "convictions",
          year,
          group,
          { count, total, unit: "events", unknownShare: share(Math.max(0, total - known), total), includesNonResidents: true },
          denominators(pops.get(year), group, year),
          "es-ine-convictions",
          convictionCaveats,
        ),
      );
    }
  }
  return list;
}

/**
 * People in Catalan prisons on 31 December (Idescat). Compared with residents on the next 1 January.
 * Idescat's regions are mapped to INE groups: Maghreb and Africa to Africa, Middle East and Asia to Asia.
 */
function prison(pops: Map<number, Pop>): Factor[] {
  const lines = readRaw("prisons/idescat_poblacio_penitenciaria_nacionalitat_aec15859.csv").split(/\r?\n/);
  const header = lines.find((l) => l.startsWith(";Nacionalitat espanyola"))!.split(";");
  const col = (name: string) => header.indexOf(name);
  const groups: Record<string, string[]> = {
    foreign: ["Nacionalitat estrangera"],
    eu: ["Unió Europea"],
    "rest-of-europe": ["Resta d'Europa"],
    africa: ["Magrib", "Àfrica"],
    americas: ["Amèrica Central i del Sud", "Amèrica del Nord"],
    asia: ["Pròxim Orient", "Àsia"],
  };
  for (const names of Object.values(groups)) for (const n of names) if (col(n) < 0) throw new Error(`prison column ${n}`);
  const list: Factor[] = [];
  for (const line of lines) {
    const cells = line.split(";");
    const year = Number(cells[0]);
    if (!/^\d{4}$/.test(cells[0]) || year < firstYear) continue;
    const total = int(cells[col("Total")])!;
    const unknown = total - int(cells[col("Nacionalitat espanyola")])! - int(cells[col("Nacionalitat estrangera")])!;
    for (const [group, names] of Object.entries(groups)) {
      const count = names.reduce((s, n) => s + (int(cells[col(n)]) ?? NaN), 0);
      if (!Number.isFinite(count)) continue;
      list.push(
        factor(
          "prison",
          year,
          group,
          { count, total, unit: "people", unknownShare: share(unknown, total), includesNonResidents: true },
          denominators(pops.get(year + 1), group, year + 1),
          "es-idescat-prison",
          prisonCaveats,
        ),
      );
    }
  }
  return list;
}

const order = (f: Factor) => `${["arrests", "convictions", "prison"].indexOf(f.stage)}:${f.year}:${f.group === "foreign" ? "" : f.group}`;
const sorted = (list: Factor[]) => list.sort((a, b) => (order(a) < order(b) ? -1 : order(a) > order(b) ? 1 : 0));

export function buildFactors(): Map<Place, Factor[]> {
  const pops = residents();
  const cat = pops.get("es-catalonia")!;
  const prov = pops.get("es-barcelona-province")!;
  return new Map<Place, Factor[]>([
    ["es-catalonia", sorted([...arrests("es-catalonia", cat), ...convictions("es-catalonia", cat), ...prison(cat)])],
    ["es-barcelona-province", sorted([...arrests("es-barcelona-province", prov), ...convictions("es-barcelona-province", prov)])],
  ]);
}
