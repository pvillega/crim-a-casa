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
- The id of a row is `<measure>:<families sorted>`, so a reversed duplicate fails the build.

Data threads may add rows for their own families; keep the file sorted by measure, then families.

## Periods

`period.kind` is `calendar` (January to December of `year`), `rolling12` (12 months ending on `end`) or `pooled3` (three years ending in `year`; `compare.duel` ignores these and pools annual rows itself). Mark the latest Balance year `provisional: true`.

## Pairs

`pairs.json` is the curated duel list, `{home, twin}` in display order, 25 rows: 9 for Catalonia (tier L), 1 for Barcelona province (M), 15 for Barcelona city (S). The design document says 16 for Barcelona city; the list it came from names 15, and `ch-zurich` is one twin (canton or city is WP4's call; keep the id). A twin's region file must have the same tier as its home region; the test skips twins whose file does not exist yet.

## Seed files (WP0)

Written from `data/spain/` raw files (Balance Q4 2025 file for 2024 and 2025, INE Padrón 1 January) and the design thread's NYPD figures. WP1 and WP3 own and may regenerate `es-*` and `us-*` files; keep the ids.

## Code that reads this data

- `src/lib/types.ts`: types inferred from the schemas.
- `src/lib/compare.ts`: `duel(a, b, measure)` with `a`/`b` as `{ id, observations }`; returns grade, year(s), both sides, verdict (`higher`, `same` or `none` with a reason) and caveat ids. `gradeFor(measure, familyA, familyB)`.
- `src/i18n/common.ts`: `verdictLine(lang, duel, names)`, the one wording for pages, share text and images; grade, stage, basis and tier labels.
- `src/lib/format.ts`: `formatRate`, `formatRatio`, `formatShare`, `formatNumber`.
- `src/i18n.ts`: `path(page, lang, params)` and `alternates(page, params)`, with params as each region's or measure's `slug` object.
- Fonts: `public/fonts/space-grotesk.woff2` for pages, `public/fonts/space-grotesk.ttf` (same subset) for `@resvg/resvg-js`.
