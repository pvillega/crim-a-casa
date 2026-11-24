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

So every Eurostat theft row for a Spanish region carries the flag `not-comparable` and the caveat `eurostat-theft-spain`, which makes any duel that uses it grade C. WP4 does not write `es-*` files. `pipeline/eu/out/es-eurostat.json` holds the Eurostat rows for `es-catalonia` (ES51), `es-barcelona-province` (ES511), `es-girona-province` (ES512), `es-lleida-province` (ES513) and `es-tarragona-province` (ES514), keyed by region id, ready to append unchanged to `src/data/observations/es-*.json`. The flag is applied only here. Barcelona city has no NUTS 3 region, so it has no Eurostat rows.

## Assault

Eurostat's assault (ICCS 02011) is serious plus minor assault, and most countries send both (Spain 123,030 in 2024, of which 28,724 serious). Czechia cannot: an injury that does not hamper daily life for about a week is a misdemeanour there, not a crime, so its assault equals its serious assault (4,253 both). Czech assault rows carry the flag `not-comparable` and the caveat `eurostat-assault-czechia`. Germany sent serious assault only up to 2019 and all assault from 2023 (612,865 against 133,084), with no Eurostat `b` flag, so German 2023 assault rows carry `series-break`. Both rules live in `common.py` and apply to every region of the country.

Residential burglary may also differ: Switzerland sends 27,576 for 2024, against 19,693 forced entries into flats and houses in the BFS report; the rest is probably residential sneak-in theft (Einschleichdiebstahl), which ICCS counts as burglary and Spain counts as theft. This is not confirmed, so Swiss burglary rows (Switzerland and every canton) carry the flag `definition-differs`, which caps any comparison at grade B, and the caveat `ch-burglary-sneak-in`, until the BFS confirms what it sends.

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
| `fr-haute-savoie`, `fr-pyrenees-atlantiques`, `fr-gard`, `fr-pyrenees-orientales`, `fr-savoie` | FRK28, FRI15, FRJ12, FRJ15, FRK27 | none | Regions abroad for Girona, Lleida and Tarragona |
| `at-tyrol`, `at-vorarlberg`, `at-salzburg` | AT33, AT34, AT32 | none | Same |
| `it-genoa`, `it-south-tyrol` | ITC33 (metropolitan city), ITH10 | none | Same; South Tyrol's latest year is 2023 |
| `pt-algarve` | PT150 | none | Same |
| `ch-vaud`, `ch-luzern` | CH011, CH061, cantons | none | Twins for the small provinces, still parts of `ch-switzerland`; Swiss flags unchanged |

Every twin's `map` is its own id, written once `src/data/geo/<id>.topo.json` exists (`own_map` in `common.py`; rerun both scripts after new geometry lands). Populations are Eurostat's 1 January figures.

## Observations

- Eurostat, 2015 to 2024, for hom, rob, bur, the, veh, asl. Eurostat letter flags become `series-break` (b) and `estimated` (e); `p` sets `provisional`.
- `ch-pks`, 2015 to 2025, for Switzerland and every canton: robbery (Art. 140) and all Criminal Code offences (`tot`). Rates use residents on 31 December of the year before, as the BFS does, which equals Eurostat's 1 January population. Other PKS articles are left out because they do not match the measures: burglary (Einbruchdiebstahl) covers every kind of premises, vehicle theft (Fahrzeugdiebstahl) includes bicycles, and homicide (Tötungsdelikte) includes attempts.
- Swiss vehicle theft (Eurostat, Switzerland and every canton) carries the flag `not-comparable` and the caveat `ch-vehicle-theft-ebikes`. Eurostat's figure is the PKS Fahrzeugdiebstahl without bicycles (BFS 357.4 against Eurostat 354.9 per 100,000 in 2024), and Swiss law classes e-bikes and e-scooters as mopeds: in 2024 they were 26,761 of its 32,053 thefts (BFS PKS 2024 report, table T 26). Spain's Balance counts only motor vehicles and mopeds (arts. 244, 253 and 254), so do Austria's 1,624 (Bundeskriminalamt: 882 cars, 904 motorcycles and mopeds, 85 lorries including attempts; bicycles apart). The Swiss rate grew 4.7 times from 2015 to 2024, no other twin's did.

## National sources beside Eurostat (`pipeline/eu/national.py`)

- `de-munich`: Bundeskriminalamt city table for 2025 (family `de-pks`): all offences, robbery, home burglary, car theft, simple assault and completed homicide.
- `fr-auvergne-rhone-alpes`: SSMSI regional file, 2016 to 2025 (family `fr-ssmsi`). It counts victims for homicide, assault and theft, and vehicles for vehicle theft (caveat `fr-ssmsi-units`).
- `nl-netherlands` (context, no tier): Eurostat rows plus CBS registered crime (`tot`, family `nl-cbs`).
- `de-bavaria` (context, no tier): Eurostat rows for DE2. It exists for its Who split.

These families have no rows in `comparability.json`, so against other families they are grade C. Duels with European twins still use Eurostat on both sides.

## Who splits (factors)

- **Switzerland and every canton** (`ch-*`, basis `residence`): accused people as `nationals`, `foreign-residents`, `asylum` and `non-residents`, for all offences and for homicide, robbery, burglary and assault, against residents by permit on 31 December of the year before. The groups follow the BFS definition: foreign residents hold permits B, C or Ci (diplomats and international officials included); the asylum population is permits F, N **and S**, whatever the length of stay (non-permanent F, N and S residents are added to the denominator); permit L and everyone without a permit are non-residents, with no denominator. There is no split for theft or vehicle theft (caveat `ch-pks-offence-rows`). Splits with a suppressed cell (BFS "X") are left out. In 2025, non-residents were 19.8% of accused; all foreign nationals were 2.1× their share of residents, and foreign residents alone 1.2×.
- **Switzerland, nationality**: accused with a B, C or Ci permit as `nationals` and `foreign`, then continents, then the 41 countries the BFS lists (ISO codes, Kosovo `xk`), with `other` for the rest, against permanent residents by nationality. Residents only on both sides. Switzerland also has Eurostat convictions by citizenship.
- **German cities and states**: `de-munich` has nationals and foreign suspects for all offences and each core measure. `de-bavaria` has the foreign part split by reason for stay: `non-residents`, `illegal-stay`, `asylum` (with tolerated stay), `protected` and `other-legal-stay`. Totals leave out offences only foreigners can commit (key 890000). The BKA files have no residents by nationality, so these splits have no denominators.
- **Other European twins**: `at-austria`, `cz-czechia`, `hu-hungary`, `pt-portugal` have Eurostat suspects and convicted persons as `nationals` and `foreign`, with residents by citizenship for the same year. Sweden, France and Italy publish no usable citizenship split there.
- **Netherlands** (basis `background`): CBS suspects 2025 as `native-background`, `first-generation` and `second-generation`, with the published rate per 10,000 of each group and the rate of everyone else. The shares of residents are derived from those rates.
