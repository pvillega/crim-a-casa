// The Trends pages that exist: one per region with a Region page (a home region or twin with a map).
// Catalonia's is /evolucio/ itself; every other region's is /evolucio/<region>/. Astro-only.
import { getCollection } from "astro:content";
import { path, type Locale } from "../../i18n";

export const CATALONIA = "es-catalonia";

export async function trendsRegions() {
  return getCollection("regions", (r) => (r.data.role === "home" || r.data.role === "twin") && !!r.data.map);
}

export async function trendsPaths(lang: Locale) {
  return (await trendsRegions()).filter((r) => r.id !== CATALONIA).map((r) => ({ params: { region: r.data.slug[lang] }, props: { id: r.id } }));
}

export const trendsHref = (lang: Locale, id: string, slug: Record<Locale, string>) =>
  id === CATALONIA ? path("trends", lang) : path("trendsRegion", lang, { region: slug });
