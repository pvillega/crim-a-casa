// Strings for the duel pages (WP11): the scorecard of one pair and one page per pair and measure.
// The verdict itself comes from verdictLine in common.ts, so page, share text and image word it identically.
import type { Locale } from "../i18n.ts";

type L<T> = Record<Locale, T>;

export const duelText = {
  ca: {
    notGraded: "Aquestes dues fonts no tenen cap fila a la taula de comparabilitat, així que es tracten com a no comparables.",
    vs: "vs",
    measures: "Mesures",
    scorecard: "Resum",
    scorecardTitle: (a: string, b: string) => `${a} vs ${b}: resum`,
    scorecardLead: (n: number) => `Un veredicte per mesura, sobre ${n} mesures comparables entre si. Toca'n una per veure els mapes.`,
    noData: "Sense dades d'un dels dos costats",
    mapsTitle: (measure: string, enlarged: { name: string; n: string } | null) =>
      enlarged ? `${measure}: ${enlarged.name} s'amplia ${enlarged.n}× perquè es vegi` : `${measure}: les dues regions a la mateixa escala`,
    mapsSummary: (line: string, a: string, b: string, same: boolean, pillars: boolean) =>
      `${line}. ${a} i ${b}${same ? " a la mateixa escala de km" : ""}, superposades${pillars ? "; les dues columnes comparen les taxes" : ""}.`,
    pillarsHelp: "Els dos contorns es dibuixen a la mateixa escala i un damunt de l'altre, perquè se'n puguin comparar les mides. No són a la seva posició real. Les dues columnes són les dues taxes en una sola escala que comença a zero.",
    enlargedHelp: (name: string, n: string) =>
      `Els dos contorns es fan lliscar un damunt de l'altre i no són a la seva posició real. ${name} es dibuixa ${n}× més gran perquè es vegi i té la seva pròpia barra d'escala, de manera que el dibuix no en compara les mides. Les dues columnes són les dues taxes en una sola escala que comença a zero.`,
    enlarged: (name: string, n: string) => `${name} es dibuixa ${n}× més gran perquè es vegi`,
    noPillars: "Les columnes discontínues tenen l'alçada de les dues xifres, que compten coses diferents.",
    area: "Àrea",
    residents: "Residents",
    cases: "Casos",
    rate: "Taxa",
    total: "Total",
    whoTitle: "Qui va ser detingut",
    whoSee: "Mira el repartiment",
    casesIn: (when: string) => `Casos, ${when}`,
    whoNotRecorded: "No registrat",
  },
  es: {
    notGraded: "Estas dos fuentes no tienen ninguna fila en la tabla de comparabilidad, así que se tratan como no comparables.",
    vs: "vs",
    measures: "Medidas",
    scorecard: "Resumen",
    scorecardTitle: (a: string, b: string) => `${a} vs ${b}: resumen`,
    scorecardLead: (n: number) => `Un veredicto por medida, sobre ${n} medidas comparables entre sí. Toca una para ver los mapas.`,
    noData: "Sin datos de uno de los dos lados",
    mapsTitle: (measure: string, enlarged: { name: string; n: string } | null) =>
      enlarged ? `${measure}: ${enlarged.name} se amplía ${enlarged.n}× para que se vea` : `${measure}: las dos regiones a la misma escala`,
    mapsSummary: (line: string, a: string, b: string, same: boolean, pillars: boolean) =>
      `${line}. ${a} y ${b}${same ? " a la misma escala de km" : ""}, superpuestas${pillars ? "; las dos columnas comparan las tasas" : ""}.`,
    pillarsHelp: "Los dos contornos se dibujan a la misma escala y uno sobre otro, para que se puedan comparar sus tamaños. No están en su posición real. Las dos columnas son las dos tasas en una sola escala que empieza en cero.",
    enlargedHelp: (name: string, n: string) =>
      `Los dos contornos se deslizan uno sobre otro y no están en su posición real. ${name} se dibuja ${n}× más grande para que se vea y tiene su propia barra de escala, así que el dibujo no compara sus tamaños. Las dos columnas son las dos tasas en una sola escala que empieza en cero.`,
    enlarged: (name: string, n: string) => `${name} se dibuja ${n}× más grande para que se vea`,
    noPillars: "Las columnas discontinuas tienen la altura de las dos cifras, que cuentan cosas distintas.",
    area: "Área",
    residents: "Residentes",
    cases: "Casos",
    rate: "Tasa",
    total: "Total",
    whoTitle: "Quién fue detenido",
    whoSee: "Ver el reparto",
    casesIn: (when: string) => `Casos, ${when}`,
    whoNotRecorded: "No registrado",
  },
  en: {
    notGraded: "These two sources have no row in the comparability table, so they are treated as not comparable.",
    vs: "vs",
    measures: "Measures",
    scorecard: "Summary",
    scorecardTitle: (a: string, b: string) => `${a} vs ${b}: summary`,
    scorecardLead: (n: number) => `One verdict per measure, across ${n} measures matched between the two. Tap one to see the maps.`,
    noData: "No figures on one of the two sides",
    mapsTitle: (measure: string, enlarged: { name: string; n: string } | null) =>
      enlarged ? `${measure}: ${enlarged.name} enlarged ${enlarged.n}× so that it can be seen` : `${measure}: both regions on one scale`,
    mapsSummary: (line: string, a: string, b: string, same: boolean, pillars: boolean) =>
      `${line}. ${a} and ${b}${same ? " on one km scale" : ""}, overlapping${pillars ? "; the two columns compare the rates" : ""}.`,
    pillarsHelp: "Both outlines are drawn at the same scale and slid over each other, so their sizes can be compared. They are not at their real positions. The two columns are the two rates on one scale that starts at zero.",
    enlargedHelp: (name: string, n: string) =>
      `The two outlines are slid over each other and are not at their real positions. ${name} is drawn ${n}× larger so that it can be seen, and has its own scale bar, so the picture does not compare their sizes. The two columns are the two rates on one scale that starts at zero.`,
    enlarged: (name: string, n: string) => `${name} is drawn ${n}× larger so that it can be seen`,
    noPillars: "The dashed columns' heights are the two numbers, which count different things.",
    area: "Area",
    residents: "Residents",
    cases: "Cases",
    rate: "Rate",
    total: "Total",
    whoTitle: "Who was arrested",
    whoSee: "See the split",
    casesIn: (when: string) => `Cases, ${when}`,
    whoNotRecorded: "Not recorded",
  },
} satisfies L<Record<string, unknown>>;
