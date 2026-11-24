// The Who pages that exist: every home region and twin (a card stands in when it has no split), and every
// other region with Who figures, such as the cantons and provinces the maps link to. Astro-only.
import { getCollection } from "astro:content";
import type { Locale } from "../../i18n";

export async function whoPaths(lang: Locale) {
  const [regions, factors] = await Promise.all([getCollection("regions"), getCollection("factors")]);
  const withFactors = new Set(factors.filter((f) => f.data.length > 0).map((f) => f.id));
  return regions
    .filter((r) => r.data.role === "home" || r.data.role === "twin" || withFactors.has(r.id))
    .map((r) => ({ params: { region: r.data.slug[lang] }, props: { id: r.id } }));
}
