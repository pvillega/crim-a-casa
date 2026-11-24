// One share image per game score and language (src/lib/og/score.ts), rasterised at build time.
import type { APIRoute, GetStaticPaths } from "astro";
import { locales } from "../../../../i18n.ts";
import { SCORES, scoreShare } from "../../../../lib/og/score.ts";
import { renderPng } from "../../../../lib/og/svg.ts";

export const getStaticPaths = (() =>
  locales.flatMap((lang) => SCORES.map((score) => ({ params: { lang, score: `${score}` }, props: { lang, score } })))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) => {
  const { lang, score } = props as { lang: (typeof locales)[number]; score: number };
  return new Response(new Uint8Array(renderPng(scoreShare(lang, score).card)), { headers: { "Content-Type": "image/png" } });
};
