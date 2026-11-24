// Share images for a shared game result: one 1200×630 card per score and language, at
// /og/<lang>/game/<score>.png, previewed by the score page /joc/resultat/<score>/ (gameScore in src/i18n.ts).
// Pure (no Astro imports), like cards.ts. Kept apart from cards.ts so the game owns it.
import { locales, path, type Locale } from "../../i18n.ts";
import { stages } from "../../i18n/common.ts";
import { game } from "../../i18n/game.ts";
import { ROUNDS } from "../game/pick.ts";
import type { Share } from "./cards.ts";

const HOST = "crimacasa.com";

/** Every score a game can end on, 0 to ROUNDS. */
export const SCORES = Array.from({ length: ROUNDS + 1 }, (_, i) => i);

export const scoreParams = (score: number) => ({ score: { ca: `${score}`, es: `${score}`, en: `${score}` } });

export function scoreShare(lang: Locale, score: number, total = ROUNDS): Share {
  const t = game[lang];
  return {
    image: `/og/${lang}/game/${score}.png`,
    text: t.scoreTitle(score, total),
    card: {
      kind: "bars",
      kicker: t.title,
      headline: `${t.scoreCard(score, total)} ${t.scoreLine}`,
      bars: [{ label: t.scoreBar, value: t.scoreCard(score, total), amount: score, tone: "home" }],
      max: total,
      outline: false,
      unit: "",
      chips: [{ text: stages[lang].recorded }],
      url: HOST + path("gameScore", lang, scoreParams(score)),
    },
  };
}

/** Every score card in every language. */
export const allScoreShares = (): Share[] => locales.flatMap((lang) => SCORES.map((s) => scoreShare(lang, s)));
