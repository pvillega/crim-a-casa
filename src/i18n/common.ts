// Strings more than one work package needs: grade, stage, basis and tier names, and the one-line verdict,
// which the duel page, the share text and the share image must word identically.
import type { Locale } from "../i18n.ts";
import type { Duel } from "../lib/compare.ts";
import type { Basis, Grade, Tier } from "../lib/types.ts";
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
  return { ca: `${r} més alt a ${where}`, es: `${r} más alto en ${where}`, en: `${r} higher in ${where}` }[lang];
}
