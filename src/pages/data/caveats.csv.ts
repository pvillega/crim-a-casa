import { getCollection } from "astro:content";
import { csv, methodUrl } from "./_csv";

export async function GET() {
  const caveats = (await getCollection("caveats")).sort((a, b) => a.id.localeCompare(b.id));
  return csv(
    ["caveat_id", "severity", "short_ca", "short_es", "short_en", "long_ca", "long_es", "long_en", "link", "entry"],
    caveats.map((c) => {
      const d = c.data;
      return [c.id, d.severity, d.short.ca, d.short.es, d.short.en, d.long.ca, d.long.es, d.long.en, d.link, methodUrl(c.id)];
    }),
  );
}
