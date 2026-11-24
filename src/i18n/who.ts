// Strings for the Who pages (WP12). Group, stage, basis, "counted" and separation labels are shared and come
// from src/i18n/common.ts; split chart strings come from src/i18n/viz.ts. Wording follows the design:
// "foreign nationals" (estrangers, extranjeros), never "immigrants" except for migration background.
import type { Locale } from "../i18n.ts";
import type { Basis } from "../lib/types.ts";
import { afterPreposition } from "./common.ts";

type WhoStrings = {
  title: (place: string) => string;
  lede: string;
  splitHeading: string;
  stage: string;
  variant: string;
  offence: string;
  allOffences: string;
  figTitle: (stage: string, measure: string | null, place: string, year: number) => string;
  /** "Foreign nationals are 53.2% of arrests for theft and 18.7% of residents." */
  summary: (basis: Basis, share: string, stageOf: string, measure: string | null, residents: string | null, known?: boolean) => string;
  /** "Foreign nationals are 28.4% of arrests; they are 23.3% of residents by nationality, or 40.6% by country of birth." */
  summaryBases: (basis: Basis, share: string, stageOf: string, measure: string | null, residents: { share: string; basis: Basis }[], known?: boolean) => string;
  /** After the stage, where some records have no basis recorded: "with a known nationality". */
  known: Record<Basis, string>;
  notSeparated: (share: string) => string;
  swiss: (share: string) => string;
  swissLink: string;
  separated: (all: string, residents: string, nonResidents: string, place: string) => string;
  offenceNote: (groups: string) => string;
  splitLimits: string;
  ageHeading: string;
  ratesIntro: (per: string) => string;
  rateGroup: string;
  rate: string;
  rateRest: string;
  adjusted: Record<"residents-only" | "age-sex", (share: string, residents: string) => string>;
  noAdjust: (place: string) => string;
  noSplit: (place: string, other: string) => string;
  noSplitAnywhere: (place: string) => string;
  otherWho: (place: string) => string;
  shareText: (place: string) => string;
};

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

const KNOWN: Record<Locale, Record<Basis, string>> = {
  ca: { nationality: "amb la nacionalitat coneguda", residence: "amb la residència coneguda", birth: "amb el país de naixement conegut", background: "amb l'origen conegut" },
  es: { nationality: "con la nacionalidad conocida", residence: "con la residencia conocida", birth: "con el país de nacimiento conocido", background: "con el origen conocido" },
  en: { nationality: "with a known nationality", residence: "with a known residence status", birth: "with a known country of birth", background: "with a known background" },
};

export const who: Record<Locale, WhoStrings> = {
  ca: {
    title: (place) => `Qui es compta: ${place}`,
    lede: "Nacionals, estrangers residents i estrangers que no hi viuen, entre les persones detingudes, condemnades o empresonades, cada grup al costat de la seva proporció de residents.",
    splitHeading: "Locals i estrangers",
    stage: "Etapa",
    variant: "Base",
    offence: "Delicte",
    allOffences: "Tots",
    figTitle: (stage, measure, place, year) => `${stage}${measure ? ` per ${lower(measure)}` : ""} · ${place}, ${year}`,
    known: KNOWN.ca,
    summary: (basis, share, stageOf, measure, residents, known) =>
      `${{ nationality: "Els estrangers són", residence: "Els estrangers són", birth: "Les persones nascudes a l'estranger són", background: "Les persones d'origen migratori són" }[basis]} el ${share} ${stageOf}${measure ? ` per ${lower(measure)}` : ""}${known ? ` ${KNOWN.ca[basis]}` : ""}${residents ? ` i el ${residents} dels residents` : ""}.`,
    summaryBases: (basis, share, stageOf, measure, residents, known) => {
      const by = { nationality: "per nacionalitat", residence: "per residència", birth: "per país de naixement", background: "per origen" };
      const [first, ...rest] = residents;
      return `${{ nationality: "Els estrangers són", residence: "Els estrangers són", birth: "Les persones nascudes a l'estranger són", background: "Les persones d'origen migratori són" }[basis]} el ${share} ${stageOf}${measure ? ` per ${lower(measure)}` : ""}${known ? ` ${KNOWN.ca[basis]}` : ""}; són el ${first.share} dels residents ${by[first.basis]}${rest.map((r) => `, o el ${r.share} ${by[r.basis]}`).join("")}.`;
    },
    notSeparated: (share) => `La font només registra la nacionalitat, així que aquest ${share} barreja residents, turistes i persones no empadronades.`,
    swiss: (share) => `A Suïssa, on es compten per separat, el ${share} de totes les persones investigades no hi resideixen.`,
    swissLink: "Qui es compta a Suïssa",
    separated: (all, residents, nonResidents, place) =>
      `Tots els estrangers junts són ${all} la seva proporció de residents. Els estrangers residents sols són ${residents}: el ${nonResidents} de totes les persones comptades no viuen ${afterPreposition("ca", "a", place)}.`,
    offenceNote: (groups) => `Per delicte, la font només publica ${groups}; el desglossament per origen és per al total de delictes.`,
    splitLimits: "Què no pot dir aquesta divisió",
    ageHeading: "Edat i sexe",
    ratesIntro: (per) => `L'oficina d'estadística publica taxes per cada ${per} habitants de cada grup, que no depenen de la proporció de residents:`,
    rateGroup: "Grup",
    rate: "Taxa del grup",
    rateRest: "Resta de residents",
    adjusted: {
      "residents-only": (share, residents) => `Només residents: ${share}, davant el ${residents} dels residents.`,
      "age-sex": (share, residents) => `Ajustat per edat i sexe: ${share}, davant el ${residents} dels residents.`,
    },
    noAdjust: (place) => `Cap de les fonts ${afterPreposition("ca", "de", place)} que fa servir aquesta pàgina no publica xifres per edat i sexe, així que res del que hi ha aquí no està ajustat.`,
    noSplit: (place, other) => `Cap font publica aquesta divisió ${afterPreposition("ca", "per a", place)}. La regió més gran més propera que en té és ${other}.`,
    noSplitAnywhere: (place) => `Encara no hi ha cap font que publiqui una divisió per nacionalitat ${afterPreposition("ca", "per a", place)}.`,
    otherWho: (place) => `Qui es compta: ${place}`,
    shareText: (place) => `Qui es compta: locals i estrangers ${afterPreposition("ca", "a", place)}.`,
  },
  es: {
    title: (place) => `A quién se cuenta: ${place}`,
    lede: "Nacionales, extranjeros residentes y extranjeros que no viven aquí, entre las personas detenidas, condenadas o en prisión, cada grupo junto a su proporción de residentes.",
    splitHeading: "Locales y extranjeros",
    stage: "Etapa",
    variant: "Base",
    offence: "Delito",
    allOffences: "Todos",
    figTitle: (stage, measure, place, year) => `${stage}${measure ? ` por ${lower(measure)}` : ""} · ${place}, ${year}`,
    known: KNOWN.es,
    summary: (basis, share, stageOf, measure, residents, known) =>
      `${{ nationality: "Los extranjeros son", residence: "Los extranjeros son", birth: "Las personas nacidas en el extranjero son", background: "Las personas de origen migratorio son" }[basis]} el ${share} ${stageOf}${measure ? ` por ${lower(measure)}` : ""}${known ? ` ${KNOWN.es[basis]}` : ""}${residents ? ` y el ${residents} de los residentes` : ""}.`,
    summaryBases: (basis, share, stageOf, measure, residents, known) => {
      const by = { nationality: "por nacionalidad", residence: "por residencia", birth: "por país de nacimiento", background: "por origen" };
      const [first, ...rest] = residents;
      return `${{ nationality: "Los extranjeros son", residence: "Los extranjeros son", birth: "Las personas nacidas en el extranjero son", background: "Las personas de origen migratorio son" }[basis]} el ${share} ${stageOf}${measure ? ` por ${lower(measure)}` : ""}${known ? ` ${KNOWN.es[basis]}` : ""}; son el ${first.share} de los residentes ${by[first.basis]}${rest.map((r) => `, o el ${r.share} ${by[r.basis]}`).join("")}.`;
    },
    notSeparated: (share) => `La fuente solo registra la nacionalidad, así que este ${share} mezcla residentes, turistas y personas no empadronadas.`,
    swiss: (share) => `En Suiza, donde se cuentan por separado, el ${share} de todas las personas investigadas no residen allí.`,
    swissLink: "A quién se cuenta en Suiza",
    separated: (all, residents, nonResidents, place) =>
      `Todos los extranjeros juntos son ${all} su proporción de residentes. Los extranjeros residentes solos son ${residents}: el ${nonResidents} de todas las personas contadas no viven ${afterPreposition("es", "en", place)}.`,
    offenceNote: (groups) => `Por delito, la fuente solo publica ${groups}; el desglose por origen es para el total de delitos.`,
    splitLimits: "Qué no puede decir esta división",
    ageHeading: "Edad y sexo",
    ratesIntro: (per) => `La oficina de estadística publica tasas por cada ${per} residentes de cada grupo, que no dependen de la proporción de residentes:`,
    rateGroup: "Grupo",
    rate: "Tasa del grupo",
    rateRest: "Resto de residentes",
    adjusted: {
      "residents-only": (share, residents) => `Solo residentes: ${share}, frente al ${residents} de los residentes.`,
      "age-sex": (share, residents) => `Ajustado por edad y sexo: ${share}, frente al ${residents} de los residentes.`,
    },
    noAdjust: (place) => `Ninguna fuente ${afterPreposition("es", "de", place)} que usa esta página publica cifras por edad y sexo, así que nada de lo que hay aquí está ajustado.`,
    noSplit: (place, other) => `Ninguna fuente publica esta división ${afterPreposition("es", "para", place)}. La región más grande más cercana que la tiene es ${other}.`,
    noSplitAnywhere: (place) => `Todavía no hay ninguna fuente que publique una división por nacionalidad ${afterPreposition("es", "para", place)}.`,
    otherWho: (place) => `A quién se cuenta: ${place}`,
    shareText: (place) => `A quién se cuenta: locales y extranjeros ${afterPreposition("es", "en", place)}.`,
  },
  en: {
    title: (place) => `Who is counted: ${place}`,
    lede: "Nationals, foreign residents and foreign nationals who do not live there, among people arrested, convicted or in prison, each beside its share of residents.",
    splitHeading: "Locals and foreign nationals",
    stage: "Stage",
    variant: "Basis",
    offence: "Offence",
    allOffences: "All",
    figTitle: (stage, measure, place, year) => `${stage}${measure ? ` for ${lower(measure)}` : ""} · ${place}, ${year}`,
    known: KNOWN.en,
    summary: (basis, share, stageOf, measure, residents, known) =>
      `${{ nationality: "Foreign nationals are", residence: "Foreign nationals are", birth: "People born abroad are", background: "People with a migration background are" }[basis]} ${share} ${stageOf}${measure ? ` for ${lower(measure)}` : ""}${known ? ` ${KNOWN.en[basis]}` : ""}${residents ? ` and ${residents} of residents` : ""}.`,
    summaryBases: (basis, share, stageOf, measure, residents, known) => {
      const by = { nationality: "by nationality", residence: "by residence", birth: "by country of birth", background: "by background" };
      const [first, ...rest] = residents;
      return `${{ nationality: "Foreign nationals are", residence: "Foreign nationals are", birth: "People born abroad are", background: "People with a migration background are" }[basis]} ${share} ${stageOf}${measure ? ` for ${lower(measure)}` : ""}${known ? ` ${KNOWN.en[basis]}` : ""}; they are ${first.share} of residents ${by[first.basis]}${rest.map((r) => `, or ${r.share} ${by[r.basis]}`).join("")}.`;
    },
    notSeparated: (share) => `The source records nationality only, so this ${share} mixes residents, tourists and people not registered as residents.`,
    swiss: (share) => `In Switzerland, where they are counted separately, ${share} of all suspects do not live there.`,
    swissLink: "Who is counted in Switzerland",
    separated: (all, residents, nonResidents, place) =>
      `All foreign nationals together are ${all} their share of residents. Foreign residents alone are ${residents}: ${nonResidents} of everyone counted do not live ${afterPreposition("en", "in", place)}.`,
    offenceNote: (groups) => `By offence, the source publishes only ${groups}; the breakdown by origin is for all offences together.`,
    splitLimits: "What this split cannot tell you",
    ageHeading: "Age and sex",
    ratesIntro: (per) => `The statistics office publishes rates per ${per} residents of each group, which do not depend on the share of residents:`,
    rateGroup: "Group",
    rate: "Group rate",
    rateRest: "Other residents",
    adjusted: {
      "residents-only": (share, residents) => `Residents only: ${share}, against ${residents} of residents.`,
      "age-sex": (share, residents) => `Adjusted for age and sex: ${share}, against ${residents} of residents.`,
    },
    noAdjust: (place) => `No source this page uses ${afterPreposition("en", "for", place)} publishes figures by age and sex, so nothing here is adjusted.`,
    noSplit: (place, other) => `No source publishes this split ${afterPreposition("en", "for", place)}. The nearest larger region that has one is ${other}.`,
    noSplitAnywhere: (place) => `No source publishes a split by nationality ${afterPreposition("en", "for", place)} yet.`,
    otherWho: (place) => `Who is counted: ${place}`,
    shareText: (place) => `Who is counted: locals and foreign nationals in ${place}.`,
  },
};
