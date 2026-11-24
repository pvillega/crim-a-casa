// Strings for the page shell: header, flag switcher, section tabs, footer and the 404 page.
// Site text names publishers and pages, never a folder or file.
import type { Locale } from "../i18n.ts";
import { formatNumber } from "../lib/format.ts";

type L<T> = Record<Locale, T>;

/** The tab a page belongs to; "none" for the landing page and the footer pages. */
export type Section = "data" | "trends" | "game" | "none";

export const shell = {
  ca: {
    skip: "Salta al contingut",
    home: "crimacasa, inici",
    language: "Idioma",
    sections: "Seccions",
    data: "Dades",
    trends: "Evolució i sorpreses",
    game: "Joc",
    method: "Fonts i mètode",
    privacy: "Privacitat",
  },
  es: {
    skip: "Saltar al contenido",
    home: "crimacasa, inicio",
    language: "Idioma",
    sections: "Secciones",
    data: "Datos",
    trends: "Evolución y sorpresas",
    game: "Juego",
    method: "Fuentes y método",
    privacy: "Privacidad",
  },
  en: {
    skip: "Skip to content",
    home: "crimacasa, home",
    language: "Language",
    sections: "Sections",
    data: "Data",
    trends: "Trends and surprises",
    game: "Game",
    method: "Sources and method",
    privacy: "Privacy",
  },
} satisfies L<Record<string, string>>;

/** Residents in millions, as region pages print them: "8,1 M" in Catalan and Spanish, "8.1M" in English. */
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
