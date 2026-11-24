// Types for the committed data, inferred from the zod schemas so the two never drift.
// Type-only imports: this file also loads under `node --test`, which erases them.
import type { z } from "astro/zod";
import type {
  caveatSchema,
  comparabilitySchema,
  factorSchema,
  groupIds,
  measureIds,
  measureSchema,
  observationSchema,
  pairSchema,
  regionSchema,
  sourceSchema,
} from "../content.config.ts";
import type { Locale } from "../i18n.ts";

export type Region = z.infer<typeof regionSchema>;
export type Observation = z.infer<typeof observationSchema>;
export type Factor = z.infer<typeof factorSchema>;
export type Source = z.infer<typeof sourceSchema>;
export type Caveat = z.infer<typeof caveatSchema>;
export type Measure = z.infer<typeof measureSchema>;
export type Pair = z.infer<typeof pairSchema>;
export type ComparabilityRow = z.infer<typeof comparabilitySchema>;

export type MeasureId = (typeof measureIds)[number];
export type Grade = ComparabilityRow["grade"];
export type Tier = Region["tier"];
export type Stage = Source["stage"];
export type Basis = Factor["basis"];
export type GroupId = (typeof groupIds)[number];
/** A fixed group, a lower-case country code such as "ma", or a legacy group name. */
export type Group = Factor["group"];
export type CountUnit = NonNullable<Factor["numerator"]>["unit"];
export type Localized<T = string> = Record<Locale, T>;
