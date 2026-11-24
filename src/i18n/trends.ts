// Strings for the Trends and surprises pages (src/views/Trends.astro and src/components/trends).
import type { Locale } from "../i18n.ts";
import { afterPreposition } from "./common.ts";

export interface TrendsStrings {
  /** Visually hidden page heading; the tab name and the region. */
  heading: (place: string) => string;
  title: (place: string) => string;
  region: string;
  onPage: string;
  evo: string;
  flips: string;
  evoTitle: (place: string, from: number, to: number) => string;
  evoSummary: (place: string) => string;
  since: (change: string, year: number) => string;
  breaks: (years: string) => string;
  fall: string;
  rise: string;
  chart: (series: string) => string;
  offence: string;
  year: string;
  change: string;
  csv: string;
  key: { few: string; provisional: string; breakLine: string };
  how: (first: number, last: number, provisional: number | null) => string[];
  flipsTitle: (place: string) => string;
  flipSummary: string;
  all: (n: number) => string;
  noFlip: (place: string) => string;
  other: string;
  otherLink: (place: string) => string;
}

export const trends: Record<Locale, TrendsStrings> = {
  ca: {
    heading: (p) => `Evolució i sorpreses: ${p}`,
    title: (p) => `Evolució i sorpreses ${afterPreposition("ca", "de", p)}`,
    region: "Regió",
    onPage: "En aquesta pàgina",
    evo: "Evolució",
    flips: "Resultats que es capgiren",
    evoTitle: (p, a, b) => `Evolució: ${p}, ${a}–${b}`,
    evoSummary: (p) => `Fets registrats per la policia ${afterPreposition("ca", "a", p)}, per a cada delicte. Cada gràfic comença a zero.`,
    since: (c, y) => `${c} des del ${y}`,
    breaks: (y) => `talls: ${y}`,
    fall: "Baixada més gran",
    rise: "Pujada més gran",
    chart: (s) => `Evolució: ${s}`,
    offence: "Delicte",
    year: "Any",
    change: "Canvi",
    csv: "Tots els anys són al CSV.",
    key: { few: "≈ menys de 20 casos aquell any", provisional: "punt buit: provisional", breakLine: "línia de punts: trencament de la sèrie" },
    how: (a, b, prov) => [
      "Cada gràfic comença a zero i mostra fets registrats per la policia per 100.000 habitants (tots els fets registrats: per 1.000).",
      `El canvi compara el ${b} amb el ${a}. No es mostra si algun dels dos anys té menys de 20 casos.`,
      ...(prov ? [`Les xifres del ${prov} són provisionals i poden canviar.`] : []),
      "Quan la sèrie publicada fa un salt perquè ha canviat el recompte, la línia es talla al trencament i no es dona cap canvi.",
      "Un capgirament necessita veredictes de grau A o B en els dos sentits. Primer surten els més forts: aquells en què cada costat és almenys 1,5× més alt en alguna cosa.",
    ],
    flipsTitle: (p) => `Resultats que es capgiren: ${p}`,
    flipSummary: "Comparacions en què un delicte és més alt d'un costat i un altre delicte, de l'altre. Cada columna diu què és més alt allà.",
    all: (n) => `Mostra'ls tots (${n})`,
    noFlip: (p) => `Cap comparació amb ${p} es capgira.`,
    other:
      "Un altre tipus de capgirament: el pes dels estrangers entre les detencions pot quedar per sobre o per sota del seu pes entre els habitants segons la població que es faci servir.",
    otherLink: (p) => `Qui va ser detingut: ${p}`,
  },
  es: {
    heading: (p) => `Evolución y sorpresas: ${p}`,
    title: (p) => `Evolución y sorpresas ${afterPreposition("es", "de", p)}`,
    region: "Región",
    onPage: "En esta página",
    evo: "Evolución",
    flips: "Resultados que se invierten",
    evoTitle: (p, a, b) => `Evolución: ${p}, ${a}–${b}`,
    evoSummary: (p) => `Hechos registrados por la policía ${afterPreposition("es", "en", p)}, para cada delito. Cada gráfico empieza en cero.`,
    since: (c, y) => `${c} desde ${y}`,
    breaks: (y) => `cortes: ${y}`,
    fall: "Mayor bajada",
    rise: "Mayor subida",
    chart: (s) => `Evolución: ${s}`,
    offence: "Delito",
    year: "Año",
    change: "Cambio",
    csv: "Todos los años están en el CSV.",
    key: { few: "≈ menos de 20 casos ese año", provisional: "punto hueco: provisional", breakLine: "línea de puntos: ruptura de la serie" },
    how: (a, b, prov) => [
      "Cada gráfico empieza en cero y muestra hechos registrados por la policía por 100.000 habitantes (todas las infracciones registradas: por 1.000).",
      `El cambio compara ${b} con ${a}. No se muestra si alguno de los dos años tiene menos de 20 casos.`,
      ...(prov ? [`Las cifras de ${prov} son provisionales y pueden cambiar.`] : []),
      "Cuando la serie publicada da un salto porque ha cambiado el recuento, la línea se corta en la ruptura y no se da ningún cambio.",
      "Una inversión necesita veredictos de grado A o B en los dos sentidos. Primero salen las más fuertes: aquellas en que cada lado es al menos 1,5× más alto en algo.",
    ],
    flipsTitle: (p) => `Resultados que se invierten: ${p}`,
    flipSummary: "Comparaciones en las que un delito es más alto en un lado y otro delito, en el otro. Cada columna dice qué es más alto allí.",
    all: (n) => `Mostrar todos (${n})`,
    noFlip: (p) => `Ninguna comparación con ${p} se invierte.`,
    other:
      "Otro tipo de inversión: el peso de los extranjeros entre las detenciones puede quedar por encima o por debajo de su peso entre los habitantes según la población que se use.",
    otherLink: (p) => `Quién fue detenido: ${p}`,
  },
  en: {
    heading: (p) => `Trends and surprises: ${p}`,
    title: (p) => `Trends and surprises: ${p}`,
    region: "Region",
    onPage: "On this page",
    evo: "Evolution",
    flips: "Results that flip",
    evoTitle: (p, a, b) => `Evolution: ${p}, ${a}–${b}`,
    evoSummary: (p) => `Offences recorded by the police ${afterPreposition("en", "in", p)}, for each offence. Every chart starts at zero.`,
    since: (c, y) => `${c} since ${y}`,
    breaks: (y) => `breaks: ${y}`,
    fall: "Largest fall",
    rise: "Largest rise",
    chart: (s) => `Trend: ${s}`,
    offence: "Offence",
    year: "Year",
    change: "Change",
    csv: "Every year is in the CSV.",
    key: { few: "≈ fewer than 20 cases that year", provisional: "hollow dot: provisional", breakLine: "dotted line: break in the series" },
    how: (a, b, prov) => [
      "Each chart starts at zero and shows offences recorded by the police per 100,000 residents (all recorded offences: per 1,000).",
      `The change compares ${b} with ${a}. It is left out when either year has fewer than 20 cases.`,
      ...(prov ? [`${prov} figures are provisional and may change.`] : []),
      "Where the published series jumps because the counting changed, the line is cut at the break and no change is given.",
      "A flip needs verdicts graded A or B in both directions. The strongest come first: those where each side is at least 1.5× higher on something.",
    ],
    flipsTitle: (p) => `Results that flip: ${p}`,
    flipSummary: "Comparisons where one offence is higher on one side and another offence on the other. Each column lists what is higher there.",
    all: (n) => `Show all ${n}`,
    noFlip: (p) => `No comparison with ${p} flips.`,
    other: "A different kind of flip: the share of foreign nationals among arrests can sit above or below their share of residents depending on which population is used.",
    otherLink: (p) => `Who was arrested: ${p}`,
  },
};

/** A change as a signed whole percentage with a true minus sign: "−38%", "+31%" ("−38 %" in Catalan and Spanish). */
export function formatChange(lang: Locale, share: number): string {
  const loc = { ca: "ca-ES", es: "es-ES", en: "en-GB" }[lang];
  return new Intl.NumberFormat(loc, { style: "percent", maximumFractionDigits: 0, signDisplay: "exceptZero" }).format(share).replace("-", "−");
}
