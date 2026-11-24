// Strings for the page shell: header, flag switcher, tier navigation, footer and the 404 page.
// Site text names publishers and pages, never a folder or file.
import type { Locale } from "../i18n.ts";
import { formatNumber } from "../lib/format.ts";

type L<T> = Record<Locale, T>;

export const shell = {
  ca: {
    skip: "Salta al contingut",
    home: "crimacasa, inici",
    language: "Idioma",
    tiers: "Mides",
    game: "Joc",
    method: "Fonts i mètode",
    privacy: "Privacitat",
  },
  es: {
    skip: "Saltar al contenido",
    home: "crimacasa, inicio",
    language: "Idioma",
    tiers: "Tamaños",
    game: "Juego",
    method: "Fuentes y método",
    privacy: "Privacidad",
  },
  en: {
    skip: "Skip to content",
    home: "crimacasa, home",
    language: "Language",
    tiers: "Sizes",
    game: "Game",
    method: "Sources and method",
    privacy: "Privacy",
  },
} satisfies L<Record<string, string>>;

/** Residents in millions for the tier tabs: "8,1 M" in Catalan and Spanish, "8.1M" in English. */
export const millions = (lang: Locale, value: number) =>
  `${formatNumber(lang, value / 1e6, 1)}${lang === "en" ? "" : "\u00a0"}M`;

/** Open Graph locale of each language. */
export const ogLocale: L<string> = { ca: "ca_ES", es: "es_ES", en: "en_GB" };

// The 404 page cannot know the reader's language, so it says everything in all three.
export const notFound: L<{ text: string; back: string }> = {
  ca: { text: "Aquesta pàgina no existeix.", back: "Torna a l'inici" },
  es: { text: "Esta página no existe.", back: "Volver al inicio" },
  en: { text: "This page doesn't exist.", back: "Back to the home page" },
};
