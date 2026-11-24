# src/data: conventions for wave-1 threads

Astro validates every file here against the zod schemas in `src/content.config.ts` during `astro build`; `npm test` adds cross-file checks (`src/data/data.test.ts`) and the comparison rules (`src/lib/compare.test.ts`). The site build never reads `data/<country>/`.

## Ids

- **Region ids** are `<country>-<kebab-name>`, with the lower-case ISO code: `es-catalonia`, `es-barcelona-province`, `es-barcelona`, `us-new-york-city`, `gb-outer-london`. The file name is the id (`regions/<id>.json`, `observations/<id>.json`, `factors/<id>.json`), so each data thread only writes files with its own prefix.
- **Parts** are regions with `role: "part"` and `parent` set to the region whose map draws them. `featureId` equals the region id; WP5 uses the same ids as TopoJSON feature ids.
- **Map ids** equal the id of the region whose parts they draw (`map: "es-catalonia"` → `geo/es-catalonia.topo.json`). `map: null` means no parts map.
- **Source ids** and **caveat ids** are kebab-case and start with the country prefix when they are country-specific (`es-mir-balance`, `us-nypd-report-date`). Shared caveats have no prefix (`tot-not-comparable`, `who-not-adjusted`).
- **Slugs** are kebab-case, unique per language across all regions, and may not contain the word `vs` (duel URLs are `<a>-vs-<b>`). Translate slugs when the place has a usual Catalan or Spanish name (`nova-york`, `nueva-york`); otherwise reuse the English one.

## Measures

`measures.json` holds `hom`, `rob`, `bur`, `the`, `veh`, `asl` (the six core measures with duel pages) and `tot` (all recorded crime, per 1,000, `core: false`, never ranked across countries). Rates in observations are per the measure's `per` (100,000, or 1,000 for `tot`). Adding a measure means editing the `measureIds` enum in `src/content.config.ts`, which only WP0 owns; ask.

## Families and grades

An observation's `family` must equal its source's `family`. `comparability.json` grades a measure for two families; a missing row is grade C. Families seeded so far: `es-balance`, `es-mossos`, `gb-police`, `us-nypd`, `us-rtci`, `ch-pks`, `eurostat`.

- Same family on both sides is A for every measure (one national statistic). Cross-country: homicide A; robbery, burglary and vehicle theft B; `tot` C with `tot-not-comparable`. Theft and assault across countries are C until someone adds a row with a named difference.
- `us-nypd` against `us-rtci` is not graded: WP3 decides.
- Use the flag `not-comparable` on an observation to force C for anything it touches (WP4: Eurostat theft for Spain).
- Use the flag `definition-differs` to cap anything it touches at B, for a likely but unconfirmed difference in definition (Swiss burglary).
- The id of a row is `<measure>:<families sorted>`, so a reversed duplicate fails the build.

Data threads may add rows for their own families; keep the file sorted by measure, then families.

## Periods

`period.kind` is `calendar` (January to December of `year`), `rolling12` (12 months ending on `end`) or `pooled3` (three years ending in `year`; `compare.duel` ignores these and pools annual rows itself). Mark the latest Balance year `provisional: true`.

## Who splits (factors)

- A **split** is the set of a region's factor entries that share `stage`, `year`, `basis`, `measure` and `numerator.unit`. All of them carry the same `numerator.total` and `numerator.unknownShare`.
- `group` is one of `nationals`, `foreign`, `africa`, `americas`, `asia`, `europe`, `oceania`, `other`, `foreign-residents`, `asylum`, `non-residents`, `protected`, `illegal-stay`, `other-legal-stay`, `native-background`, `first-generation`, `second-generation`, or a lower-case ISO country code (`ma`). Do not write country names: `groupLabel()` in `src/i18n/common.ts` names them through `Intl.DisplayNames`.
- `parent` is `foreign` for a continent (and for German reasons for stay) and the continent for a country. Top-level groups have no `parent`.
- `measure` is absent for all offences, or a measure id for a per-offence split. `numerator.unit` is `people`, `events` or `offences`.
- `non-residents` (and any other group with no resident population) has `denominators: []`.
- Sums (`src/data/data.test.ts`): the top-level counts add up to `total × (1 − unknownShare)` within 0.1%, and the children of a group add up to at most the group. The page shows the remainder as "Other countries". The checks apply to splits that have `nationals`, `native-background` or any `parent`. Splits written before the split design only get the shared-total check.
- Legacy group names (`eu`, `rest-of-europe` and Spanish country names such as `morocco`) are accepted until WP1 replaces them. A designed split may not contain them. `non-citizen` stays for the US "not recorded" entries.
- Shared caveats: `map-split-arrests-not-crimes` (the banded 3D map), `who-split-not-crimes`, `who-visitors-not-separated`, `who-no-resident-population`, `who-naturalised-count-as-nationals` and `who-not-adjusted`.
- Shared UI: `groups`, `groupLabel`, `counted` and `separation` in `src/i18n/common.ts`, and the colours `--group-nationals`, `--group-foreign`, `--group-1` to `--group-4` and `--group-other` in `src/styles/tokens.css`.

## Pairs

`pairs.json` is the curated duel list, `{home, twin}` in display order, 49 rows: 9 for Catalonia (tier L), 1 for Barcelona province (M), 15 for Barcelona city (S), then 8 each for the provinces of Girona, Tarragona and Lleida (tier none; Girona and Tarragona share the same eight). The design document says 16 for Barcelona city; the list it came from names 15, and `ch-zurich` is one twin (canton or city is WP4's call; keep the id). A twin's region file must have the same tier as its home region; the test skips twins whose file does not exist yet.

## Seed files (WP0)

Written from `data/spain/` raw files (Balance Q4 2025 file for 2024 and 2025, INE Padrón 1 January) and the design thread's NYPD figures. WP1 and WP3 own and may regenerate `es-*` and `us-*` files; keep the ids.

## Code that reads this data

- `src/lib/types.ts`: types inferred from the schemas.
- `src/lib/compare.ts`: `duel(a, b, measure)` with `a`/`b` as `{ id, observations }`; returns grade, year(s), both sides, verdict (`higher`, `same` or `none` with a reason) and caveat ids. `gradeFor(measure, familyA, familyB)`.
- `src/i18n/common.ts`: `verdictLine(lang, duel, names)`, the one wording for pages, share text and images; grade, stage, basis and tier labels.
- `src/lib/format.ts`: `formatRate`, `formatRatio`, `formatShare`, `formatNumber`.
- `src/i18n.ts`: `path(page, lang, params)` and `alternates(page, params)`, with params as each region's or measure's `slug` object.
- Fonts: `public/fonts/space-grotesk.woff2` for pages, `public/fonts/space-grotesk.ttf` (same subset) for `@resvg/resvg-js`.
