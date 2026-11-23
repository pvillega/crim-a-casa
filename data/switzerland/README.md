# Switzerland crime and population data

Fetched 2026-11-23. All sources are free official statistics.

## bfs/ (Federal Statistical Office, Polizeiliche Kriminalstatistik PKS and STATPOP)

License: BFS open data terms, free use including commercial with source attribution ("Source: FSO/BFS"), https://www.bfs.admin.ch/bfs/en/home/fso/swiss-federal-statistical-office/terms-of-use.html
PKS counts offences recorded by cantonal police under the Swiss Criminal Code (StGB), by year the offence was recorded. Offences are counted per offence (not per case); accused persons are counted once per year per level (canton, Switzerland), so canton sums exceed the Swiss total.

| File | Source | Content |
| --- | --- | --- |
| `pks_offences_stgb_by_canton_2009-2025.csv` | STAT-TAB px-x-1903020100_101 (PxWeb API, `https://www.pxweb.bfs.admin.ch/api/v1/de/px-x-1903020100_101/px-x-1903020100_101.px`) | Offences by StGB article (267 offence rows, incl. totals), Switzerland and 26 cantons, 2009–2025; completed+attempted and solved+unsolved totals only |
| `pks_accused_stgb_by_offence_canton_residence_group_2009-2025.csv` | STAT-TAB px-x-1903020100_102 | Accused persons by StGB offence, Switzerland and 26 cantons, residence group (all, Swiss, permanent foreign resident population, asylum population, other foreigners), all sexes and ages, 2009–2025 |
| `pks_accused_stgb_total_by_canton_residence_group_sex_age_2009-2025.csv` | STAT-TAB px-x-1903020100_102 | Accused persons, all StGB offences, by canton, residence group, sex and 18 age classes, 2009–2025 |
| `pks_accused_stgb_by_title_residence_status_nationality_2009-2025.xlsx` | BFS asset 36455913 | Accused persons by StGB title, residence status and ~50 nationalities, Switzerland, one sheet per year |
| `pks_accused_stgb_by_sex_age_residence_status_nationality_2009-2025.xlsx` | BFS asset 36455916 | Accused persons by sex, age, residence status and nationality, Switzerland, one sheet per year |
| `pks_offences_and_victims_stgb_2009-2025.xlsx` | BFS asset 36456042 | Offences and injured persons (victims) by StGB article, Switzerland |
| `pks_violent_offences_and_victims_2009-2025.xlsx` | BFS asset 36455973 | Violent offences and victims (sex, age), Switzerland |
| `pks_selected_offences_cities_30k_2009-2025.xlsx` | BFS asset 36455965 | Rates per 1,000 inhabitants for selected violent and property offences, cities with ≥30,000 inhabitants (Zürich, Genève, Basel, Bern, Lausanne, ...) |
| `pks_selected_offences_cantons_2009-2025.xlsx` | BFS asset 36455976 | Same rates by canton |
| `statpop_permanent_population_by_nationality_2010-2025.csv` | STAT-TAB px-x-0102010000_101, permanent resident population, all ages and sexes | Population on 31 December by country, canton, district and commune; nationality total / swiss / foreign. Reshaped to `year,level,name,nationality,population` (commune names keep their BFS number) |
| `statpop_population_by_canton_permit_type_2010-2025.csv` | STAT-TAB px-x-0103010000_101 | Permanent and non-permanent population by canton and residence permit (Swiss, B, C, Ci, F, L, N, ...), for denominators of the PKS residence groups (asylum population = permits N and F) |
| `statpop_permanent_population_switzerland_by_nationality_detail_2010-2025.csv` | STAT-TAB px-x-0103010000_101 | Permanent population of Switzerland by ~200 nationalities (wide format: one column per nationality, one row per year) |
| `statpop_permanent_population_CH_ZH_swiss_vs_total_by_sex_age_2010-2025.csv` | STAT-TAB px-x-0103010000_101 | Permanent population, Switzerland and canton Zürich, Swiss vs all, by sex and 5-year age class (for age standardisation) |

Rates: BFS computes PKS rates per 1,000 permanent residents and uses the population at 31 December of the *previous* year (e.g. 2024 rates use STATPOP 2023). Accused persons from the asylum population and "other foreigners" (cross-border commuters, tourists, people without legal residence) have no matching resident denominator.

## zurich/ (Canton of Zürich open data)

| File | Source | Content |
| --- | --- | --- |
| `ktzh_pks_straftaten_tatbestandgruppe_gemeinden_stadtkreise.csv` | Open Data Zürich, https://data.stadt-zuerich.ch/dataset/ktzh_pks_straftaten_tatbestandgruppe_gemeinden_stadtkreise (publisher: Kantonspolizei Zürich / Statistisches Amt Kanton Zürich) | Offences by offence group (StGB titles, narcotics, foreign nationals act), completed/attempted, residents and rate per 1,000, for selected communes and the 12 districts (Stadtkreise) of the city of Zürich, 2009–2022 (not updated since) |

License: CC BY 4.0.

## scripts/

Helpers used to fetch the BFS STAT-TAB extracts (PxWeb API limits: 100,000 cells per query; large queries are slow and fail when run in parallel, so they are split and run sequentially):

- `bfs_accused.sh`: accused persons (px-x-1903020100_102) per canton into `/tmp/bfs2/`; the two `pks_accused_stgb_*.csv` files are these per-canton CSVs concatenated with one header.
- `bfs_pop_permit.sh`: STATPOP px-x-0103010000_101, one year per call, into `/tmp/pop/` (`YEARS="2025 2024" bash bfs_pop_permit.sh` limits the years).
- `assemble_pop.py`: combines `/tmp/pop/` into the three `statpop_*permit*`, `*nationality_detail*` and `*sex_age*` CSVs (`python3 -I assemble_pop.py`).

The offences table (`pks_offences_stgb_by_canton_2009-2025.csv`) used the same per-canton query against px-x-1903020100_101; `statpop_permanent_population_by_nationality_2010-2025.csv` is px-x-0102010000_101 reshaped to long format.
