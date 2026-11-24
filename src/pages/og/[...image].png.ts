// One 1200×630 PNG per shareable page and language, rasterised at build time (see src/lib/og/cards.ts
// for the paths). Static files only: nothing runs on Cloudflare.
import type { APIRoute, GetStaticPaths } from "astro";
import { allShares } from "../../lib/og/cards.ts";
import { loadOgData } from "../../lib/og/load.ts";
import { renderPng, type Card } from "../../lib/og/svg.ts";

export const getStaticPaths = (async () => {
  const shares = allShares(await loadOgData());
  return shares.map((s) => ({ params: { image: s.image.replace(/^\/og\//, "").replace(/\.png$/, "") }, props: { card: s.card } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) =>
  new Response(new Uint8Array(renderPng((props as { card: Card }).card)), { headers: { "Content-Type": "image/png" } });
