# pipeline/es: Spanish data for src/data

`node pipeline/es/build.ts` rewrites every `src/data/{regions,observations,factors}/es-*.json` from `data/spain/raw/` and fails if the figures quoted in the design document stop reproducing. Sources and caveats (`src/data/{sources,caveats}/es-*.json`) are written by hand.

- `fetch-ajuntament.ts` downloads Barcelona residents by census section (Ajuntament de Barcelona, `pad_mdbas_sexe`, CC BY 4.0) into `data/spain/raw/ajuntament_bcn/`, through the portal's datastore API because its file links refuse scripts.
- `recorded.ts`: Balance de Criminalidad for Catalonia, its provinces and its 70 municipalities over 20,000 residents (2016 to 2025; each year from the next year's file, the latest year provisional), and Mossos d'Esquadra known offences for Barcelona and its 10 districts (family `es-mossos`, district residents from the Ajuntament).
- `factors.ts`: the Who split on the nationality basis for Catalonia and Barcelona province. Arrests 2020–2025 (from 2020, when Mossos records enter the series) as `nationals`, `foreign`, continents and, for Catalonia, 41 countries by ISO code against Idescat residents by country; the same two-way split for each core measure. Convictions as people (two-way) and as offences by continent; prison by continent for Catalonia. The `es-mossos-solved` caveat is regenerated with the share of offences the Mossos solved in the latest year.
- Region ids match WP5's map feature ids: municipalities are `es-` plus the Catalan name with the article first (`es-l-hospitalet-de-llobregat`), districts are `es-barcelona-<district>`.
- Eurostat rows for Catalonia and Barcelona province come from WP4's `pipeline/eu/out/es-eurostat.json` and are copied unchanged when that file exists.
