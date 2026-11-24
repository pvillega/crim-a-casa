# src/data/geo: map geometry

One simplified TopoJSON file per map, `<mapId>.topo.json`, plus `attribution.json`. `pipeline/geo/build.mjs` writes all of them; rebuild with `node pipeline/geo/build.mjs` from the repository root (downloads are cached in `pipeline/geo/.cache/`, mapshaper runs through `npx`). `geo.test.ts` checks them against the region files.

## Layout

- **Map id = region id.** Every home region and twin has a map. A region with parts draws them (Catalonia's provinces, Barcelona's districts, London's boroughs, New York's boroughs, Switzerland's cantons); any other region has a one-area map whose single feature id is its own id (`gb-birmingham`, `at-austria`). A canton that is a twin (`ch-zurich`, `ch-vaud`, `ch-luzern`) has its own one-area map and is also drawn in `ch-switzerland`.
- **Object `areas`**: polygons. Each geometry's `id` is a region's `featureId`, which equals its region id; `properties.name` is the source's name, for debugging only (display names come from the region files).
- **Object `towns`** (in `es-catalonia` and the four province maps): points for the Catalan municipalities in the 2025 Balance de Criminalidad, which lists every municipality over 20,000 residents. `es-catalonia` has all 70; each province map has its own (Barcelona 49, Girona 10, Lleida 1, Tarragona 10) on the province outline, its one area. Each point sits on the municipality's seat (ICGC cap de municipi) and has `properties.ine`, the 5-digit INE code.
- A region can be drawn in several maps with the same id: a London borough is in `gb-greater-london`, in its ITL2 group map and, if it is an outer borough, in `gb-outer-london`. The ITL2 groups and Outer London come from the same borough geometry, using `data/uk/population/london_borough_itl2_lookup.csv`.
- **Coordinates** are longitude and latitude (WGS84), quantised to 10,000 steps across the map's `bbox`. Outer rings are clockwise and holes counter-clockwise, as in d3-geo; projecting to planar kilometres is the map engine's job (`src/lib/map3d`).
- **Detail** scales with the map: a vertex every 1/300 of its longer side, and islands under 1/10,000 of its bounding square dropped. Every map is under 6 KB gzip; the budget is 30 KB.

## Sources and licences

`attribution.json` lists each source with its licence and attribution text, and which sources each map uses. Licences were checked on 2026-11-24.

| Maps | Source | Licence |
| --- | --- | --- |
| `es-catalonia`, `es-barcelona-province`, `es-girona-province`, `es-lleida-province`, `es-tarragona-province` | ICGC, Divisions administratives (WFS) | CC BY 4.0 |
| `es-barcelona` | Ajuntament de Barcelona, Districtes i barris | CC BY 4.0 |
| London maps, `gb-birmingham`, `gb-suffolk`, `gb-dorset`, `gb-cumbria` | ONS, Local Authority Districts (December 2024) BGC | Open Government Licence v3.0, contains OS data |
| `us-new-york-city`, `us-manhattan`, `us-bronx` | NYC Open Data, Borough Boundaries | No restrictions on use (NYC Admin. Code § 23-502(d)) |
| `us-philadelphia`, `us-phoenix`, `us-san-antonio` | US Census Bureau, cartographic boundary places 2024 | Public domain |
| `ch-switzerland`, `ch-zurich`, `ch-vaud`, `ch-luzern` | swisstopo, swissBOUNDARIES3D 2026-01 | swisstopo free geodata, commercial use allowed with source |
| `at-austria`, `se-sweden`, `cz-czechia`, `hu-hungary`, `pt-portugal`, `fr-auvergne-rhone-alpes`, `se-stockholm`, `fr-haute-savoie`, `fr-pyrenees-atlantiques`, `fr-gard`, `fr-pyrenees-orientales`, `fr-savoie`, `at-tyrol`, `at-vorarlberg`, `at-salzburg`, `it-genoa`, `it-south-tyrol`, `pt-algarve` | Natural Earth 1:10m | Public domain |
| `at-vienna`, `de-munich`, `cz-prague`, `hu-budapest`, `it-milan` | OpenStreetMap boundary relations | ODbL 1.0; these five files are derived databases under the ODbL |

**Eurostat GISCO is not used.** Its download terms for NUTS, countries and LAU grant use "on condition that the data will not be used for commercial purposes", with "© EuroGeographics for the administrative boundaries"; commercial use needs a EuroGeographics licence.

Drawing choices: `pt-portugal` shows mainland Portugal (the Azores and Madeira are left out of the drawing, not the figures); `it-milan` is the Metropolitan City (NUTS 3 ITC4C) and `se-stockholm` is Stockholm County (NUTS 3 SE110), the units of the Eurostat figures; `it-genoa` (ITC33), `it-south-tyrol` (ITH10) and `pt-algarve` (PT150) are Natural Earth's provinces of Genova and Bolzano and district of Faro, which have the same boundaries; the three English maps are police force areas, dissolved from their local authorities (Suffolk: Babergh, East Suffolk, Ipswich, Mid Suffolk, West Suffolk; Dorset: Dorset, Bournemouth, Christchurch and Poole; Cumbria: Cumberland, Westmorland and Furness); `se-stockholm` comes from Natural Earth because the OpenStreetMap county boundary runs out into the sea.
