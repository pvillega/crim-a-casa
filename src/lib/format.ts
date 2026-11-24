// Number formatting shared by pages, captions, share text and images, so a figure reads the same everywhere.
import type { Locale } from "../i18n.ts";

const intlLocale: Record<Locale, string> = { ca: "ca-ES", es: "es-ES", en: "en-GB" };

export function formatNumber(lang: Locale, value: number, digits = 0): string {
  return new Intl.NumberFormat(intlLocale[lang], {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

/** Rates: two decimals under 1 (0.71), one under 100 (3.6), none above (303). */
export function formatRate(lang: Locale, rate: number): string {
  return formatNumber(lang, rate, rate < 1 ? 2 : rate < 100 ? 1 : 0);
}

/** Ratios as in verdicts: "5.1×", or "12×" from 10 up. */
export function formatRatio(lang: Locale, ratio: number): string {
  return `${formatNumber(lang, ratio, ratio < 10 ? 1 : 0)}×`;
}

/** Shares from 0 to 1 as percentages: 0.187 → "18.7%" ("18,7 %" in Catalan and Spanish). */
export function formatShare(lang: Locale, share: number, digits = 1): string {
  return new Intl.NumberFormat(intlLocale[lang], {
    style: "percent",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(share);
}
