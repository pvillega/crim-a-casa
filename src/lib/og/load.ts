// Builds OgData from the content collections. Astro-only; cards.ts stays pure for `node --test`.
import { getCollection } from "astro:content";
import type { OgData } from "./cards.ts";

let cached: Promise<OgData> | undefined;

export function loadOgData(): Promise<OgData> {
  cached ??= (async () => {
    const [regions, observations, factors, caveats, sources, measures, pairs] = await Promise.all([
      getCollection("regions"),
      getCollection("observations"),
      getCollection("factors"),
      getCollection("caveats"),
      getCollection("sources"),
      getCollection("measures"),
      getCollection("pairs"),
    ]);
    const byId = <T>(list: { id: string; data: T }[]) => new Map(list.map((e) => [e.id, e.data]));
    return {
      regions: byId(regions),
      observations: byId(observations),
      factors: byId(factors),
      caveats: byId(caveats),
      sources: byId(sources),
      measures: measures.map((e) => e.data).sort((a, b) => a.order - b.order),
      pairs: pairs.map((e) => ({ home: e.data.home, twin: e.data.twin })),
    };
  })();
  return cached;
}
