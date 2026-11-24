// Strings for the Sources and method page (WP13), and the two links other pages build to it.
import { path, type Locale } from "../i18n.ts";

type L<T> = Record<Locale, T>;

/** Link to one source's or caveat's entry on the Sources and method page: the anchor is the record id. */
export const methodHref = (lang: Locale, id?: string) => path("method", lang) + (id ? `#${id}` : "");

/** The static CSV with every recorded-crime figure for one region (the `csvHref` of its figures). */
export const csvHref = (regionId: string) => `/data/${regionId}.csv`;

/** Sources are grouped by the country prefix of their id; every other prefix falls under "Rest of Europe". */
export const sourceGroups = ["es", "gb", "us", "ch", "eu"] as const;
export type SourceGroup = (typeof sourceGroups)[number];
export const groupOf = (id: string): SourceGroup => {
  const prefix = id.split("-")[0] as SourceGroup;
  return sourceGroups.includes(prefix) && prefix !== "eu" ? prefix : "eu";
};

export const method = {
  ca: {
    title: "Fonts i mètode",
    description: "Totes les fonts de crimacasa amb l'editor, la llicència i l'enllaç, com es calculen les taxes i quan dues xifres es poden comparar.",
    lead: (n: number) =>
      `Totes les xifres d'aquest web surten d'una font oficial i pública. Aquesta pàgina les llista totes (${n}), explica com es calculen les taxes i diu quan dues xifres es poden comparar amb justícia.`,
    toc: { sources: "Fonts", method: "Mètode", caveats: "Advertiments", downloads: "Descàrregues" },
    groups: { es: "Catalunya i Espanya", gb: "Londres i el Regne Unit", us: "Nova York i els EUA", ch: "Suïssa", eu: "Resta d'Europa" },
    usedFor: "S'hi utilitza per a",
    population: "Població",
    measures: (n: number) => (n === 1 ? "1 mesura" : `${n} mesures`),
    more: (n: number) => `i ${n} àrees més`,
    areas: (n: number) => (n === 1 ? "1 àrea" : `${n} àrees`),
    noUse: "Encara no hi ha cap xifra publicada que la utilitzi.",
    credit: "Crèdit",
    open: "Obre la font",
    rateTitle: "Com es calcula una taxa",
    rateFormula: (per: string) => `Casos registrats en un any ÷ habitants × ${per}`,
    rateExample: "Els casos i els habitants sempre surten de fonts i anys que coincideixen.",
    gradesTitle: "Quan es poden comparar dues xifres",
    grades: {
      A: { what: "La mateixa definició i la mateixa manera de comptar, com l'homicidi, o dues regions dins d'una mateixa estadística nacional.", verdict: "Es dona un veredicte." },
      B: { what: "El mateix delicte segons dues fonts nacionals, amb una diferència coneguda.", verdict: "Es dona un veredicte i la diferència s'indica al costat." },
      C: { what: "Una etapa, una unitat o una definició diferents, i qualsevol total de tota la criminalitat entre països.", verdict: "Sense veredicte. Les dues xifres es mostren com a contorns i mai es classifiquen." },
    },
    tableSummary: "Totes les combinacions de fonts amb nota",
    tableSources: "Fonts",
    tableMissing: "Qualsevol combinació que no sigui en aquesta taula té la nota C.",
    rulesTitle: "Regles que segueix el web",
    rules: (min: number, band: string) => [
      "La xifra de cada regió surt d'una sola font. Mai es barregen dues fonts en un sol número.",
      "Una comparació fa servir el darrer any que tenen les dues regions.",
      `Menys de ${min} casos en un any: l'àrea es ratlla, es marca amb ≈ i no té veredicte. Per a l'homicidi es fa servir també la mitjana de tres anys.`,
      `Una diferència de menys del ${band} es llegeix «aproximadament igual».`,
      "La nacionalitat es compara amb la nacionalitat, i el lloc de naixement amb el lloc de naixement. Una comparació mixta s'etiqueta com a mixta.",
      "El darrer any es marca com a provisional quan l'editor ho diu.",
      "El web mostra el que es va registrar. No fa previsions.",
    ],
    caveatsLead: "Cada advertiment té la seva entrada; la línia que acompanya una xifra enllaça aquí.",
    severity: { info: "Informació", warn: "Atenció", strong: "Important" },
    publisherNote: "Nota de l'editor",
    downloadsLead: "Les dades del web, tal com es mostren, en fitxers CSV. Els noms de les columnes són en anglès. Reutilitza-les segons la llicència de cada font i cita l'editor.",
    dl: {
      observations: "Totes les xifres de criminalitat registrada, de totes les regions",
      factors: "Qui: detencions, condemnes i presó per grups, amb les poblacions de referència",
      sources: "Totes les fonts amb la llicència i l'enllaç",
      caveats: "Tots els advertiments, en tres idiomes",
      byRegion: "Xifres de criminalitat registrada per regió",
    },
  },
  es: {
    title: "Fuentes y método",
    description: "Todas las fuentes de crimacasa con el editor, la licencia y el enlace, cómo se calculan las tasas y cuándo dos cifras se pueden comparar.",
    lead: (n: number) =>
      `Todas las cifras de esta web salen de una fuente oficial y pública. Esta página las lista todas (${n}), explica cómo se calculan las tasas y dice cuándo dos cifras se pueden comparar con justicia.`,
    toc: { sources: "Fuentes", method: "Método", caveats: "Advertencias", downloads: "Descargas" },
    groups: { es: "Cataluña y España", gb: "Londres y el Reino Unido", us: "Nueva York y EE. UU.", ch: "Suiza", eu: "Resto de Europa" },
    usedFor: "Se usa para",
    population: "Población",
    measures: (n: number) => (n === 1 ? "1 medida" : `${n} medidas`),
    more: (n: number) => `y ${n} áreas más`,
    areas: (n: number) => (n === 1 ? "1 área" : `${n} áreas`),
    noUse: "Todavía no hay ninguna cifra publicada que la use.",
    credit: "Crédito",
    open: "Abrir la fuente",
    rateTitle: "Cómo se calcula una tasa",
    rateFormula: (per: string) => `Casos registrados en un año ÷ habitantes × ${per}`,
    rateExample: "Los casos y los habitantes siempre salen de fuentes y años que coinciden.",
    gradesTitle: "Cuándo se pueden comparar dos cifras",
    grades: {
      A: { what: "La misma definición y la misma forma de contar, como el homicidio, o dos regiones dentro de una misma estadística nacional.", verdict: "Se da un veredicto." },
      B: { what: "El mismo delito según dos fuentes nacionales, con una diferencia conocida.", verdict: "Se da un veredicto y la diferencia se indica al lado." },
      C: { what: "Una etapa, una unidad o una definición distintas, y cualquier total de toda la criminalidad entre países.", verdict: "Sin veredicto. Las dos cifras se muestran como contornos y nunca se clasifican." },
    },
    tableSummary: "Todas las combinaciones de fuentes con nota",
    tableSources: "Fuentes",
    tableMissing: "Cualquier combinación que no esté en esta tabla tiene la nota C.",
    rulesTitle: "Reglas que sigue la web",
    rules: (min: number, band: string) => [
      "La cifra de cada región sale de una sola fuente. Nunca se mezclan dos fuentes en un solo número.",
      "Una comparación usa el último año que tienen las dos regiones.",
      `Menos de ${min} casos en un año: el área se raya, se marca con ≈ y no tiene veredicto. Para el homicidio se usa también la media de tres años.`,
      `Una diferencia de menos del ${band} se lee «aproximadamente igual».`,
      "La nacionalidad se compara con la nacionalidad, y el lugar de nacimiento con el lugar de nacimiento. Una comparación mixta se etiqueta como mixta.",
      "El último año se marca como provisional cuando el editor lo dice.",
      "La web muestra lo que se registró. No hace previsiones.",
    ],
    caveatsLead: "Cada advertencia tiene su entrada; la línea que acompaña a una cifra enlaza aquí.",
    severity: { info: "Información", warn: "Atención", strong: "Importante" },
    publisherNote: "Nota del editor",
    downloadsLead: "Los datos de la web, tal como se muestran, en archivos CSV. Los nombres de las columnas están en inglés. Reutilízalos según la licencia de cada fuente y cita al editor.",
    dl: {
      observations: "Todas las cifras de criminalidad registrada, de todas las regiones",
      factors: "Quién: detenciones, condenas y prisión por grupos, con las poblaciones de referencia",
      sources: "Todas las fuentes con la licencia y el enlace",
      caveats: "Todas las advertencias, en tres idiomas",
      byRegion: "Cifras de criminalidad registrada por región",
    },
  },
  en: {
    title: "Sources and method",
    description: "Every crimacasa source with its publisher, licence and link, how rates are worked out, and when two numbers can be compared.",
    lead: (n: number) =>
      `Every number on this site comes from an official, public source. This page lists all ${n} of them, explains how rates are worked out, and says when two numbers can fairly be compared.`,
    toc: { sources: "Sources", method: "Method", caveats: "Caveats", downloads: "Downloads" },
    groups: { es: "Catalonia and Spain", gb: "London and the UK", us: "New York and the USA", ch: "Switzerland", eu: "Rest of Europe" },
    usedFor: "Used for",
    population: "Population",
    measures: (n: number) => (n === 1 ? "1 measure" : `${n} measures`),
    more: (n: number) => `and ${n} more areas`,
    areas: (n: number) => (n === 1 ? "1 area" : `${n} areas`),
    noUse: "No published figure uses it yet.",
    credit: "Credit",
    open: "Open the source",
    rateTitle: "How a rate is made",
    rateFormula: (per: string) => `Cases recorded in a year ÷ residents × ${per}`,
    rateExample: "Cases and residents always come from matching sources and years.",
    gradesTitle: "When two numbers can be compared",
    grades: {
      A: { what: "Same definition and same way of counting, such as homicide, or two regions inside one national statistic.", verdict: "A verdict is given." },
      B: { what: "The same offence from two national sources, with a known difference.", verdict: "A verdict is given and the difference is named beside it." },
      C: { what: "A different stage, unit or definition, and every total of all crime across countries.", verdict: "No verdict. Both numbers are shown as outlines and never ranked." },
    },
    tableSummary: "Every graded combination of sources",
    tableSources: "Sources",
    tableMissing: "Any combination missing from this table is graded C.",
    rulesTitle: "Rules the site follows",
    rules: (min: number, band: string) => [
      "Each region's figure comes from one source. Two sources are never blended into one number.",
      "A comparison uses the latest year both regions have.",
      `Fewer than ${min} cases in a year: the area is hatched, marked ≈, and gets no verdict. Homicide also uses a 3-year average.`,
      `A difference under ${band} reads "about the same".`,
      "Nationality is compared with nationality, and birthplace with birthplace. A mixed comparison is labelled as mixed.",
      "The newest year is marked provisional when the publisher says it is.",
      "The site shows what was recorded. It makes no forecasts.",
    ],
    caveatsLead: "Each caveat has its own entry; the line beside a figure links here.",
    severity: { info: "Note", warn: "Caution", strong: "Important" },
    publisherNote: "Publisher's note",
    downloadsLead: "The site's data as it is shown, in CSV files. Column names are in English. Reuse it under each source's licence and credit the publisher.",
    dl: {
      observations: "Every recorded-crime figure, for every region",
      factors: "Who: arrests, convictions and prison by group, with the resident populations",
      sources: "Every source with its licence and link",
      caveats: "Every caveat, in three languages",
      byRegion: "Recorded-crime figures by region",
    },
  },
} satisfies L<unknown>;
