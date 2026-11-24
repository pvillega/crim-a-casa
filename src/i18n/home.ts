// Strings for the landing page (R6): one fact and two buttons. The fact's verdict, names, offence and unit
// come from the data and src/i18n/common.ts, so they read exactly as on the comparison page.
import type { Locale } from "../i18n.ts";

export const home: Record<
  Locale,
  {
    kicker: string;
    see: string;
    another: string;
    chosen: string;
    chosenText: (n: number) => string[];
    play: string;
    playSub: string;
    data: string;
    dataSub: string;
  }
> = {
  ca: {
    kicker: "Ho sabies?",
    see: "Mira la comparació",
    another: "Una altra dada",
    chosen: "Com es trien",
    chosenText: (n) => [
      `A cada visita es mostra a l'atzar una de ${n} comparacions.`,
      "Només hi entren comparacions directes (A) o properes (B) amb una regió de fora, amb almenys 20 casos a cada costat, una diferència d'almenys 2× i dades del 2023 o posteriors.",
      "Les xifres són fets registrats per la policia per 100.000 habitants.",
      "«Una altra dada» sempre va en sentit contrari: després d'una en què Catalunya o Barcelona és més alta en ve una en què és més baixa.",
    ],
    play: "Juga a més alt o més baix",
    playSub: "Endevina quina regió té la taxa més alta",
    data: "Explora les dades",
    dataSub: "Mapes 3D de Catalunya, les quatre províncies i Barcelona",
  },
  es: {
    kicker: "¿Lo sabías?",
    see: "Ver la comparación",
    another: "Otro dato",
    chosen: "Cómo se eligen",
    chosenText: (n) => [
      `En cada visita se muestra al azar una de ${n} comparaciones.`,
      "Solo entran comparaciones directas (A) o próximas (B) con una región de fuera, con al menos 20 casos en cada lado, una diferencia de al menos 2× y datos de 2023 o posteriores.",
      "Las cifras son hechos registrados por la policía por 100.000 habitantes.",
      "«Otro dato» siempre va en sentido contrario: tras uno en que Cataluña o Barcelona es más alta viene uno en que es más baja.",
    ],
    play: "Juega a más alto o más bajo",
    playSub: "Adivina qué región tiene la tasa más alta",
    data: "Explora los datos",
    dataSub: "Mapas 3D de Cataluña, sus cuatro provincias y Barcelona",
  },
  en: {
    kicker: "Did you know?",
    see: "See the comparison",
    another: "Another fact",
    chosen: "How these are chosen",
    chosenText: (n) => [
      `One of ${n} comparisons is shown at random on each visit.`,
      "Only direct (A) or close (B) comparisons with a region abroad enter, with at least 20 cases on each side, a difference of at least 2× and figures from 2023 or later.",
      "The figures are offences recorded by the police per 100,000 residents.",
      '"Another fact" always goes the other way: after one where Catalonia or Barcelona is higher comes one where it is lower.',
    ],
    play: "Play higher or lower",
    playSub: "Guess which region has the higher rate",
    data: "Explore the data",
    dataSub: "3D maps of Catalonia, its four provinces and Barcelona",
  },
};
