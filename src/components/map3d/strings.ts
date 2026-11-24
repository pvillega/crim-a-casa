// Strings for the map component (WP6 keeps its own, like every wave-1 package).
import type { Locale } from "../../i18n.ts";

export const strings: Record<Locale, { rotate: string; list: string; turn: string; low: string; high: string; few: string; credit: string }> = {
  ca: {
    rotate: "Mapa en 3D: l'alçada és la taxa. Fletxes esquerra i dreta per girar-lo.",
    turn: "Fletxes esquerra i dreta per girar-lo.",
    list: "Àrees del mapa en 3D, l'alçada és la taxa. Amunt i avall trien una àrea, Inici i Fi salten a la primera i l'última, Esc treu la selecció; esquerra i dreta giren el mapa.",
    low: "baix",
    high: "alt",
    few: "menys de 20 casos",
    credit: "Límits del mapa",
  },
  es: {
    rotate: "Mapa en 3D: la altura es la tasa. Flechas izquierda y derecha para girarlo.",
    turn: "Flechas izquierda y derecha para girarlo.",
    list: "Áreas del mapa en 3D, la altura es la tasa. Arriba y abajo eligen un área, Inicio y Fin saltan a la primera y la última, Esc quita la selección; izquierda y derecha giran el mapa.",
    low: "bajo",
    high: "alto",
    few: "menos de 20 casos",
    credit: "Límites del mapa",
  },
  en: {
    rotate: "3D map: height is the rate. Left and right arrows rotate it.",
    turn: "Left and right arrows rotate it.",
    list: "Areas of the 3D map, height is the rate. Up and down choose an area, Home and End jump to the first and last, Escape clears the choice; left and right rotate the map.",
    low: "low",
    high: "high",
    few: "fewer than 20 cases",
    credit: "Map boundaries",
  },
};
