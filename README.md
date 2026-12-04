# crimacasa

[crimacasa.com](https://crimacasa.com) compares recorded crime in Catalonia, its provinces and towns with places elsewhere in Europe and the United States. It includes regional profiles, side-by-side comparisons, trends, interactive maps, a guessing game, and breakdowns of who is counted in arrest, conviction and prison statistics.

The site is available in Catalan (the default), Spanish (`/es/`) and English (`/en/`). Figures link to their sources and methodological caveats. Comparisons carry a comparability grade rather than treating different countries' crime definitions as interchangeable.

## Run locally

Use Node.js 24 (the version used in CI) and npm.

```sh
git clone https://github.com/pvillega/crim-a-casa.git
cd crim-a-casa
npm ci
npm run dev
```

Astro prints the local development URL. The committed data is enough to run and build the site; you do not need to fetch datasets, run the pipelines or configure API keys first.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Astro development server. |
| `npm test` | Run the TypeScript tests with Node's built-in test runner. |
| `npm run check` | Run Astro's diagnostics and TypeScript checks. |
| `npm run build` | Generate `dist/` and check the built site's links, assets, language metadata and size budgets. |
| `npm run preview` | Build the site and serve it locally through Wrangler. |
| `npm run deploy` | Build and deploy to Cloudflare Workers. Requires Cloudflare authentication. |

CI runs `npm ci`, `npm test` and `npm run build` on every push. Run `npm run check` as an additional local check when changing Astro or TypeScript code.

## Code and hosting

The site uses Astro and TypeScript, with Three.js for the interactive 3D maps and TopoJSON for geographic boundaries. Open Graph images are rendered at build time with `@resvg/resvg-js`.

Astro generates a fully static site. Cloudflare Workers serves `dist/` as static assets; there is no application server or database. [wrangler.jsonc](wrangler.jsonc) configures the `crimacasa.com` custom domain and asset handling. Keep this assets-only setup unless you have checked the billing implications of adding a Worker script, `run_worker_first` or Workers Caching.

`npm run deploy` publishes to the configured Cloudflare project, not a preview environment. Authenticate Wrangler with the appropriate account before using it. The deploy and preview scripts run `astro build` directly, so run `npm run build` separately to include the post-build checks before deploying.

## Repository layout

| Path | Contents |
| --- | --- |
| `src/pages/` | Localized routes, downloadable CSV endpoints and generated image endpoints. |
| `src/views/` | Shared page implementations used by the localized routes. |
| `src/components/` | Charts, maps, navigation and other UI components. |
| `src/lib/` | Comparison rules, formatting, game logic and image generation. |
| `src/i18n.ts`, `src/i18n/` | Localized paths and text. |
| `src/data/` | Committed, normalized datasets and map geometry consumed by the site. |
| `src/content.config.ts` | Zod schemas and Astro content collections for the datasets. |
| `src/styles/` | Shared styles and design tokens. |
| `data/` | Raw source files, acquisition scripts and source documentation. |
| `pipeline/` | Scripts that turn source data into the site's datasets and maps. |
| `public/` | Static assets, including fonts and crawler configuration. |
| `scripts/` | Sitemap generation and post-build validation. |

## Data and methodology

The build reads `src/data/`, not the raw files in `data/`. Astro validates the normalized records against the schemas in `src/content.config.ts`; tests also check cross-file consistency and comparison rules.

The six core offence measures are homicide, robbery, residential burglary, theft, vehicle theft and assault. All recorded crime is a separate context measure. Source definitions, reporting periods and population denominators matter: a missing comparability rule defaults to grade C, and observation flags can restrict a comparison further. Arrests, convictions and prison populations are separate stages, not substitutes for recorded crime.

For the published explanations, see [Sources and method](https://crimacasa.com/en/method/). For dataset IDs, record shapes and conventions, start with [the data guide](src/data/README.md) and the schemas. Map sources and attribution are documented in [the geography guide](src/data/geo/README.md). Source records include their own licence and attribution fields; check these before reusing data or boundaries.

### Updating datasets

Regenerate only the datasets you intend to change, then review the resulting diff. The pipelines overwrite committed files under `src/data/`; some fetchers also download source files. Python is needed for the Python pipelines, but not for the site itself.

| Dataset | Instructions |
| --- | --- |
| Spain | [Spanish pipeline](pipeline/es/README.md) and [raw sources](data/spain/README.md). |
| European comparisons and Switzerland | [European and Swiss pipelines](pipeline/eu/README.md) and [Swiss sources](data/switzerland/README.md). |
| United Kingdom | [UK pipeline](pipeline/uk/README.md). |
| United States | [US pipeline](pipeline/us/README.md) and [raw sources](data/usa/README.md). |
| Geographic boundaries | [Geography guide](src/data/geo/README.md) and `pipeline/geo/build.mjs`. |

Order matters for shared data: run the European pipeline before the Swiss pipeline. To update Spain's Eurostat rows as well, run the European pipeline before the Spanish pipeline, which consumes `pipeline/eu/out/es-eurostat.json`.

After changing data or code, run:

```sh
npm test
npm run check
npm run build
```

When adding or changing a figure, keep its source, caveats, population denominator and translations in sync with the records that use it.
