// Strings for the share sheet and the share images (WP9). Verdicts come from verdictLine in common.ts,
// so the page, the share text and the image word them identically.
import type { Locale } from "../i18n.ts";
import type { Factor } from "../lib/types.ts";

type L<T> = Record<Locale, T>;
type FactorStage = Factor["stage"];

export const share = {
  ca: {
    share: "Comparteix",
    shareOn: "Comparteix a",
    copy: "Copia l'enllaç",
    copied: "Enllaç copiat",
    download: "Descarrega la imatge",
    comparisons: (n: number) => `${n} ${n === 1 ? "comparació" : "comparacions"}`,
    sameBasis: (basis: string) => `Mateixa base: ${basis}`,
    source: "Font",
    residentsBar: "Part dels residents",
    residents: "dels residents",
  },
  es: {
    share: "Compartir",
    shareOn: "Compartir en",
    copy: "Copiar el enlace",
    copied: "Enlace copiado",
    download: "Descargar la imagen",
    comparisons: (n: number) => `${n} ${n === 1 ? "comparación" : "comparaciones"}`,
    sameBasis: (basis: string) => `Misma base: ${basis}`,
    source: "Fuente",
    residentsBar: "Parte de los residentes",
    residents: "de los residentes",
  },
  en: {
    share: "Share",
    shareOn: "Share on",
    copy: "Copy link",
    copied: "Link copied",
    download: "Download image",
    comparisons: (n: number) => `${n} ${n === 1 ? "comparison" : "comparisons"}`,
    sameBasis: (basis: string) => `Same basis: ${basis}`,
    source: "Source",
    residentsBar: "Share of residents",
    residents: "of residents",
  },
} satisfies L<Record<string, unknown>>;

/** Bar label for a group's share at one stage. */
export const stageBar: L<Record<FactorStage, string>> = {
  ca: { arrests: "Part de les detencions", convictions: "Part de les condemnes", prison: "Part de la població reclusa", survey: "Part de les persones enquestades" },
  es: { arrests: "Parte de las detenciones", convictions: "Parte de las condenas", prison: "Parte de la población reclusa", survey: "Parte de las personas encuestadas" },
  en: { arrests: "Share of arrests", convictions: "Share of convictions", prison: "Share of the prison population", survey: "Share of survey respondents" },
};

/** The same, as it follows a percentage in a sentence: "51.8% of the prison population". */
export const stageOf: L<Record<FactorStage, string>> = {
  ca: { arrests: "de les detencions", convictions: "de les condemnes", prison: "de la població reclusa", survey: "de les persones enquestades" },
  es: { arrests: "de las detenciones", convictions: "de las condenas", prison: "de la población reclusa", survey: "de las personas encuestadas" },
  en: { arrests: "of arrests", convictions: "of convictions", prison: "of the prison population", survey: "of survey respondents" },
};

/** Names of the factor groups; an unknown group falls back to its basis label. */
export const groups: L<Record<string, string>> = {
  ca: { foreign: "Persones estrangeres", "born-abroad": "Persones nascudes a l'estranger" },
  es: { foreign: "Personas extranjeras", "born-abroad": "Personas nacidas en el extranjero" },
  en: { foreign: "Foreign nationals", "born-abroad": "People born abroad" },
};
