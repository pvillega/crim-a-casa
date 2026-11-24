// CSV writing for the downloads (RFC 4180: comma-separated, quoted when needed, CRLF line ends).
import { getCollection } from "astro:content";

type Cell = string | number | boolean | null | undefined;

const cell = (v: Cell) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function csv(header: string[], rows: Cell[][]): Response {
  const body = [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
  return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8" } });
}

/** Absolute link to a record's entry on the English Sources and method page. */
export const methodUrl = (id: string) => `https://crimacasa.com/en/method/#${id}`;

/** Every observation as one CSV row, for all regions or one. */
export async function observationsCsv(regionId?: string): Promise<Response> {
  const [observations, regions, measures, sources] = await Promise.all([
    getCollection("observations"),
    getCollection("regions"),
    getCollection("measures"),
    getCollection("sources"),
  ]);
  const region = new Map(regions.map((r) => [r.id, r.data]));
  const measure = new Map(measures.map((m) => [m.id, m.data]));
  const source = new Map(sources.map((s) => [s.id, s.data]));
  const rows = observations
    .filter((o) => !regionId || o.id === regionId)
    .sort((a, b) => a.id.localeCompare(b.id))
    .flatMap((o) =>
      o.data.map((x) => {
        const m = measure.get(x.measure)!;
        const s = source.get(x.sourceId)!;
        return [
          o.id,
          region.get(o.id)!.name.en,
          x.measure,
          m.name.en,
          x.period.year,
          x.period.kind,
          x.period.end,
          x.count,
          x.population,
          x.rate,
          m.per,
          x.provisional,
          x.flags.join(" "),
          x.caveats.join(" "),
          s.publisher,
          s.title,
          s.licence,
          methodUrl(x.sourceId),
        ];
      }),
    );
  return csv(
    [
      "region_id",
      "region",
      "measure_id",
      "measure",
      "year",
      "period_kind",
      "period_end",
      "count",
      "population",
      "rate",
      "rate_per",
      "provisional",
      "flags",
      "caveats",
      "source_publisher",
      "source_title",
      "source_licence",
      "source_entry",
    ],
    rows,
  );
}
