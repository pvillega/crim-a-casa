// One CSV per region with figures: the `csvHref` of that region's charts (see csvHref in src/i18n/method.ts).
import type { APIRoute, GetStaticPaths } from "astro";
import { getCollection } from "astro:content";
import { observationsCsv } from "./_csv";

export const getStaticPaths = (async () =>
  (await getCollection("observations")).filter((o) => o.data.length > 0).map((o) => ({ params: { region: o.id } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) => observationsCsv(params.region);
