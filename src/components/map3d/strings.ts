// Strings for the map component (WP6 keeps its own, like every wave-1 package).
import type { Locale } from "../../i18n.ts";

export const strings: Record<Locale, { rotate: string; low: string; high: string; few: string; credit: string }> = {
  ca: {
    rotate: "Mapa en 3D: l'alçada és la taxa. Fletxes esquerra i dreta per girar-lo; amunt i avall per triar una àrea.",
    low: "baix",
    high: "alt",
    few: "menys de 20 casos",
    credit: "Límits del mapa",
  },
  es: {
    rotate: "Mapa en 3D: la altura es la tasa. Flechas izquierda y derecha para girarlo; arriba y abajo para elegir un área.",
    low: "bajo",
    high: "alto",
    few: "menos de 20 casos",
    credit: "Límites del mapa",
  },
  en: {
    rotate: "3D map: height is the rate. Left and right arrows rotate it; up and down choose an area.",
    low: "low",
    high: "high",
    few: "fewer than 20 cases",
    credit: "Map boundaries",
  },
};
