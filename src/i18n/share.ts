// Strings for the share sheet and the share images (WP9). Verdicts come from verdictLine in common.ts,
// and split group names from groupLabel there, so the page, the share text and the image word them identically.
import type { Locale } from "../i18n.ts";
import type { Factor } from "../lib/types.ts";

type L<T> = Record<Locale, T>;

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
    residentsBar: "Residents",
    residents: "dels residents",
    unknown: "Desconegut",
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
    residentsBar: "Residentes",
    residents: "de los residentes",
    unknown: "Desconocido",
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
    residentsBar: "Residents",
    residents: "of residents",
    unknown: "Unknown",
  },
} satisfies L<Record<string, unknown>>;

/** A stage as it follows a percentage in a sentence: "53.2% of arrests". */
export const stageOf: L<Record<Factor["stage"], string>> = {
  ca: { arrests: "de les detencions", convictions: "de les condemnes", prison: "de la població reclusa", survey: "de les persones enquestades" },
  es: { arrests: "de las detenciones", convictions: "de las condenas", prison: "de la población reclusa", survey: "de las personas encuestadas" },
  en: { arrests: "of arrests", convictions: "of convictions", prison: "of the prison population", survey: "of survey respondents" },
};
