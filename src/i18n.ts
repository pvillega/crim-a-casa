export const locales = ["ca", "es", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ca";

// Every page has one URL per language. Slugs are translated, so links go through these tables.

// Pages without parameters.
export const routes = {
  home: { ca: "/", es: "/es/", en: "/en/" },
  method: { ca: "/metode/", es: "/es/metodo/", en: "/en/method/" },
  game: { ca: "/joc/", es: "/es/juego/", en: "/en/game/" },
  // Trends and surprises for Catalonia; trendsRegion is the same page for any other region.
  trends: { ca: "/evolucio/", es: "/es/evolucion/", en: "/en/trends/" },
  privacy: { ca: "/privacitat/", es: "/es/privacidad/", en: "/en/privacy/" },
} satisfies Record<string, Record<Locale, string>>;
export type PageId = keyof typeof routes;

// Pages with parameters. [name] is replaced by that parameter's slug in the page's language.
export const paramRoutes = {
  region: { ca: "/regio/[region]/", es: "/es/region/[region]/", en: "/en/region/[region]/" },
  scorecard: { ca: "/compara/[a]-vs-[b]/", es: "/es/comparar/[a]-vs-[b]/", en: "/en/compare/[a]-vs-[b]/" },
  duel: {
    ca: "/compara/[a]-vs-[b]/[measure]/",
    es: "/es/comparar/[a]-vs-[b]/[measure]/",
    en: "/en/compare/[a]-vs-[b]/[measure]/",
  },
  who: { ca: "/qui/[region]/", es: "/es/quien/[region]/", en: "/en/who/[region]/" },
  trendsRegion: { ca: "/evolucio/[region]/", es: "/es/evolucion/[region]/", en: "/en/trends/[region]/" },
  // A shared game result: one page per score, so link previews can show it; the fragment carries the full result.
  gameScore: { ca: "/joc/resultat/[score]/", es: "/es/juego/resultado/[score]/", en: "/en/game/result/[score]/" },
} satisfies Record<string, Record<Locale, string>>;
export type ParamPageId = keyof typeof paramRoutes;
export type AnyPageId = PageId | ParamPageId;

/** One slug per language: pass a region's or measure's `slug` field as it is. */
export type Slugs = Record<Locale, string>;
export interface PageParams {
  region?: Slugs;
  a?: Slugs;
  b?: Slugs;
  measure?: Slugs;
  score?: Slugs;
}

/** Path of a page in one language, such as path("duel", "es", { a, b, measure }) → /es/comparar/cataluna-vs-nueva-york/homicidios/. */
export function path(page: AnyPageId, lang: Locale, params: PageParams = {}): string {
  if (page in routes) return routes[page as PageId][lang];
  return paramRoutes[page as ParamPageId][lang].replace(/\[(\w+)\]/g, (_, name: keyof PageParams) => {
    const slugs = params[name];
    if (!slugs) throw new Error(`path(${page}): missing parameter ${name}`);
    return slugs[lang];
  });
}

/** The page's path in every language, for hreflang links and the flag switcher. */
export function alternates(page: AnyPageId, params: PageParams = {}): Record<Locale, string> {
  return Object.fromEntries(locales.map((l) => [l, path(page, l, params)])) as Record<Locale, string>;
}

/** The `<a>-vs-<b>` segment of a duel URL. Slugs never contain "vs" (the schema rejects it). */
export const pairSlug = (a: string, b: string) => `${a}-vs-${b}`;

export const languageNames: Record<Locale, string> = {
  ca: "Català",
  es: "Español",
  en: "English",
};

// Strings for the scaffold pages. Shared UI strings live in src/i18n/common.ts;
// every work package keeps its own strings in src/i18n/<name>.ts.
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
