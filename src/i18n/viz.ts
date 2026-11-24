// Strings for the figures and honesty kit (src/components/viz). Shared labels such as "Data", grade names,
// stages and bases come from src/i18n/common.ts so every page words them the same way.
import type { Locale } from "../i18n.ts";
import { afterPreposition } from "./common.ts";

export const viz = {
  ca: {
    close: "Tanca",
    sources: "Fonts",
    method: "Fonts i mètode",
    caveats: "Advertiments",
    licence: "Llicència",
    boundaries: "Límits del mapa",
    csv: "Descarrega CSV",
    grade: "Comparabilitat",
    basis: "Base",
    few: "≈ menys de 20 casos: la xifra pot variar molt d'un any a l'altre.",
    notRanked: "No comparable: no es classifica",
    pooled: (from: number, to: number) => `mitjana ${from}–${to}`,
    provisional: "provisional",
    sameBasis: (basis: string) => `Mateixa base: ${basis.toLowerCase()} als dos costats`,
    mixedBasis: (top: string, bottom: string) => `Base mixta: ${top.toLowerCase()} a dalt, ${bottom.toLowerCase()} a baix`,
    otherChoice: (label: string, share: string) => `Línia discontínua: l'altra opció, ${label.toLowerCase()} (${share})`,
    ratioOf: "vegades la proporció de residents",
    residents: "Residents",
    over: "Sobrerepresentats",
    under: "Infrarepresentats",
    trend: (series: string) => `Evolució: ${series}`,
  },
  es: {
    close: "Cerrar",
    sources: "Fuentes",
    method: "Fuentes y método",
    caveats: "Advertencias",
    licence: "Licencia",
    boundaries: "Límites del mapa",
    csv: "Descargar CSV",
    grade: "Comparabilidad",
    basis: "Base",
    few: "≈ menos de 20 casos: la cifra puede variar mucho de un año a otro.",
    notRanked: "No comparable: no se clasifica",
    pooled: (from: number, to: number) => `media ${from}–${to}`,
    provisional: "provisional",
    sameBasis: (basis: string) => `Misma base: ${basis.toLowerCase()} en los dos lados`,
    mixedBasis: (top: string, bottom: string) => `Base mixta: ${top.toLowerCase()} arriba, ${bottom.toLowerCase()} abajo`,
    otherChoice: (label: string, share: string) => `Línea discontinua: la otra opción, ${label.toLowerCase()} (${share})`,
    ratioOf: "veces la proporción de residentes",
    residents: "Residentes",
    over: "Sobrerrepresentados",
    under: "Infrarrepresentados",
    trend: (series: string) => `Evolución: ${series}`,
  },
  en: {
    close: "Close",
    sources: "Sources",
    method: "Sources and method",
    caveats: "Caveats",
    licence: "Licence",
    boundaries: "Map boundaries",
    csv: "Download CSV",
    grade: "Comparability",
    basis: "Basis",
    few: "≈ fewer than 20 cases: the figure can swing a lot from year to year.",
    notRanked: "Not comparable: not ranked",
    pooled: (from: number, to: number) => `${from}–${to} average`,
    provisional: "provisional",
    sameBasis: (basis: string) => `Same basis: ${basis.toLowerCase()} on both sides`,
    mixedBasis: (top: string, bottom: string) => `Mixed basis: ${top.toLowerCase()} above, ${bottom.toLowerCase()} below`,
    otherChoice: (label: string, share: string) => `Dashed line: the other choice, ${label.toLowerCase()} (${share})`,
    ratioOf: "times the residents' share",
    residents: "Residents",
    over: "Over-represented",
    under: "Under-represented",
    trend: (series: string) => `Trend: ${series}`,
  },
} satisfies Record<Locale, Record<string, unknown>>;

// The local and foreign split. Group names, "counted" and separation labels are shared: src/i18n/common.ts.
type SplitStrings = {
  otherCountries: string;
  foreignSide: Record<"nationality" | "residence" | "birth" | "background", string>;
  group: string;
  count: string;
  residents: string;
  ratio: string;
  basisTag: (basis: string) => string;
  none: string;
  people: string;
  ratioNote: (word: string) => string;
  dashNote: string;
  hatchNote: string;
  unknownNote: (share: string) => string;
  notRecordedText: string;
};

export const split: Record<Locale, SplitStrings> = {
  ca: {
    otherCountries: "Altres països",
    foreignSide: { nationality: "Estrangers", residence: "Estrangers", birth: "Nascuts a l'estranger", background: "Origen migratori" },
    group: "Grup",
    count: "Casos",
    residents: "Residents",
    ratio: "Ràtio",
    basisTag: (basis) => `Base: ${basis.toLowerCase()}`,
    none: "cap",
    people: "persones",
    ratioNote: (word) => `Ràtio: proporció de ${word} ÷ proporció de residents.`,
    dashNote: "– Sense ràtio: menys de 20 casos, o un grup per sota del 0,5 % dels residents, on la ràtio mostraria sobretot qui està empadronat i qui no.",
    hatchNote: "Ratllat: no hi ha població resident amb què comparar.",
    unknownNote: (share) => `El ${share} no té el grup registrat i no es compta.`,
    notRecordedText: "Aquesta font no registra la nacionalitat, el país de naixement ni la situació de residència. El web no mostra cap divisió ni la substitueix per la raça.",
  },
  es: {
    otherCountries: "Otros países",
    foreignSide: { nationality: "Extranjeros", residence: "Extranjeros", birth: "Nacidos en el extranjero", background: "Origen migratorio" },
    group: "Grupo",
    count: "Casos",
    residents: "Residentes",
    ratio: "Ratio",
    basisTag: (basis) => `Base: ${basis.toLowerCase()}`,
    none: "ninguno",
    people: "personas",
    ratioNote: (word) => `Ratio: proporción de ${word} ÷ proporción de residentes.`,
    dashNote: "– Sin ratio: menos de 20 casos, o un grupo por debajo del 0,5 % de los residentes, donde la ratio mostraría sobre todo quién está empadronado y quién no.",
    hatchNote: "Rayado: no hay población residente con la que comparar.",
    unknownNote: (share) => `El ${share} no tiene el grupo registrado y no se cuenta.`,
    notRecordedText: "Esta fuente no registra la nacionalidad, el país de nacimiento ni la situación de residencia. La web no muestra ninguna división ni la sustituye por la raza.",
  },
  en: {
    otherCountries: "Other countries",
    foreignSide: { nationality: "Foreign nationals", residence: "Foreign nationals", birth: "Born abroad", background: "Migration background" },
    group: "Group",
    count: "Cases",
    residents: "Residents",
    ratio: "Ratio",
    basisTag: (basis) => `Basis: ${basis.toLowerCase()}`,
    none: "none",
    people: "people",
    ratioNote: (word) => `Ratio: share of ${word} ÷ share of residents.`,
    dashNote: "– No ratio: fewer than 20 cases, or a group under 0.5% of residents, where a ratio would mostly show who is and is not registered.",
    hatchNote: "Hatched: no resident population to compare with.",
    unknownNote: (share) => `${share} have no recorded group and are left out.`,
    notRecordedText: "This source records no nationality, country of birth or residence status. The site shows no split and does not put race in its place.",
  },
};

// The panel under the map for the selected area (SplitPanel).
type PanelStrings = {
  notCrimes: string;
  noSplitHere: (area: string, used: string) => string;
  allOffences: (measure: string) => string;
  recordedVsArrests: (place: string, recorded: string, measure: string, year: number, arrests: string) => string;
  topTitle: (place: string, year: number) => string;
  groupsTitle: string;
  ofArrests: string;
  who: (place: string) => string;
};

export const panel: Record<Locale, PanelStrings> = {
  ca: {
    notCrimes: "Proporció de detencions, no de delictes",
    noSplitHere: (area, used) => `Cap font publica les detencions per nacionalitat ${afterPreposition("ca", "a", area)}, així que la seva columna del mapa no té colors. Aquestes xifres són ${afterPreposition("ca", "de", used)}, la zona més petita que les publica.`,
    allOffences: (measure) => `No hi ha divisió per a ${measure.toLowerCase()}: es mostren tots els delictes.`,
    recordedVsArrests: (place, recorded, measure, year, arrests) =>
      `${place} va registrar ${recorded} fets de ${measure.toLowerCase()} el ${year} i va fer ${arrests} detencions per aquests fets.`,
    topTitle: (place, year) => `Nacionalitats estrangeres més freqüents · ${place}, tots els delictes, ${year}`,
    groupsTitle: "Grups",
    ofArrests: "de les detencions",
    who: (place) => `Qui va ser detingut ${afterPreposition("ca", "a", place)}`,
  },
  es: {
    notCrimes: "Proporción de detenciones, no de delitos",
    noSplitHere: (area, used) => `Ninguna fuente publica las detenciones por nacionalidad ${afterPreposition("es", "en", area)}, así que su columna del mapa no lleva colores. Estas cifras son ${afterPreposition("es", "de", used)}, la zona más pequeña que las publica.`,
    allOffences: (measure) => `No hay división para ${measure.toLowerCase()}: se muestran todos los delitos.`,
    recordedVsArrests: (place, recorded, measure, year, arrests) =>
      `${place} registró ${recorded} hechos de ${measure.toLowerCase()} en ${year} e hizo ${arrests} detenciones por ellos.`,
    topTitle: (place, year) => `Nacionalidades extranjeras más frecuentes · ${place}, todos los delitos, ${year}`,
    groupsTitle: "Grupos",
    ofArrests: "de las detenciones",
    who: (place) => `Quién fue detenido ${afterPreposition("es", "en", place)}`,
  },
  en: {
    notCrimes: "Share of arrests, not of crimes",
    noSplitHere: (area, used) => `No source publishes arrests by nationality ${afterPreposition("en", "for", area)}, so its column on the map has no colours. These figures are for ${used}, the smallest area that publishes them.`,
    allOffences: (measure) => `No split for ${measure.toLowerCase()}: showing all offences instead.`,
    recordedVsArrests: (place, recorded, measure, year, arrests) =>
      `${place} recorded ${recorded} ${measure.toLowerCase()} offences in ${year} and made ${arrests} arrests for them.`,
    topTitle: (place, year) => `Largest foreign nationalities · ${place}, all offences, ${year}`,
    groupsTitle: "Groups",
    ofArrests: "of arrests",
    who: (place) => `Who was arrested ${afterPreposition("en", "in", place)}`,
  },
};
