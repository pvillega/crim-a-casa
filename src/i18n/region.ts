// Strings and wording for the Region pages and the atlas they share with the Home page (WP10).
// Pure: the page script imports it too, so labels and table cells read the same before and after a switch.
import type { Locale } from "../i18n.ts";
import { formatNumber, formatRate, formatShare } from "../lib/format.ts";
import { afterPreposition } from "./common.ts";

type L<T> = Record<Locale, T>;

/** Why some columns have no bands: no source publishes a split for areas this small, the area's own split
 *  covers all offences together only, or both on one map. */
export type DashedWhy = "level" | "offence" | "both";

export interface RegionStrings {
  /** Kicker over the headline number: "Violent robbery in Catalonia · 2025". */
  kicker: (measure: string, place: string, year: number) => string;
  mapTitle: (measure: string, place: string) => string;
  /** Opens "How to read this" on the map. */
  readLead: string;
  /** Caption of a map with parts: the highest part and its rate. */
  highest: (part: string, rate: string, unit: string, year: number) => string;
  /** Caption of a one-area map. */
  single: (place: string, rate: string, unit: string, year: number) => string;
  /** Appended to a caption when the map has town columns. */
  towns: string;
  measures: string;
  split: string;
  notRecorded: string;
  noFigures: string;
  notRecordedNote: string;
  noFiguresNote: string;
  /** The key under the banded map. */
  key: string;
  /** The key's dashed-outline entry, by why the dashed columns have no bands for the measure on screen. */
  dashed: Record<DashedWhy, string>;
  /** Under the map, when some areas have no nationality split of their own: n of all, and the split chip's label. */
  noAreaSplit: (n: number, all: number, split: string) => string;
  /** The same for the town columns, which the split hides. */
  noTownSplit: (split: string) => string;
  foreign: string;
  loading: string;
  failed: string;
  area: string;
  residents: string;
  rate: string;
  foreignArrests: string;
  foreignResidents: string;
  of: (n: string) => string;
  townsRow: string;
  moreTowns: (n: number) => string;
  compareWith: string;
  /** The Region dropdown. */
  region: string;
  /** "Compare with": the first entry, its note, and the two groups below it. */
  nobody: string;
  nobodyNote: string;
  similar: string;
  inCatalonia: string;
  /** The link to the region's page on the Trends tab. */
  trends: (place: string) => string;
  who: string;
}

export const region: L<RegionStrings> = {
  ca: {
    kicker: (m, p, y) => `${m} ${afterPreposition("ca", "a", p)} · ${y}`,
    mapTitle: (m, p) => `${m}: ${p}`,
    readLead: "Les xifres són fets que la policia ha registrat, per cada 100.000 habitants.",
    highest: (part, rate, unit, y) => `La taxa més alta és la ${afterPreposition("ca", "de", part)}: ${rate} ${unit} el ${y}.`,
    single: (p, rate, unit, y) => `${p}: ${rate} ${unit} el ${y}.`,
    towns: " Les columnes són els municipis de més de 20.000 habitants: l'alçada és la taxa i l'amplada, els habitants.",
    measures: "Delicte",
    split: "Per nacionalitat",
    notRecorded: "No registrat",
    noFigures: "Sense dades",
    notRecordedNote: "La policia d'aquí no registra la nacionalitat de les persones detingudes, i no la substituïm per cap altra dada.",
    noFiguresNote: "No tenim dades de nacionalitat de les detencions per a aquest mapa.",
    key: "Alçada: fets registrats · Color: detencions per nacionalitat",
    dashed: {
      level: "Contorns discontinus: cap font publica dades de nacionalitat d'àrees tan petites",
      offence: "Contorns discontinus: aquí les dades de nacionalitat només es publiquen per al conjunt de delictes",
      both: "Contorns discontinus: cap font publica dades de nacionalitat d'aquestes àrees, o només per al conjunt de delictes",
    },
    noAreaSplit: (n, all, split) =>
      `Cap font publica les detencions per nacionalitat d'àrees tan petites, així que ${n === all ? "aquestes columnes no tenen" : `${n} de les ${all} columnes no tenen`} colors a «${split}». Si en tries una, veuràs les xifres de la zona més petita que les publica.`,
    noTownSplit: (split) => `Cap font publica les detencions per nacionalitat de cada municipi, així que a «${split}» les seves columnes no es mostren.`,
    foreign: "estrangers",
    loading: "Carregant…",
    failed: "No s'ha pogut carregar. Torna-ho a provar.",
    area: "Àrea",
    residents: "Habitants",
    rate: "Taxa",
    foreignArrests: "Estrangers, % de detencions",
    foreignResidents: "Estrangers, % d'habitants",
    of: (n) => `de ${n}`,
    townsRow: "Municipis de més de 20.000 habitants",
    moreTowns: (n) => `i ${n} municipis més: tots són al CSV`,
    compareWith: "Compara amb",
    region: "Regió",
    nobody: "Ningú",
    nobodyNote: "un sol mapa",
    similar: "De mida semblant, a fora",
    inCatalonia: "A Catalunya",
    trends: (p) => `Evolució i sorpreses: ${p}`,
    who: "Qui va ser detingut",
  },
  es: {
    kicker: (m, p, y) => `${m} ${afterPreposition("es", "en", p)} · ${y}`,
    mapTitle: (m, p) => `${m}: ${p}`,
    readLead: "Las cifras son hechos que la policía ha registrado, por cada 100.000 habitantes.",
    highest: (part, rate, unit, y) => `La tasa más alta es la ${afterPreposition("es", "de", part)}: ${rate} ${unit} en ${y}.`,
    single: (p, rate, unit, y) => `${p}: ${rate} ${unit} en ${y}.`,
    towns: " Las columnas son los municipios de más de 20.000 habitantes: la altura es la tasa y la anchura, los habitantes.",
    measures: "Delito",
    split: "Por nacionalidad",
    notRecorded: "No registrado",
    noFigures: "Sin datos",
    notRecordedNote: "La policía de aquí no registra la nacionalidad de las personas detenidas, y no la sustituimos por ningún otro dato.",
    noFiguresNote: "No tenemos datos de nacionalidad de las detenciones para este mapa.",
    key: "Altura: hechos registrados · Color: detenciones por nacionalidad",
    dashed: {
      level: "Contornos discontinuos: ninguna fuente publica datos de nacionalidad de zonas tan pequeñas",
      offence: "Contornos discontinuos: aquí los datos de nacionalidad solo se publican para el conjunto de delitos",
      both: "Contornos discontinuos: ninguna fuente publica datos de nacionalidad de estas zonas, o solo para el conjunto de delitos",
    },
    noAreaSplit: (n, all, split) =>
      `Ninguna fuente publica las detenciones por nacionalidad de zonas tan pequeñas, así que ${n === all ? "estas columnas no llevan" : `${n} de las ${all} columnas no llevan`} colores en «${split}». Si eliges una, verás las cifras de la zona más pequeña que las publica.`,
    noTownSplit: (split) => `Ninguna fuente publica las detenciones por nacionalidad de cada municipio, así que en «${split}» sus columnas no se muestran.`,
    foreign: "extranjeros",
    loading: "Cargando…",
    failed: "No se ha podido cargar. Vuelve a intentarlo.",
    area: "Área",
    residents: "Habitantes",
    rate: "Tasa",
    foreignArrests: "Extranjeros, % de detenciones",
    foreignResidents: "Extranjeros, % de habitantes",
    of: (n) => `de ${n}`,
    townsRow: "Municipios de más de 20.000 habitantes",
    moreTowns: (n) => `y ${n} municipios más: todos están en el CSV`,
    compareWith: "Comparar con",
    region: "Región",
    nobody: "Nadie",
    nobodyNote: "un solo mapa",
    similar: "De tamaño parecido, fuera",
    inCatalonia: "En Cataluña",
    trends: (p) => `Evolución y sorpresas: ${p}`,
    who: "Quién fue detenido",
  },
  en: {
    kicker: (m, p, y) => `${m} ${afterPreposition("en", "in", p)} · ${y}`,
    mapTitle: (m, p) => `${m}: ${p}`,
    readLead: "The figures are offences recorded by the police per 100,000 residents.",
    highest: (part, rate, unit, y) => `The highest rate is ${afterPreposition("en", "in", part)}: ${rate} ${unit} in ${y}.`,
    single: (p, rate, unit, y) => `${p}: ${rate} ${unit} in ${y}.`,
    towns: " The columns are the towns over 20,000 residents: height is the rate, width the number of residents.",
    measures: "Offence",
    split: "Split by nationality",
    notRecorded: "Not recorded",
    noFigures: "No figures",
    notRecordedNote: "Police here do not record the nationality of the people they arrest, and nothing else is used in its place.",
    noFiguresNote: "There are no figures on the nationality of arrests for this map.",
    key: "Height: recorded crime · Colour: arrests by nationality",
    dashed: {
      level: "Dashed outlines: no source publishes nationality figures for areas this small",
      offence: "Dashed outlines: here nationality figures are published only for all offences together",
      both: "Dashed outlines: no source publishes nationality figures for these areas, or only for all offences together",
    },
    noAreaSplit: (n, all, split) =>
      `No source publishes arrests by nationality for areas this small, so ${n === all ? "these columns have" : `${n} of the ${all} columns have`} no colours under "${split}". Select one to see the figures for the smallest area that publishes them.`,
    noTownSplit: (split) => `No source publishes arrests by nationality for individual towns, so their columns are hidden under "${split}".`,
    foreign: "foreign nationals",
    loading: "Loading…",
    failed: "Could not load. Please try again.",
    area: "Area",
    residents: "Residents",
    rate: "Rate",
    foreignArrests: "Foreign nationals, % of arrests",
    foreignResidents: "Foreign nationals, % of residents",
    of: (n) => `of ${n}`,
    townsRow: "Towns over 20,000 residents",
    moreTowns: (n) => `and ${n} more towns, all in the CSV`,
    compareWith: "Compare with",
    region: "Region",
    nobody: "Nobody",
    nobodyNote: "one map",
    similar: "Similar size abroad",
    inCatalonia: "In Catalonia",
    trends: (p) => `Trends and surprises: ${p}`,
    who: "Who was arrested",
  },
};

/** A rate as maps and tables show it: "≈" when fewer than 20 events. */
export const rateText = (lang: Locale, value: number, small?: boolean) => `${small ? "≈" : ""}${formatRate(lang, value)}`;

/**
 * Map label: "Barcelona 368", or with the split on "Barcelona 368 · 74%", which the selected area spells out as
 * "Barcelona 368 · 74% foreign nationals" (the mockup's way of keeping several labels legible on a phone).
 */
export function labelText(lang: Locale, name: string, value: number, small?: boolean, foreignShare?: number | null, full = false): string {
  const base = `${name} ${rateText(lang, value, small)}`;
  return foreignShare == null ? base : `${base} · ${formatShare(lang, foreignShare, 0)}${full ? ` ${region[lang].foreign}` : ""}`;
}

/** One area's split columns in the Data table: foreign share of arrests "74% of 3,382", and of residents. */
export function splitCells(lang: Locale, s: AreaSplit | undefined): [string, string] {
  if (!s) return ["–", "–"];
  return [
    `${formatShare(lang, s.f, 0)} ${region[lang].of(formatNumber(lang, s.n))}`,
    s.r == null ? "–" : formatShare(lang, s.r, 0),
  ];
}

const TOWN_ROWS = 8;

/** The Data table of the atlas for one measure: areas by rate, then the towns; split columns while the split is on. */
export function tableRows(model: AtlasModel, m: AtlasMeasure, split: boolean): { head: string[]; rows: { cells: string[]; group?: boolean }[] } {
  const lang = model.lang;
  const t = region[lang];
  const { v, t: tv } = valuesOf(model, m);
  const info = areaInfo(model);
  const row = (id: string, [value, small]: [number, boolean]) => {
    const { name, pop } = info.get(id)!;
    const cells = [name, pop ? formatNumber(lang, pop) : "–", rateText(lang, value, small)];
    return { cells: split ? [...cells, ...splitCells(lang, m.s[id])] : cells };
  };
  const byRate = (vals: Record<string, [number, boolean]>) =>
    Object.keys(vals).sort((a, b) => vals[b][0] - vals[a][0]).map((id) => row(id, vals[id]));
  const rows = byRate(v);
  // Towns have no split, and their columns are hidden while it is on.
  // The table lists the highest towns only; every town is in the region's CSV.
  const towns = split ? [] : byRate(tv);
  const head = [t.area, t.residents, `${t.rate} (${m.unit})`, ...(split ? [t.foreignArrests, t.foreignResidents] : [])];
  if (!towns.length) return { head, rows };
  const more = towns.length > TOWN_ROWS ? [{ cells: [t.moreTowns(towns.length - TOWN_ROWS)], group: true }] : [];
  return { head, rows: [...rows, { cells: [t.townsRow], group: true }, ...towns.slice(0, TOWN_ROWS), ...more] };
}

// ---------- The page model the atlas script reads (inlined as JSON) ----------
// Lists are aligned with the area ids followed by the town ids, which keeps the JSON a few KB on maps with towns.

/** An area's own split for one measure: bands bottom first, foreign share of known arrests, arrests, foreign share of residents. */
export interface AreaSplit {
  b: [string, number][];
  f: number;
  n: number;
  r: number | null;
}

export interface AtlasMeasure {
  id: string;
  name: string;
  unit: string;
  head: { rate: number; small: boolean; year: number } | null;
  summary: string;
  /** Rate per area, then per town; null where there is none. */
  v: (number | null)[];
  /** Positions in `v` with fewer than 20 events. */
  few: number[];
  /** Areas with their own split for this measure. */
  s: Record<string, AreaSplit>;
  /** Why this measure's dashed columns have no bands; absent when every column with a rate is banded. */
  d?: DashedWhy;
  /** URL of the panels fragment, when any area has a split to show. */
  panels: string | null;
}

export interface AtlasModel {
  lang: Locale;
  /** Area ids in map order, and the town ids. */
  parts: string[];
  towns: string[];
  /** Name and residents per area, then per town. */
  names: string[];
  pop: number[];
  tone: "home" | "twin";
  /** Index of the measure shown first. */
  first: number;
  /** The area selected when the split is turned on and nothing is selected yet. */
  sel: string | null;
  measures: AtlasMeasure[];
}

/** Rates kept to the precision they are shown with (formatRate). */
const keep = (r: number) => +r.toFixed(r < 1 ? 2 : r < 100 ? 1 : 0);

/** Packs per-id values into the model's aligned lists. */
export function packValues(ids: string[], vals: Record<string, [number, boolean]>): Pick<AtlasMeasure, "v" | "few"> {
  return {
    v: ids.map((id) => (vals[id] ? keep(vals[id][0]) : null)),
    few: ids.flatMap((id, i) => (vals[id]?.[1] ? [i] : [])),
  };
}

/** One measure's values per area (`v`) and per town (`t`), with the "fewer than 20 events" flag. */
export function valuesOf(model: AtlasModel, m: AtlasMeasure) {
  const v: Record<string, [number, boolean]> = {};
  const t: Record<string, [number, boolean]> = {};
  [...model.parts, ...model.towns].forEach((id, i) => {
    const x = m.v[i];
    if (x != null) (i < model.parts.length ? v : t)[id] = [x, m.few.includes(i)];
  });
  return { v, t };
}

export function areaInfo(model: AtlasModel): Map<string, { name: string; pop: number }> {
  return new Map([...model.parts, ...model.towns].map((id, i) => [id, { name: model.names[i], pop: model.pop[i] }]));
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** The Data table's inner HTML: written the same at build time and by the page script after a switch. */
export function tableHtml({ head, rows }: ReturnType<typeof tableRows>): string {
  const th = head.map((h, i) => `<th scope="col"${i ? ' class="num"' : ""}>${esc(h)}</th>`).join("");
  const body = rows
    .map((r) =>
      r.group
        ? `<tr class="group"><th colspan="${head.length}" scope="rowgroup">${esc(r.cells[0])}</th></tr>`
        : `<tr>${r.cells.map((c, i) => (i ? `<td class="num">${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`)).join("")}</tr>`,
    )
    .join("");
  return `<thead><tr>${th}</tr></thead><tbody>${body}</tbody>`;
}
