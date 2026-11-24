// Strings for the map component (WP6 keeps its own, like every wave-1 package).
import type { Locale } from "../../i18n.ts";

export const strings: Record<Locale, { rotate: string; areas: string; low: string; high: string; few: string; credit: string }> = {
  ca: {
    rotate: "Mapa en 3D: l'alçada és la taxa. Fletxes esquerra i dreta per girar-lo.",
    areas: "Àrees del mapa",
    low: "baix",
    high: "alt",
    few: "menys de 20 casos",
    credit: "Límits del mapa",
  },
  es: {
    rotate: "Mapa en 3D: la altura es la tasa. Flechas izquierda y derecha para girarlo.",
    areas: "Áreas del mapa",
    low: "bajo",
    high: "alto",
    few: "menos de 20 casos",
    credit: "Límites del mapa",
  },
  en: {
    rotate: "3D map: height is the rate. Left and right arrows rotate it.",
    areas: "Map areas",
    low: "low",
    high: "high",
    few: "fewer than 20 cases",
    credit: "Map boundaries",
  },
};

/**
 * Catalan and Spanish versions of the boundary credits in src/data/geo/attribution.json, by source key.
 * English uses the file's own line; a source missing here falls back to it. The OpenStreetMap line is
 * the same in every language, as its licence asks.
 */
export const credits: Record<"ca" | "es", Record<string, string>> = {
  ca: {
    icgc: "Mapa derivat de les Divisions administratives de l'Institut Cartogràfic i Geològic de Catalunya (ICGC), amb llicència CC BY 4.0",
    bcn: "Ajuntament de Barcelona, Open Data BCN (CC BY 4.0), simplificat",
    ons: "Font: Office for National Statistics, amb llicència Open Government Licence v.3.0. Conté dades d'OS © Crown copyright and database right 2024",
    nyc: "NYC Department of City Planning, Borough Boundaries, NYC Open Data, simplificat",
    census: "US Census Bureau, Cartographic Boundary Files 2024",
    swisstopo: "Oficina Federal de Topografia swisstopo",
    naturalearth: "Fet amb Natural Earth",
  },
  es: {
    icgc: "Mapa derivado de las Divisions administratives del Institut Cartogràfic i Geològic de Catalunya (ICGC), con licencia CC BY 4.0",
    bcn: "Ajuntament de Barcelona, Open Data BCN (CC BY 4.0), simplificado",
    ons: "Fuente: Office for National Statistics, con licencia Open Government Licence v.3.0. Contiene datos de OS © Crown copyright and database right 2024",
    nyc: "NYC Department of City Planning, Borough Boundaries, NYC Open Data, simplificado",
    census: "US Census Bureau, Cartographic Boundary Files 2024",
    swisstopo: "Oficina Federal de Topografía swisstopo",
    naturalearth: "Hecho con Natural Earth",
  },
};
