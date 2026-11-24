// Zod schemas for every committed data file under src/data/. `astro build` fails when a file breaks one.
// Wave-1 data threads write these files; see src/data/README.md for the conventions they share.
import { defineCollection } from "astro:content";
import { file, glob } from "astro/loaders";
import { z } from "astro/zod";

const kebab = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Region ids start with the lower-case country code: es-catalonia, us-new-york-city, gb-outer-london.
export const regionId = z.string().regex(/^[a-z]{2}-[a-z0-9]+(?:-[a-z0-9]+)*$/);
// Source families group sources that count the same way, such as es-balance or eurostat.
export const family = z.string().regex(kebab);
export const sourceId = z.string().regex(kebab);
export const caveatId = z.string().regex(kebab);
export const mapId = z.string().regex(kebab);
const isoDate = z.iso.date();
const year = z.number().int().min(1990).max(2100);
const share = z.number().min(0).max(1);

export const measureIds = ["hom", "rob", "bur", "the", "veh", "asl", "tot"] as const;
export const measureId = z.enum(measureIds);
export const grade = z.enum(["A", "B", "C"]);
// "population" is for denominator sources; the other stages are the basis chips.
export const stage = z.enum(["recorded", "arrests", "convictions", "prison", "survey", "population"]);
export const basis = z.enum(["nationality", "birth", "background", "residence"]);
// not-comparable forces grade C for any comparison that uses the observation.
export const flag = z.enum(["not-comparable", "estimated", "partial", "series-break"]);

const localized = <T extends z.ZodType>(value: T) => z.object({ ca: value, es: value, en: value });
const text = z.string().min(1);
// URL slugs; "vs" is reserved because duel URLs are <a>-vs-<b>.
const slug = z
  .string()
  .regex(kebab)
  .refine((s) => !/(^|-)vs(-|$)/.test(s), "a slug cannot contain the word vs");

export const regionSchema = z.object({
  id: regionId,
  tier: z.enum(["L", "M", "S", "none"]),
  role: z.enum(["home", "twin", "part", "context"]),
  parent: regionId.nullable(),
  // ISO 3166-1 alpha-2, upper case (GB for the UK).
  country: z.string().regex(/^[A-Z]{2}$/),
  name: localized(text),
  slug: localized(slug),
  population: z.array(z.object({ year, value: z.number().int().positive(), sourceId })).min(1),
  // The map that draws this region's parts, or null when it has no parts map.
  map: mapId.nullable(),
  // This region's feature in its parent's map; by convention equal to its id.
  featureId: z.string().min(1).nullable(),
});

export const observationSchema = z.object({
  measure: measureId,
  // calendar: January to December; rolling12: 12 months ending on `end`; pooled3: three years ending in `year`.
  period: z.object({ year, kind: z.enum(["calendar", "rolling12", "pooled3"]), end: isoDate }),
  count: z.number().int().nonnegative(),
  population: z.number().int().positive().nullable(),
  // Per measure.per residents (100,000 for offences, 1,000 for all recorded crime).
  rate: z.number().nonnegative(),
  sourceId,
  family,
  provisional: z.boolean(),
  flags: z.array(flag),
  caveats: z.array(caveatId),
});

// Who-page groups. Top level: nationals plus foreign (nationality), or nationals plus the residence groups
// (Switzerland), or the background groups. Continents have parent "foreign"; German reasons for stay too.
export const groupIds = [
  "nationals",
  "foreign",
  "africa",
  "americas",
  "asia",
  "europe",
  "oceania",
  "other",
  "foreign-residents",
  "asylum",
  "non-residents",
  "protected",
  "illegal-stay",
  "other-legal-stay",
  "native-background",
  "first-generation",
  "second-generation",
] as const;
// Groups written before the split was designed. WP1 moves the Spanish ones to the list above and to
// country codes; then this list shrinks to "non-citizen" (the US "not recorded" entries, which have no numerator).
export const legacyGroupIds = [
  "non-citizen",
  "eu",
  "rest-of-europe",
  ...["algeria", "argentina", "bangladesh", "belgium", "bolivia", "brazil", "bulgaria", "cameroon", "chile"],
  ...["china", "colombia", "cuba", "dominican-republic", "ecuador", "equatorial-guinea", "france", "gambia"],
  ...["germany", "ghana", "guinea-bissau", "india", "iran", "italy", "lithuania", "mali", "morocco"],
  ...["netherlands", "nigeria", "pakistan", "paraguay", "peru", "philippines", "poland", "portugal"],
  ...["romania", "russia", "senegal", "ukraine", "united-kingdom", "uruguay", "venezuela"],
] as const;
// A fixed group, or a lower-case ISO 3166-1 alpha-2 country code such as "ma" (names come from Intl.DisplayNames).
export const group = z.union([z.enum(groupIds), z.string().regex(/^[a-z]{2}$/), z.enum(legacyGroupIds)]);

// A split is the set of entries sharing stage, year, basis, measure and numerator.unit; they share numerator.total.
// src/data/data.test.ts checks the sums.
export const factorSchema = z.object({
  stage: stage.exclude(["recorded", "population"]),
  year,
  basis,
  group,
  // The group one level up: "foreign" for a continent, the continent for a country. Absent at the top level.
  parent: group.optional(),
  // Absent for all offences; a measure id when the source splits by offence.
  measure: measureId.optional(),
  // null when the source records nothing on this basis (US police and nationality).
  numerator: z
    .object({
      count: z.number().int().nonnegative(),
      total: z.number().int().positive(),
      unit: z.enum(["people", "events", "offences"]),
      unknownShare: share.nullable(),
      includesNonResidents: z.boolean().nullable(),
    })
    .nullable(),
  // Empty for a group with no resident population, such as non-residents.
  denominators: z.array(
    z.object({
      basis,
      share,
      count: z.number().int().nonnegative().nullable(),
      total: z.number().int().positive().nullable(),
      year,
      sourceId,
    }),
  ),
  // Published rates per `per` residents of the group and of everyone else (Dutch and Swedish sources).
  rates: z.object({ group: z.number().nonnegative(), rest: z.number().nonnegative(), per: z.number().positive() }).optional(),
  // Residents-only or age- and sex-standardised version of the numerator share.
  adjusted: z
    .object({ kind: z.enum(["residents-only", "age-sex"]), share, denominatorShare: share, sourceId })
    .optional(),
  sourceId,
  caveats: z.array(caveatId),
});

export const sourceSchema = z.object({
  publisher: text,
  title: text,
  url: z.url(),
  licence: text,
  attribution: text,
  fetched: isoDate,
  family,
  stage,
});

export const caveatSchema = z.object({
  severity: z.enum(["info", "warn", "strong"]),
  short: localized(z.string().min(1).max(140)),
  long: localized(text),
  link: z.url().nullable(),
});

export const measureSchema = z.object({
  id: measureId,
  name: localized(text),
  slug: localized(slug),
  per: z.union([z.literal(100000), z.literal(1000)]),
  unitLabel: localized(text),
  // ICCS code of the closest category, or null for all recorded crime.
  iccs: z.string().regex(/^\d{2,5}$/).nullable(),
  order: z.number().int().positive(),
  // The six matched offences that get duel pages; false for context measures such as all recorded crime.
  core: z.boolean(),
});

export const pairSchema = z.object({ home: regionId, twin: regionId });

export const comparabilitySchema = z.object({
  measure: measureId,
  families: z.tuple([family, family]),
  grade,
  caveats: z.array(caveatId),
});

// One region (or measure) per file or array item; the entry id is the file name or the item's id.
const byFileName = (pattern: string, base: string) =>
  glob({ pattern, base, generateId: ({ entry }) => entry.replace(/\.json$/, "") });

export const collections = {
  regions: defineCollection({ loader: byFileName("*.json", "./src/data/regions"), schema: regionSchema }),
  // Entry id is the region id; data is that region's list.
  observations: defineCollection({
    loader: byFileName("*.json", "./src/data/observations"),
    schema: z.array(observationSchema),
  }),
  factors: defineCollection({ loader: byFileName("*.json", "./src/data/factors"), schema: z.array(factorSchema) }),
  sources: defineCollection({ loader: byFileName("*.json", "./src/data/sources"), schema: sourceSchema }),
  caveats: defineCollection({ loader: byFileName("*.json", "./src/data/caveats"), schema: caveatSchema }),
  measures: defineCollection({ loader: file("src/data/measures.json"), schema: measureSchema }),
  // Entry id is "<home>--<twin>"; the file order is the display order.
  pairs: defineCollection({
    loader: file("src/data/pairs.json", {
      parser: (text) => (JSON.parse(text) as { home: string; twin: string }[]).map((p) => ({ id: `${p.home}--${p.twin}`, ...p })),
    }),
    schema: pairSchema,
  }),
  // Entry id is "<measure>:<family>+<family>" with the families sorted, so a reversed duplicate fails the build.
  comparability: defineCollection({
    loader: file("src/data/comparability.json", {
      parser: (text) =>
        (JSON.parse(text) as { measure: string; families: string[] }[]).map((r) => ({
          id: `${r.measure}:${[...r.families].sort().join("+")}`,
          ...r,
        })),
    }),
    schema: comparabilitySchema,
  }),
};
