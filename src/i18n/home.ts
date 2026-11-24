// Strings for the Home page (WP10). The atlas on it shares its wording with the Region pages (src/i18n/region.ts).
import type { Locale } from "../i18n.ts";

export const home: Record<Locale, { flips: string; flipsSummary: string; scorecard: string; game: string; gameText: string; gameLink: string }> = {
  ca: {
    flips: "Resultats que es capgiren",
    flipsSummary: "Comparacions en què un delicte és més alt d'un costat i un altre delicte, de l'altre.",
    scorecard: "Tots els delictes",
    game: "Més alt o més baix",
    gameText: "Endevina quina regió té la taxa més alta. Només surten comparacions de grau A o B.",
    gameLink: "Juga",
  },
  es: {
    flips: "Resultados que se invierten",
    flipsSummary: "Comparaciones en las que un delito es más alto en un lado y otro delito, en el otro.",
    scorecard: "Todos los delitos",
    game: "Más alto o más bajo",
    gameText: "Adivina qué región tiene la tasa más alta. Solo salen comparaciones de grado A o B.",
    gameLink: "Juega",
  },
  en: {
    flips: "Results that flip",
    flipsSummary: "Comparisons where one offence is higher on one side and another offence on the other.",
    scorecard: "All offences",
    game: "Higher or lower",
    gameText: "Guess which region has the higher rate. Only comparisons graded A or B come up.",
    gameLink: "Play",
  },
};
