// Recorded crime: the Ministry's Balance de Criminalidad for Catalonia, its provinces and its
// municipalities over 20,000 residents, and the Mossos d'Esquadra open data for Barcelona city and
// its ten districts. Rates use the population on 1 January of the same year.
import type { MeasureId, Observation } from "../../src/lib/types.ts";
import { csvObjects, fold, int, round, semicolonRows } from "./lib.ts";

export const firstYear = 2016;
export const lastYear = 2025;
export const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i);

const per = (m: MeasureId) => (m === "tot" ? 1000 : 100000);

// Balance offence labels from the 2017 file onward (the EU-indicator list); 2016 figures come from
// the 2017 file, which restates them in that list.
const balanceLabels: [MeasureId, RegExp][] = [
  ["hom", /^1\.\s*-?\s*Homicidios dolosos y asesinatos consumados/i],
  ["asl", /^3\.\s*-?\s*Delitos graves y menos graves de lesiones/i],
  ["rob", /^6\.\s*-?\s*Robos con violencia e intimidaci/i],
  ["bur", /^7\.1\.\s*-?\s*Robos con fuerza en domicilios$/i],
  ["the", /^8\.\s*-?\s*Hurtos$/i],
  ["veh", /^9\.\s*-?\s*Sustracciones de veh/i],
  ["tot", /^(III\. )?TOTAL INFRACCIONES PENALES$/i],
];
const measureOf = (label: string) => balanceLabels.find(([, re]) => re.test(label))?.[0];

/**
 * Assault in the Catalan municipal rows of the Balance is on three bases. The 2016 figures miss almost every case
 * (Barcelona city 17, Barcelona province 2,101); the 2017 and 2018 figures count more than the province that holds
 * them (Barcelona city 3,650 in 2017, the province 2,796); from 2019 the towns fit inside their province. The
 * Ministry restated 2019 on the current basis in its 2022 file (Barcelona city 729, not 3,292) and 2020 in its 2021
 * file, but never 2016 to 2018. No other offence, no provincial or regional row and no town outside Catalonia shows
 * this. `breaks` are the first years of each new basis, and every year up to the last break carries the caveat; `restated`
 * maps a year to the file that restated it.
 */
export const townAssault = { breaks: [2017, 2019], restated: { 2019: 2022 } as Record<number, number> };

/** A place in the Balance: which file level, and how its geography cell is matched. */
export type BalancePlace = { id: string; level: "ccaa" | "provincias" | "municipios"; match: (geo: string) => boolean };

type Counts = Map<string, Map<MeasureId, Map<number, number>>>; // place id -> measure -> year -> count

/**
 * Reads every Q4 file once. For each year it keeps the figure from the next year's file, which holds
 * the consolidated count, and falls back to the year's own file (provisional) for the latest year.
 */
function readBalance(places: BalancePlace[]): { counts: Counts; provisional: (key: string) => boolean } {
  const counts: Counts = new Map(places.map((p) => [p.id, new Map()]));
  const fromFile = new Map<string, number>(); // `${id}:${measure}:${year}` -> file year used
  for (let fileYear = firstYear + 1; fileYear <= lastYear; fileYear++) {
    for (const level of ["ccaa", "provincias", "municipios"] as const) {
      const here = places.filter((p) => p.level === level);
      if (!here.length) continue;
      let province = ""; // municipality files before 2023 list municipalities under a "Provincia de X" row
      for (const [geo, label, period, value] of semicolonRows(`mir_balance/balance_${fileYear}q4_${level}.csv`)) {
        if (/^Provincia de /i.test(geo)) province = geo;
        const year = Number(/(?:enero|Enero)-[dD]iciembre (\d{4})$/.exec(period)?.[1]);
        const measure = measureOf(label);
        const count = int(value);
        if (!year || !measure || count === null || year < firstYear) continue;
        // Pre-2023 municipality names carry no INE code, so they only count under a Catalan province.
        if (level === "municipios" && !/^\d{5} /.test(geo) && !/BARCELONA|GIRONA|LLEIDA|TARRAGONA/i.test(province)) continue;
        for (const place of here) {
          if (!place.match(geo)) continue;
          const key = `${place.id}:${measure}:${year}`;
          const prev = fromFile.get(key);
          // Prefer the file of year + 1 (consolidated); otherwise the latest file that has the year. A restatement
          // onto a later basis replaces a figure the series already has.
          const restatement = prev !== undefined && level === "municipios" && measure === "asl" && fileYear === townAssault.restated[year];
          if (prev !== undefined && !restatement && (prev === year + 1 || fileYear > year + 1)) continue;
          fromFile.set(key, fileYear);
          const byMeasure = counts.get(place.id)!;
          if (!byMeasure.has(measure)) byMeasure.set(measure, new Map());
          byMeasure.get(measure)!.set(year, count);
        }
      }
    }
  }
  // A figure is provisional when it comes from its own year's file.
  const provisional = (key: string) => fromFile.get(key) === Number(key.split(":")[2]);
  return { counts, provisional };
}

export function observationsFromCounts(
  byMeasure: Map<MeasureId, Map<number, number>>,
  population: Map<number, number>,
  base: Pick<Observation, "sourceId" | "family">,
  extra: (measure: MeasureId, year: number) => Pick<Observation, "provisional" | "flags" | "caveats">,
): Observation[] {
  const list: Observation[] = [];
  for (const [measure] of balanceLabels) {
    const byYear = byMeasure.get(measure);
    if (!byYear) continue;
    for (const year of years) {
      const count = byYear.get(year);
      const pop = population.get(year);
      if (count === undefined || pop === undefined) continue;
      list.push({
        measure,
        period: { year, kind: "calendar", end: `${year}-12-31` },
        count,
        population: pop,
        rate: round((count / pop) * per(measure)),
        ...base,
        ...extra(measure, year),
      });
    }
  }
  return list;
}

export function balanceObservations(places: BalancePlace[], population: (id: string) => Map<number, number>) {
  const { counts, provisional } = readBalance(places);
  const result = new Map<string, Observation[]>();
  for (const place of places) {
    result.set(
      place.id,
      observationsFromCounts(counts.get(place.id)!, population(place.id), { sourceId: "es-mir-balance", family: "es-balance" }, (measure, year) => {
        const isProvisional = provisional(`${place.id}:${measure}:${year}`);
        const town = place.level === "municipios" && measure === "asl";
        return {
          provisional: isProvisional,
          flags: town && townAssault.breaks.includes(year) ? ["series-break"] : [],
          caveats: [
            ...(isProvisional ? ["es-balance-provisional"] : []),
            ...(town && year <= townAssault.breaks.at(-1)! ? ["es-balance-town-assault-break"] : []),
          ],
        };
      }),
    );
  }
  return result;
}

/** Matches a Balance municipality cell: "08015 Badalona" from 2023, "- Municipio de Badalona" before. */
export const municipalityMatcher = (code: string, name: string) => {
  const folded = fold(name);
  return (geo: string) =>
    /^\d{5} /.test(geo) ? geo.startsWith(`${code} `) : fold(geo.replace(/^-\s*Municipio de\s*/i, "")) === folded;
};

// Mossos d'Esquadra offence types for each measure. Burglary has no split by premises in this
// source, and assault includes minor injuries: both carry a caveat.
const mossosTypes: Record<Exclude<MeasureId, "tot">, string[]> = {
  hom: ["Homicidi Consumat", "Assassinat Consumat"],
  rob: ["Robatori amb violència i/o intimidació"],
  bur: ["Robatori amb força"],
  the: ["Furt"],
  veh: ["Robatori i furt d'us de vehicle"],
  asl: ["Lesions"],
};
const mossosCaveats: Partial<Record<MeasureId, string[]>> = {
  bur: ["es-mossos-burglary-premises"],
  asl: ["es-mossos-assault-minor"],
};

/**
 * Known offences in the Barcelona police region, by district ("ABP <district>") and for the city.
 * The city total includes offences the Mossos assign to no district ("ABP Barcelona").
 */
export function mossosBarcelona(districts: { id: string; name: string }[]) {
  const counts: Counts = new Map([["es-barcelona", new Map()], ...districts.map((d) => [d.id, new Map()] as const)]);
  const abp = new Map(districts.map((d) => [`ABP ${d.name}`, d.id]));
  const add = (id: string, measure: MeasureId, year: number, n: number) => {
    const byMeasure = counts.get(id)!;
    if (!byMeasure.has(measure)) byMeasure.set(measure, new Map());
    const byYear = byMeasure.get(measure)!;
    byYear.set(year, (byYear.get(year) ?? 0) + n);
  };
  const typeToMeasure = new Map<string, MeasureId>();
  for (const [m, types] of Object.entries(mossosTypes)) for (const t of types) typeToMeasure.set(t, m as MeasureId);

  // The source has no row for an offence type with no cases, so every measure starts at zero.
  for (const byMeasure of counts.values())
    for (const m of [...Object.keys(mossosTypes), "tot"] as MeasureId[]) byMeasure.set(m, new Map(years.map((y) => [y, 0])));

  const unassigned = new Map<number, number>();
  for (const row of csvObjects("mossos/fets_penals_coneguts_qnyt-emjc.csv.gz")) {
    if (row["Regió Policial (RP)"] !== "RP Metropolitana Barcelona") continue;
    const year = Number(row.Any);
    if (year < firstYear || year > lastYear) continue;
    const n = Number(row.Coneguts);
    const area = row["Àrea Bàsica Policial (ABP)"];
    const district = abp.get(area);
    if (!district && area !== "ABP Barcelona") throw new Error(`Unknown Barcelona police area: ${area}`);
    if (!district) unassigned.set(year, (unassigned.get(year) ?? 0) + n);
    const measure = typeToMeasure.get(row["Tipus de fet"]);
    for (const id of district ? [district, "es-barcelona"] : ["es-barcelona"]) {
      add(id, "tot", year, n);
      if (measure) add(id, measure, year, n);
    }
  }
  return { counts, unassigned };
}

export const mossosExtra = (measure: MeasureId): Pick<Observation, "provisional" | "flags" | "caveats"> => ({
  provisional: false,
  flags: [],
  caveats: ["es-mossos-source", ...(mossosCaveats[measure] ?? [])],
});

/** INE Padrón on 1 January, by INE code ("08019") or province code ("08"), from the four province tables. */
export function padron(): Map<string, Map<number, number>> {
  const result = new Map<string, Map<number, number>>();
  for (const [prov, table] of [["barcelona", 2861], ["girona", 2870], ["lleida", 2878], ["tarragona", 2900]] as const) {
    for (const [geo, sex, period, value] of semicolonRows(`population/ine_padron_municipios_${prov}_t${table}.csv`)) {
      if (sex !== "Total") continue;
      const code = /^(\d{2}|\d{5}) /.exec(geo)?.[1];
      const n = int(value);
      if (!code || n === null) continue;
      if (!result.has(code)) result.set(code, new Map());
      result.get(code)!.set(Number(period), n);
    }
  }
  return result;
}

/** Ajuntament de Barcelona register on 1 January, summed by district code. */
export function districtResidents(): Map<number, Map<number, number>> {
  const result = new Map<number, Map<number, number>>();
  for (const row of csvObjects("ajuntament_bcn/pad_mdbas_sexe.csv.gz")) {
    const district = Number(row.Codi_Districte);
    const year = Number(row.Data_Referencia.slice(0, 4));
    if (!result.has(district)) result.set(district, new Map());
    const byYear = result.get(district)!;
    byYear.set(year, (byYear.get(year) ?? 0) + Number(row.Valor));
  }
  return result;
}

/** Municipalities in the latest Balance municipal file (over 20,000 residents), by INE code. */
export function balanceMunicipalities(): { code: string; name: string }[] {
  const seen = new Map<string, string>();
  for (const [geo] of semicolonRows(`mir_balance/balance_${lastYear}q4_municipios.csv`)) {
    const m = /^((?:08|17|25|43)\d{3}) (.+)$/.exec(geo);
    if (m) seen.set(m[1], m[2]);
  }
  return [...seen].map(([code, name]) => ({ code, name }));
}

/** Share of known offences the Mossos d'Esquadra solved in Catalonia in a year, overall and for theft. */
export function mossosSolved(year: number) {
  const sum = { known: 0, solved: 0, theftKnown: 0, theftSolved: 0 };
  for (const row of csvObjects("mossos/fets_penals_coneguts_qnyt-emjc.csv.gz")) {
    if (Number(row.Any) !== year) continue;
    sum.known += Number(row.Coneguts);
    sum.solved += Number(row.Resolts);
    if (row["Tipus de fet"] === "Furt") (sum.theftKnown += Number(row.Coneguts)), (sum.theftSolved += Number(row.Resolts));
  }
  return { all: Math.round((sum.solved / sum.known) * 100), theft: Math.round((sum.theftSolved / sum.theftKnown) * 100) };
}
