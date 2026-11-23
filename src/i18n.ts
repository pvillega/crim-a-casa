export const locales = ["ca", "es", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ca";

// Every page has one URL per language. Slugs are translated, so links go through this map.
export const routes = {
  home: { ca: "/", es: "/es/", en: "/en/" },
  privacy: { ca: "/privacitat/", es: "/es/privacidad/", en: "/en/privacy/" },
} satisfies Record<string, Record<Locale, string>>;
export type PageId = keyof typeof routes;

export const languageNames: Record<Locale, string> = {
  ca: "Català",
  es: "Español",
  en: "English",
};

export const ui = {
  ca: {
    tagline: "Dades de criminalitat de Catalunya i Barcelona, comparades amb altres regions",
    privacy: "Privacitat",
    language: "Idioma",
  },
  es: {
    tagline: "Datos de criminalidad de Cataluña y Barcelona, comparados con otras regiones",
    privacy: "Privacidad",
    language: "Idioma",
  },
  en: {
    tagline: "Crime data for Catalonia and Barcelona, compared with other regions",
    privacy: "Privacy",
    language: "Language",
  },
} satisfies Record<Locale, Record<string, string>>;
