// Strings more than one work package needs: grade, stage, basis, tier and split-group names, and the one-line
// verdict, which the duel page, the share text and the share image must word identically.
import type { Locale } from "../i18n.ts";
import type { Duel } from "../lib/compare.ts";
import type { Basis, CountUnit, Grade, Group, GroupId, Tier } from "../lib/types.ts";
import { formatRatio } from "../lib/format.ts";

type L<T> = Record<Locale, T>;

export const grades: L<Record<Grade, { label: string; meaning: string }>> = {
  ca: {
    A: { label: "A", meaning: "Comparació directa" },
    B: { label: "B", meaning: "Comparació propera" },
    C: { label: "C", meaning: "No comparable" },
  },
  es: {
    A: { label: "A", meaning: "Comparación directa" },
    B: { label: "B", meaning: "Comparación cercana" },
    C: { label: "C", meaning: "No comparable" },
  },
  en: {
    A: { label: "A", meaning: "Like for like" },
    B: { label: "B", meaning: "Close match" },
    C: { label: "C", meaning: "Not comparable" },
  },
};

// The basis chips. "population" is a denominator source, not a chip.
export const stages: L<Record<"recorded" | "arrests" | "convictions" | "prison" | "survey", string>> = {
  ca: { recorded: "Fets registrats", arrests: "Detencions", convictions: "Condemnes", prison: "Presó", survey: "Enquesta" },
  es: { recorded: "Hechos registrados", arrests: "Detenciones", convictions: "Condenas", prison: "Prisión", survey: "Encuesta" },
  en: { recorded: "Recorded crime", arrests: "Arrests", convictions: "Convictions", prison: "Prison", survey: "Survey" },
};

export const bases: L<Record<Basis, string>> = {
  ca: { nationality: "Nacionalitat", birth: "País de naixement", background: "Origen migratori", residence: "Situació de residència" },
  es: { nationality: "Nacionalidad", birth: "País de nacimiento", background: "Origen migratorio", residence: "Situación de residencia" },
  en: { nationality: "Nationality", birth: "Country of birth", background: "Migration background", residence: "Residence group" },
};

export const tiers: L<Record<Exclude<Tier, "none">, string>> = {
  ca: { L: "Mida Catalunya", M: "Mida província de Barcelona", S: "Mida ciutat de Barcelona" },
  es: { L: "Tamaño Cataluña", M: "Tamaño provincia de Barcelona", S: "Tamaño ciudad de Barcelona" },
  en: { L: "Catalonia-sized", M: "Barcelona province-sized", S: "Barcelona city-sized" },
};

export const common = {
  ca: { data: "Dades", sources: "Fonts", howToRead: "Com llegir-ho", noVerdict: "Sense veredicte", share: "Comparteix" },
  es: { data: "Datos", sources: "Fuentes", howToRead: "Cómo leerlo", noVerdict: "Sin veredicto", share: "Compartir" },
  en: { data: "Data", sources: "Sources", howToRead: "How to read this", noVerdict: "No verdict", share: "Share" },
} satisfies L<Record<string, string>>;

/**
 * The one-line verdict for a duel, such as "5.1× higher in New York City".
 * `names` are the two regions' names in `lang`, in the duel's a/b order.
 */
export function verdictLine(lang: Locale, duel: Duel, names: { a: string; b: string }): string {
  const v = duel.verdict;
  if (v.kind === "none") {
    const why = {
      ca: { "not-comparable": "les dades no són comparables", "few-events": "hi ha massa pocs casos" },
      es: { "not-comparable": "los datos no son comparables", "few-events": "hay demasiados pocos casos" },
      en: { "not-comparable": "the figures are not comparable", "few-events": "there are too few cases" },
    }[lang][v.reason];
    return `${common[lang].noVerdict}: ${why}`;
  }
  if (v.kind === "same") return { ca: "Aproximadament igual", es: "Aproximadamente igual", en: "About the same" }[lang];
  const where = v.side === "a" ? names.a : names.b;
  const r = formatRatio(lang, v.ratio);
  return {
    ca: `${r} més alt ${afterPreposition("ca", "a", where)}`,
    es: `${r} más alto ${afterPreposition("es", "en", where)}`,
    en: `${r} higher ${afterPreposition("en", "in", where)}`,
  }[lang];
}

const commonNouns: L<Record<string, string>> = {
  ca: { Província: "la província", Cantó: "el cantó", Comtat: "el comtat" },
  es: { Provincia: "la provincia", Cantón: "el cantón", Condado: "el condado" },
  en: { Canton: "the canton" },
};

/**
 * A place name after a preposition, inside a sentence. Names are stored as labels ("El Bronx", "The Bronx"),
 * so the article turns lower case and contracts where the language requires: "a El Bronx" → "al Bronx",
 * "de El Bronx" → "del Bronx", "de Àustria" → "d'Àustria", "in The Bronx" → "in the Bronx".
 */
export function afterPreposition(lang: Locale, prep: string, name: string): string {
  const m = /^(El|La|Els|Les|Los|Las|The|L')(\s?)(.*)$/.exec(name);
  let rest = m ? `${m[1].toLowerCase()}${m[2]}${m[3]}` : name;
  // Labels that open with a common noun take its article in a sentence: "a la província de Barcelona".
  const noun = /^(\S+) /.exec(rest)?.[1];
  const article = noun && commonNouns[lang][noun];
  if (article) rest = `${article} ${rest.slice(noun.length + 1)}`;
  if (lang === "ca") {
    const contracted = { a: "al", de: "del", per: "pel" }[prep];
    if (contracted && /^el /.test(rest)) return `${contracted} ${rest.slice(3)}`;
    if (contracted && /^els /.test(rest)) return `${contracted}s ${rest.slice(4)}`;
    if (prep === "de" && /^[aeiouàèéíòóúh]/i.test(rest)) return `d'${rest}`;
  }
  if (lang === "es") {
    const contracted = { a: "al", de: "del" }[prep];
    if (contracted && /^el /.test(rest)) return `${contracted} ${rest.slice(3)}`;
  }
  return `${prep} ${rest}`;
}

// Who page split. Wording follows the design's default: "foreign nationals" (estrangers, extranjeros);
// "immigrants" only where a source measures migration background. pvillega may change it here, in one place.
export const groups: L<Record<GroupId, string>> = {
  ca: {
    nationals: "Nacionals",
    foreign: "Estrangers",
    africa: "Àfrica",
    americas: "Amèrica",
    asia: "Àsia",
    europe: "Europa",
    oceania: "Oceania",
    other: "Altres",
    "foreign-residents": "Estrangers residents",
    asylum: "Població en procés d'asil",
    "non-residents": "Estrangers no residents",
    protected: "Persones amb protecció",
    "illegal-stay": "Estada irregular",
    "other-legal-stay": "Altres estades legals",
    "native-background": "Origen autòcton",
    "first-generation": "Nascuts a l'estranger",
    "second-generation": "Fills de pares nascuts a l'estranger",
  },
  es: {
    nationals: "Nacionales",
    foreign: "Extranjeros",
    africa: "África",
    americas: "América",
    asia: "Asia",
    europe: "Europa",
    oceania: "Oceanía",
    other: "Otros",
    "foreign-residents": "Extranjeros residentes",
    asylum: "Población en proceso de asilo",
    "non-residents": "Extranjeros no residentes",
    protected: "Personas con protección",
    "illegal-stay": "Estancia irregular",
    "other-legal-stay": "Otras estancias legales",
    "native-background": "Origen autóctono",
    "first-generation": "Nacidos en el extranjero",
    "second-generation": "Hijos de padres nacidos en el extranjero",
  },
  en: {
    nationals: "Nationals",
    foreign: "Foreign nationals",
    africa: "Africa",
    americas: "The Americas",
    asia: "Asia",
    europe: "Europe",
    oceania: "Oceania",
    other: "Other",
    "foreign-residents": "Foreign residents",
    asylum: "Asylum population",
    "non-residents": "Foreign non-residents",
    protected: "Protected status",
    "illegal-stay": "Irregular stay",
    "other-legal-stay": "Other legal stay",
    "native-background": "Native background",
    "first-generation": "Born abroad",
    "second-generation": "Born here to parents born abroad",
  },
};

// Names for groups written before the split; WP1 replaces the Spanish ones, then only non-citizen stays.
const legacyGroups: L<Record<string, string>> = {
  ca: { "non-citizen": "No ciutadans", eu: "Unió Europea", "rest-of-europe": "Resta d'Europa" },
  es: { "non-citizen": "No ciudadanos", eu: "Unión Europea", "rest-of-europe": "Resto de Europa" },
  en: { "non-citizen": "Non-citizens", eu: "European Union", "rest-of-europe": "Rest of Europe" },
};

const intlLocale: Record<Locale, string> = { ca: "ca", es: "es", en: "en-GB" };
const countryNames = Object.fromEntries(
  (["ca", "es", "en"] as const).map((l) => [l, new Intl.DisplayNames([intlLocale[l]], { type: "region" })]),
) as Record<Locale, Intl.DisplayNames>;

/** Name of a split group: a fixed group, or a country code such as "ma" → "Marroc", "Marruecos", "Morocco". */
export function groupLabel(lang: Locale, group: Group): string {
  if (group in groups[lang]) return groups[lang][group as GroupId];
  if (/^[a-z]{2}$/.test(group)) return countryNames[lang].of(group.toUpperCase()) ?? group.toUpperCase();
  const legacy = legacyGroups[lang][group];
  return legacy ?? group.charAt(0).toUpperCase() + group.slice(1).replace(/-/g, " ");
}

/** What a split counts, for the tag above the bars. */
export const counted: L<Record<CountUnit, string>> = {
  ca: { people: "Compta persones", events: "Compta fets, no persones", offences: "Compta delictes, no persones" },
  es: { people: "Cuenta personas", events: "Cuenta hechos, no personas", offences: "Cuenta delitos, no personas" },
  en: { people: "Counts people", events: "Counts events, not people", offences: "Counts offences, not people" },
};

/** Whether residents and visitors are separated, for the tag above the bars. */
export const separation: L<Record<"separated" | "not-separated" | "residents-only" | "not-recorded", string>> = {
  ca: {
    separated: "Residents i visitants separats",
    "not-separated": "Residents i visitants no separats",
    "residents-only": "Només residents",
    "not-recorded": "No registrat",
  },
  es: {
    separated: "Residentes y visitantes separados",
    "not-separated": "Residentes y visitantes no separados",
    "residents-only": "Solo residentes",
    "not-recorded": "No registrado",
  },
  en: {
    separated: "Residents and visitors separated",
    "not-separated": "Residents and visitors not separated",
    "residents-only": "Residents only",
    "not-recorded": "Not recorded",
  },
};
