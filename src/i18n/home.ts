// Strings for the Home page (WP10). The atlas on it shares its wording with the Region pages (src/i18n/region.ts).
import type { Locale } from "../i18n.ts";

export const home: Record<Locale, { flips: string; flipsSummary: string; scorecard: string }> = {
  ca: {
    flips: "Resultats que es capgiren",
    flipsSummary: "Comparacions en què un delicte és més alt d'un costat i un altre delicte, de l'altre.",
    scorecard: "Tots els delictes",
  },
  es: {
    flips: "Resultados que se invierten",
    flipsSummary: "Comparaciones en las que un delito es más alto en un lado y otro delito, en el otro.",
    scorecard: "Todos los delitos",
  },
  en: {
    flips: "Flips",
    flipsSummary: "Comparisons where one offence is higher on one side and another offence on the other.",
    scorecard: "All offences",
  },
};
