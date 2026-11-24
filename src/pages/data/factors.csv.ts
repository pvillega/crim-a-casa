// Who figures: one row per factor and resident population it is compared with.
import { getCollection } from "astro:content";
import { csv, methodUrl } from "./_csv";

export async function GET() {
  const [factors, regions] = await Promise.all([getCollection("factors"), getCollection("regions")]);
  const region = new Map(regions.map((r) => [r.id, r.data]));
  const rows = factors
    .sort((a, b) => a.id.localeCompare(b.id))
    .flatMap((f) =>
      f.data.flatMap((x) => {
        const n = x.numerator;
        const base = [
          f.id,
          region.get(f.id)!.name.en,
          x.stage,
          x.year,
          x.basis,
          x.group,
          n?.count,
          n?.total,
          n?.unit,
          n?.unknownShare,
          n?.includesNonResidents,
          n ? n.count / n.total : null,
          x.caveats.join(" "),
          methodUrl(x.sourceId),
        ];
        const dens = x.denominators.length ? x.denominators : [null];
        return dens.map((d) => [...base, d?.basis, d?.share, d?.count, d?.total, d?.year, d && methodUrl(d.sourceId)]);
      }),
    );
  return csv(
    [
      "region_id",
      "region",
      "stage",
      "year",
      "basis",
      "group",
      "group_count",
      "total",
      "unit",
      "unknown_share",
      "includes_non_residents",
      "group_share",
      "caveats",
      "source_entry",
      "residents_basis",
      "residents_share",
      "residents_count",
      "residents_total",
      "residents_year",
      "residents_source_entry",
    ],
    rows,
  );
}
