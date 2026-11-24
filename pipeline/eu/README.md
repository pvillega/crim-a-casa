# pipeline/eu and pipeline/ch (WP4: Switzerland and EU)

Python 3 standard library only, no network. Regenerate with:

```sh
python3 pipeline/eu/build.py   # EU twins, shared Eurostat sources and caveats, Spanish hand-off
python3 pipeline/ch/build.py   # Switzerland, 26 cantons, canton of Zurich
```

Both scripts read only `data/eu/` and `data/switzerland/`, overwrite the files below, and stop on an assertion if a figure quoted in the design or the source catalogue no longer reproduces.

## Shared ids (other packages use these strings)

| What | Id |
| --- | --- |
| Eurostat family (crim_gen_reg and crim_off_cat) | `eurostat` |
| Source, regional offences | `eurostat-crim-gen-reg` |
| Source, country offences (fallback when a country has no crim_gen_reg row) | `eurostat-crim-off-cat` |
| Source, population on 1 January | `eurostat-demo-r-pjanaggr3` |
| Caveat, Spanish theft | `eurostat-theft-spain` |
| Flag that forces grade C | `not-comparable` |
| Swiss PKS family | `ch-pks` (source `ch-bfs-pks-offences`) |

## The Spanish theft rule

Eurostat's theft figure (ICCS 0502) for Spain leaves out minor thefts (*delitos leves*): for Catalonia in 2024 Eurostat counts 78,980 thefts and the Ministry's Balance counts 168,501. Robbery, burglary, vehicle theft, assault and homicide match the Balance (Catalonia 2024 robbery: 24,734 in both).

So every Eurostat theft row for a Spanish region carries the flag `not-comparable` and the caveat `eurostat-theft-spain`, which makes any duel that uses it grade C. WP4 does not write `es-*` files. `pipeline/eu/out/es-eurostat.json` holds the Eurostat rows for `es-catalonia` (ES51) and `es-barcelona-province` (ES511), keyed by region id, ready to append unchanged to `src/data/observations/es-*.json`. The flag is applied only here. Barcelona city has no NUTS 3 region, so it has no Eurostat rows.

## Regions

| Id | Unit | Tier | Note |
| --- | --- | --- | --- |
| `ch-switzerland` | CH | L | Parts: the 26 cantons (`ch-<BFS name>`, such as `ch-geneve`, `ch-st-gallen`) |
| `at-austria`, `se-sweden`, `cz-czechia`, `hu-hungary`, `pt-portugal` | Country | L | |
| `fr-auvergne-rhone-alpes` | FRK | L | |
| `at-vienna` | AT130 | S | |
| `de-munich` | DE212 (city) | S | Eurostat has no 2020 to 2022 rows; homicide 2024 is 1 (12 in 2023) |
| `it-milan` | ITC4C, metropolitan city, 3.2M | S | No smaller Eurostat unit; caveat `it-milan-metropolitan-city`; latest year 2023 |
| `cz-prague` | CZ010 | S | |
| `hu-budapest` | HU110 | S | |
| `se-stockholm` | SE110, county, 2.5M | S | No smaller Eurostat unit; caveat `se-stockholm-county`; no homicide row |
| `ch-zurich` | CH040, canton, 1.6M | S | Also a part of `ch-switzerland` |

Every twin's `map` is its own id (WP5 geometry). Populations are Eurostat's 1 January figures.

## Observations

- Eurostat, 2015 to 2024, for hom, rob, bur, the, veh, asl. Eurostat letter flags become `series-break` (b) and `estimated` (e); `p` sets `provisional`.
- `ch-pks`, 2015 to 2025, for Switzerland and every canton: robbery (Art. 140) and all Criminal Code offences (`tot`). Rates use residents on 31 December of the year before, as the BFS does, which equals Eurostat's 1 January population. Other PKS articles are left out because they do not match the measures: burglary (Einbruchdiebstahl) covers every kind of premises, vehicle theft (Fahrzeugdiebstahl) includes bicycles, and homicide (Tötungsdelikte) includes attempts.

## Factors (Who pages)

- `ch-switzerland`, `ch-zurich`: PKS accused persons 2025 (stage `arrests`), all foreign groups against foreign residents, plus a residents-only adjustment: foreign permanent residents among Swiss and resident accused, against the same two groups of residents (permits N, F and S left out, because the PKS counts them as the asylum population). `ch-switzerland` also has Eurostat convictions by citizenship.
- `at-austria`, `cz-czechia`, `hu-hungary`, `pt-portugal`: Eurostat `crim_just_ctz` suspects and convicted persons by citizenship, with the foreign share of residents from `migr_pop1ctz` for the same year. Eurostat's own `P_HTHAB` rates divide by the whole population and are not used. Sweden and France publish no citizenship split there; Italy has suspects only, without a matching denominator year.

## Not covered

No `nl-*`, `de-*` Länder or French département files: the Netherlands has no twin, and the CBS, BKA and SSMSI files in `data/eu/` are not used yet.
