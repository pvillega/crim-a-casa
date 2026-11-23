# USA: New York City and other big cities

Small aggregate tables (under 1 MB total) built from free, keyless sources. Fetched 2026-11-23.
Rebuild them all with `python3 -I data/usa/fetch.py` from the repository root (standard library only).
Raw incident-level files are not stored; the script aggregates them on the fly.

| File | Source | Publisher | Coverage | License |
|---|---|---|---|---|
| `nyc_nypd_complaints_by_year_boro_offense.csv` | NYC Open Data, NYPD Complaint Data Historic [`qgea-i56i`](https://data.cityofnewyork.us/Public-Safety/NYPD-Complaint-Data-Historic/qgea-i56i) and Current YTD [`5uac-w243`](https://data.cityofnewyork.us/Public-Safety/NYPD-Complaint-Data-Current-Year-To-Date-/5uac-w243) | NYPD | NYC, by borough, 2006 to Sept 2026, felony/misdemeanor/violation, NYPD offense description | NYC Open Data terms of use (free reuse, no restrictions) |
| `chicago_crimes_by_year_type.csv` | Chicago Data Portal, Crimes 2001 to Present [`ijzp-q8t2`](https://data.cityofchicago.org/Public-Safety/Crimes-2001-to-Present/ijzp-q8t2) | Chicago Police Department | Chicago city, 2001 to Nov 2026, IUCR primary type and FBI code | Chicago Data Portal terms (free reuse) |
| `la_lapd_crimes_by_year_type_legacy.csv` | LA Open Data, Crime Data 2010-2019 [`63jg-8b9z`](https://data.lacity.org/Public-Safety/Crime-Data-from-2010-to-2019/63jg-8b9z) and 2020-2024 [`2nrs-mtv8`](https://data.lacity.org/Public-Safety/Crime-Data-from-2020-to-Present/2nrs-mtv8) | LAPD | LA city, 2010 to early 2024 (legacy system; 2024 is partial), Part 1/2 and crime code | LA Open Data terms (public domain style, free reuse) |
| `la_lapd_nibrs_offenses_by_year.csv` | LA Open Data, LAPD NIBRS Offenses [`k7nn-b2ep`](https://data.lacity.org/Public-Safety/LAPD-NIBRS-Offenses-Dataset/k7nn-b2ep) | LAPD | LA city, March 2024 to Nov 2026 (rows before 2024 are late reports of old events), NIBRS code | same |
| `sf_sfpd_incidents_by_year_category.csv` | DataSF, Incident Reports 2003-May 2018 [`tmnf-yvry`](https://data.sf.gov/Public-Safety/Police-Department-Incident-Reports-Historical-2003/tmnf-yvry) and 2018-present [`wg3w-h783`](https://data.sf.gov/Public-Safety/Police-Department-Incident-Reports-2018-to-Present/wg3w-h783) | SFPD | SF city, 2003 to Nov 2026. 2018 appears in both datasets (do not add them) | ODC Public Domain Dedication (PDDL) |
| `philadelphia_incidents_by_year_ucr.csv` | OpenDataPhilly, Crime Incidents (Carto table `incidents_part1_part2`) | Philadelphia Police Department | Philadelphia city, 2006 to Nov 2026, UCR code | OpenDataPhilly terms (free reuse) |
| `houston_hpd_nibrs_by_year.csv` | [HPD monthly NIBRS crime data](https://www.houstontx.gov/police/cs/Monthly_Crime_Data_by_Street_and_Police_Beat.htm) yearly CSVs `NIBRSPublicView2019..2026.csv` | Houston Police Department | Houston city, 2019 to mid 2026, NIBRS class (offense counts) | City of Houston public information, no stated license |
| `rtci_big_cities_monthly.csv` | Real-Time Crime Index / Crime Index ([crimeindex.org](https://crimeindex.org), [GitHub AH-Datalytics/rtci](https://github.com/AH-Datalytics/rtci) `docs/app_data/final_sample.csv`) | AH Datalytics (Jeff Asher), from agencies, state UCR programs and FBI CDE | Monthly FBI Part I counts (murder, rape, robbery, aggravated assault, burglary, theft, motor vehicle theft) Jan 2018 to Apr 2026 for NYC, Chicago, LA, Houston, Philadelphia, Phoenix, San Antonio, San Diego, Dallas, San Francisco and national samples; includes FBI covered population | Public data, free to use with attribution |
| `census_population_2020_2025.csv` | US Census Bureau Population Estimates, Vintage 2025 (`sub-est2025.csv`, `co-est2025-alldata.csv`, `cbsa-est2025-alldata.csv` under [www2.census.gov/programs-surveys/popest/datasets/2020-2025/](https://www2.census.gov/programs-surveys/popest/datasets/2020-2025/)) | US Census Bureau | July 1 population 2020 to 2025 for the 10 cities, the 5 NYC boroughs (= counties), 6 states, and 10 metro areas (MSAs) | US government work, public domain |

## Demographic tables (offender and victim factors, nativity)

Rebuilt by `python3 -I data/usa/fetch_demographics.py`. Fetched 2026-11-23.

| File | Source | Contents | License |
|---|---|---|---|
| `nyc_nypd_arrests_by_year_boro_demographics.csv` | NYC Open Data, NYPD Arrests Historic [`8h9b-rp9u`](https://data.cityofnewyork.us/Public-Safety/NYPD-Arrests-Data-Historic-/8h9b-rp9u) and YTD [`uip8-fykc`](https://data.cityofnewyork.us/Public-Safety/NYPD-Arrest-Data-Year-to-Date-/uip8-fykc) | Arrests by year, borough, level (F/M/V), perpetrator age group, sex and race, 2015 to Sept 2026 | NYC Open Data terms |
| `nyc_nypd_major_felony_suspects_victims_demographics.csv` | NYPD complaints (`qgea-i56i`, `5uac-w243`) | Seven major felonies by year and offense, with suspect or victim age group, sex and race, 2015 to Sept 2026. Suspect fields are often unknown (`(null)`, `UNKNOWN`) | NYC Open Data terms |
| `chicago_homicide_shooting_victims_demographics.csv` | Chicago Data Portal, Violence Reduction - Victims of Homicides and Non-Fatal Shootings [`gumc-mgzr`](https://data.cityofchicago.org/Public-Safety/Violence-Reduction-Victims-of-Homicides-and-Non-Fa/gumc-mgzr) | Victims by year, type, age band, sex, race, 1991 to Nov 2026 | Chicago Data Portal terms |
| `texas_dps_criminal_illegal_noncitizens_summary.csv` | [Texas DPS, Texas Criminal Illegal Noncitizen Data](https://www.dps.texas.gov/section/crime-records/texas-criminal-illegal-noncitizen-data) | Statewide charges and convictions of people DHS classified as illegally present, by offense group, June 2011 to Sept 2026, for two identification routes and two time windows. The page says "more than"/"over", so totals are lower bounds | Texas public information |
| `acs2025_1yr_nativity_race_agesex.csv` | Census ACS 2025 1-year, table-based summary file ([www2.census.gov/programs-surveys/acs/summary_file/2025/table-based-SF/](https://www2.census.gov/programs-surveys/acs/summary_file/2025/table-based-SF/)) | B05001 nativity and citizenship, B03002 race and Hispanic origin, B01001 sex by age, with margins of error, for the 10 cities, 5 NYC boroughs, 6 states and the US | Public domain |

None of the city or FBI crime data records citizenship or immigration status; only the Texas DPS table does, and it has no matching denominator for illegally present people (use DHS OHSS, Pew or MPI estimates of the unauthorized population, which are modeled).

Notes:

- City portal counts are police-recorded incidents or complaints, in each department's own categories. Use the `fbi_code`/`ucr_general`/`nibrs_class` columns or the RTCI file to map to FBI Part I offenses before comparing cities.
- NYC's public data counts complaints; RTCI's NYC property figure counts only grand larceny (felony theft), so NYC property crime looks low against other cities.
- The last year in each file is partial.
- The FBI Crime Data Explorer API (`api.usa.gov/crime/fbi/cde/...`) gives the official per-agency figures but needs a free api.data.gov key for more than a few calls; it is not used by the script.
