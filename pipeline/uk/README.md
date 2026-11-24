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
| `gb-suffolk`, `gb-dorset`, `gb-cumbria` | none | twin | null until their outlines are on main, then own | Police force areas, twins of Girona, Lleida and Tarragona provinces; `featureId` equal to the id |
| `gb-england-and-wales` | none | context | null | Holds the prison figures only |

Every borough has `gb-greater-london` as its parent, even though it also appears in the Outer London and ITL2 maps. Groups take their boroughs from `data/uk/population/london_borough_itl2_lookup.csv`, and WP5 cuts those maps with the same lookup. Populations are ONS mid-year estimates from 2021 to 2025. The boroughs sum exactly to the ONS London figure, and the script checks this.

## Recorded crime (`observations/`)

- **Source.** Home Office police recorded crime, Community Safety Partnership tables (family `gb-police`). A CSP is one borough or local authority.
- **Years.** Calendar years 2021 to 2025, each built from four financial quarters (Q4 of one financial year plus Q1 to Q3 of the next), so they line up with the Spanish calendar years. The rate is per the measure's `per` residents of that year's mid-year estimate, rounded to 2 decimals.
- **Police force areas.** Suffolk, Dorset and Cumbria are counted from the force tables (`ho_prc_pfa_quarterly_*`), with the same codes and calendar years. The script checks them against the sum of each force's CSPs, and in 2021 to 2025 the two match exactly. Residents are the ONS mid-year estimates of the force's local authorities on April 2023 boundaries: Babergh, East Suffolk, Ipswich, Mid Suffolk and West Suffolk; Dorset with Bournemouth, Christchurch and Poole; Cumberland with Westmorland and Furness. Their rows carry the same caveats as Birmingham's.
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

Each factors file holds one split, basis nationality. It gives `nationals`, `foreign`, the six continent groups (`parent: "foreign"`: africa, americas, asia, europe, oceania, and other for British Overseas Territories), and countries as two-letter codes with their continent as `parent`. Every entry shares one `numerator.total` and one `unknownShare`.

- **`gb-greater-london`: arrests in 2024.** Met custody records by self-declared nationality, from the Greater London Authority's published answer on arrests by nationality. The unit is events. 35,672 of 125,770 records (28.4%) are foreign: Europe 16,824, Asia 7,914, Africa 7,117, the Americas 3,662. 10.7% have no nationality (NULL, Unknown, Refused).
- **`gb-england-and-wales`: prison on 30 September 2026.** MoJ prison population by nationality (Table 1.Q.12), people. 10,217 of 87,712 (11.6%) are foreign, which matches the nationality-group table; 188 are not recorded. The script checks that the MoJ's own regions agree with the continents used here.
- **Spellings.** `nationalities.py` maps every label to an ISO code. The Met's old custody system (NSPIS, to November 2022) used country names such as "Romania", and the current one (CONNECT) uses demonyms such as "Romanian". The MoJ has its own spellings. All three map to the same code, and a label the table does not know stops the build. British, England, Scotland, Wales, Northern Ireland, Channel Islands and Isle of Man count as nationals. Two vague labels ("Congolese", "Serb or Croat") count in their continent but not as a country.
- **Continents follow the census groups**, so both sides of each ratio match: Turkey, Cyprus and the Caucasus are Europe; the Middle East and Central Asia are Asia; the Caribbean is the Americas.
- **Countries appear only where the census names them** (34 passport countries), so every country row has residents to compare with. The rest stay in their continent and show as "Other countries". Albania is the largest of these: 1,597 London custody records and 878 prisoners.
- **Denominators.** Census 2021 for the same area:
  - Nationality, from passports held. Nationals are UK passport holders plus people holding no passport, whose nationality the census does not ask. Foreign is everyone else, 23.3% in London and 9.9% in England and Wales.
  - Country of birth, the second denominator: born in the UK for nationals, born abroad for foreign (40.6% and 16.8%), and each continent and country the birth table names. The birth table has no British Overseas Territories row, and it names no country of birth for Japan.
