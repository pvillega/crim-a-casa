# pipeline/us

Writes every `us-*` file under `src/data/` (regions, observations, factors, sources, caveats).

```sh
python3 -I pipeline/us/fetch_nypd.py   # only to refresh the NYPD table; needs network, no key
python3 -I pipeline/us/build.py        # standard library only; reads data/usa/ and this folder
```

## Inputs

- `nyc_nypd_complaints_by_report_year_boro_offense.csv`: NYPD complaints from NYC Open Data `qgea-i56i`, grouped by **report** year (2020 to 2025), borough, level and offence. `data/usa/` groups the same dataset by occurrence date, which does not reproduce the NYPD's yearly figures. This table reproduces the design's 2025 numbers: 309 murders (Bronx 101, Brooklyn 92, Manhattan 53, Queens 60, Staten Island 3), 15,092 robberies, 579,561 complaints. `build.py` asserts them.
- `data/usa/rtci_big_cities_monthly.csv`: Real-Time Crime Index, summed over the 12 months of each year, for Philadelphia, Phoenix and San Antonio.
- `data/usa/census_population_2020_2025.csv`: July 1 populations, used for every rate.
- `data/usa/acs2025_1yr_nativity_race_agesex.csv`: B05001 non-citizen and foreign-born shares for the Who pages.

## Choices

- **One family per map.** New York City and its boroughs use `us-nypd`, so the city total and its parts come from one source. The three other cities use `us-rtci`, because their own portals undercount (Phoenix robbery is 25 to 30% below the FBI's figure) or count by report date over a short window (San Antonio).
- **NYPD categories.** Homicide is murder and non-negligent manslaughter, robbery is robbery, burglary is burglary, vehicle theft is grand larceny of a motor vehicle, and assault is felony assault. These are the counts the NYPD reports to the FBI: in 2025 they match the Index's New York counts within 1% (homicide 309 against 305, robbery 15,092 against 15,065, burglary 12,826 against 12,777, vehicle theft 13,532 against 13,520, assault 29,841 against 29,792). Theft adds petit to grand larceny, because FBI larceny-theft has no value threshold and the Index only carries grand larceny for New York. All recorded crime (`tot`) is every complaint, and only exists for New York.
- **Grades `us-nypd` against `us-rtci`.** A for homicide, robbery, burglary, vehicle theft and assault (same FBI categories, counts reproduce); B for theft (`us-nypd-larceny`); C for all recorded crime. The robbery row against `es-balance` now carries `rob-us-es-definition` for `us-rtci` as well as `us-nypd`.
- **Named differences on every US figure.** Burglary carries `us-burglary-all-buildings` (US burglary includes shops and offices; the measure is home burglary). Assault carries `us-assault-aggravated`. The latest Index year is `provisional` with `us-rtci-provisional`.
- **No nationality.** Each twin has one factors entry with `numerator: null`, the residents' non-citizen and foreign-born shares from the ACS, and the caveat `us-no-nationality`, whose link is the Texas DPS page (statewide charges of people identified as illegally present, the only US exception).
- **Tiers and maps.** New York City is tier L; its map draws the five boroughs. Every twin sets `map` to its own id (the others are one-feature outlines from WP5). Manhattan and the Bronx are tier S twins and parts of the New York map (`parent: us-new-york-city`). Brooklyn, Queens and Staten Island are parts with tier `none`.
