# pipeline/uk: UK data adapter (WP2)

`python3 -I pipeline/uk/build.py`, run from the repository root, rewrites every `gb-*` file under `src/data/` (regions, observations, factors, sources, caveats) from the raw files in `data/uk/`. It uses only the Python standard library; `sheets.py` reads the `.xlsx` and `.ods` files. The script is deterministic, so running it twice gives the same files.

## Regions

| Id | Tier | Role | Map | What it is |
| --- | --- | --- | --- | --- |
| `gb-greater-london` | L | twin | own | The 33 boroughs, including the City of London |
| `gb-outer-london` | M | twin | own | The 19 Outer London boroughs |
| `gb-inner-london-west`, `gb-outer-london-south` | S | twin | own | ITL2 borough groups in `pairs.json` |
| `gb-inner-london-east`, `gb-outer-london-east-and-north-east`, `gb-outer-london-west-and-north-west` | none | context | own | The other three ITL2 groups |
| `gb-<borough>` (33) | none | part | null | Parent `gb-greater-london`, `featureId` equal to the id |
| `gb-birmingham` | S | twin | own | Birmingham local authority, drawn as a single outline |
| `gb-england-and-wales` | none | context | null | Holds the prison figures only |

Every borough has `gb-greater-london` as its parent, even though it also appears in the Outer London and ITL2 maps. Groups take their boroughs from `data/uk/population/london_borough_itl2_lookup.csv`, and WP5 cuts those maps with the same lookup. Populations are ONS mid-year estimates from 2021 to 2025. The boroughs sum exactly to the ONS London figure, and the script checks this.

## Recorded crime (`observations/`)

- **Source.** Home Office police recorded crime, Community Safety Partnership tables (family `gb-police`). A CSP is one borough or local authority.
- **Years.** Calendar years 2021 to 2025, each built from four financial quarters (Q4 of one financial year plus Q1 to Q3 of the next), so they line up with the Spanish calendar years. The rate is per the measure's `per` residents of that year's mid-year estimate, rounded to 2 decimals.
- **Unassigned Met crime.** The Met's "Unassigned Metropolitan Police" CSP counts toward Greater London only. In 2025 it was 5.3% of Met crime, and 9% of theft. The script checks that Greater London equals the Met plus City of London totals in the force-level tables, and the two match exactly.

The measures use these offence codes:

| Measure | Codes |
| --- | --- |
| `hom` | 1, 4.1, 4.2, 4.10 (murder, manslaughter, infanticide, corporate manslaughter) |
| `rob` | 34A, 34B (robbery of personal and of business property) |
| `bur` | 28I to 28L, 29B (burglary of a home, including attempted, distraction and aggravated burglary). Only 2024 and 2025: the home code exists from April 2023, and earlier years mixed in sheds and garages. |
| `the` | 39, 44, 46, 40 to 43, 47, 49, 49A (theft from the person, bicycle theft, shoplifting, other theft). Not burglary, vehicle offences or blackmail. |
| `veh` | 48, 37.2 (theft or unauthorised taking of a motor vehicle, aggravated vehicle taking) |
| `asl` | Home Office subgroup "Violence with injury" |
| `tot` | All codes. Fraud is excluded because it is recorded nationally. |

Every non-homicide row carries `gb-one-crime-per-victim`, the named difference behind the grade B rows in `comparability.json`. The theft row against `es-balance` is also grade B and carries `gb-es-theft-definition`: in Spain a theft that forces a lock or window is robbery with force, not theft. Assault against `es-balance` stays grade C, because the Balance counts only serious and less serious injuries and leaves out minor ones, which the Home Office "violence with injury" subgroup includes. Burglary rows also carry `gb-burglary-home-only`. Rows for boroughs, Outer London and the groups carry `gb-met-unassigned`.

## Nationality (`factors/`)

- **`gb-greater-london`: arrests in 2024.** Met custody records by self-declared nationality, from Mayor's Question 1263/2025.
  - The unit is events. `total` is every record, `count` is records with a non-UK nationality, and `unknownShare` covers NULL, Unknown and Refused. The result is 35,672 of 125,770 records (28.4%), with 10.7% unknown.
  - These count as British: British, England, Scotland, Wales, Northern Ireland and Channel Islands. British Overseas Territories nationalities count as foreign, as they do in the census passport table.
- **`gb-england-and-wales`: prison on 30 September 2026.** MoJ OMSQ Table 1.Q.9, all custody types: 10,217 foreign nationals of 87,712 (11.6%), with 188 not recorded.
- **Denominators.** Both factors carry two Census 2021 denominators for the same area:
  - Nationality, from TS005 passports held. Foreign means everyone without a UK passport, except those holding no passport, who count as British. This gives 23.3% in London and 9.9% in England and Wales.
  - Birth, from TS004 country of birth outside the UK. This gives 40.6% in London and 16.8% in England and Wales.
