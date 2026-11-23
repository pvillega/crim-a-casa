# UK and London crime data

All files fetched on 2026-11-23. Everything here is published under the UK Open Government Licence (OGL). The London Datastore marks the MPS dataset as OGL v2; the rest is OGL v3. Reuse is free with attribution, for example "Contains public sector information licensed under the Open Government Licence".

## london-mps/: Metropolitan Police recorded crime by borough, ward and LSOA

- Source: London Datastore, "MPS Recorded Crime: Geographic Breakdown", https://data.london.gov.uk/dataset/mps-recorded-crime-geographic-breakdown-exy3m (publisher: Metropolitan Police Service, updated monthly).
- Files: monthly counts by Home Office crime group and subgroup, in wide format with one column per month (YYYYMM).
  - `mps_borough_level_crime_recent24m_2024-11_2026-10.csv`: 32 boroughs plus "Aviation Policing" and "Unknown".
  - `mps_borough_level_crime_historical_2020-11_2024-10.csv`
  - `mps_ward_level_crime_recent24m_2024-11_2026-10.csv`: 2022 ward boundaries.
  - `mps_ward_level_crime_historical_2020-11_2024-10.csv`
  - `mps_lsoa_level_crime_recent24m_2024-11_2026-10.csv`: excludes sexual offences and some subgroups, for disclosure reasons. Do not sum LSOAs to get borough totals.
- Caveats: covers the Met only, so the City of London (City of London Police) is missing. The data come from the CONNECT system since February 2024, so take care when comparing with older files. The Datastore page also has a pre-2019 series under the old categories, back to 2008/2010; it is not downloaded here.

## ons-home-office/: official police recorded crime for England and Wales

- `ons_pfa_tables_ye_june2026.xlsx`: ONS "Crime in England and Wales: Police Force Area data tables", year ending June 2026, from https://www.ons.gov.uk/peoplepopulationandcommunity/crimeandjustice/datasets/policeforceareadatatables . It has counts and rates per 1,000 people by police force area (Tables P1 to P8) and by Community Safety Partnership, which is usually one local authority (Tables C1 to C5, with mid-2024 population). It is updated quarterly.
- `ho_prc_pfa_quarterly_2012-13_to_2026-27Q1.csv.gz`: Home Office "Police recorded crime open data, Police Force Area tables, year ending March 2013 onwards" (file `prc-pfa-mar2013-onwards-tables-221026.ods`), from https://www.gov.uk/government/statistical-data-sets/police-recorded-crime-and-outcomes-open-data-tables . I converted it from ODS by joining all yearly sheets into one CSV, with values unchanged. Columns: Financial Year, Financial Quarter, Force Name, Offence Description, Offence Group, Offence Subgroup, Offence Code, Number of Offences.
- `ho_prc_csp_quarterly_2020-21_to_2026-27Q1.csv.gz`: the same publisher's Community Safety Partnership tables, year ending March 2021 to year ending June 2026 (file `prc-csp-mar21-jun26-tables-221026.ods`), converted the same way. Columns: Financial Year, Financial Quarter, Police Force, CSP Name, Offence Description, Offence Group, Offence Subgroup, Offence Code, Offence Count. The Met has an extra "Unassigned Metropolitan Police" CSP, about 44k crimes a year, that cannot be placed in a borough. Older CSP files, back to 2002/03, are on the same gov.uk page.
- `ho_prc_geog_reference_csp_pfa_region.csv`: maps each CSP to its police force, region and ONS code.
- `ho_prc_offence_reference.ods`: maps offence codes to the old (pre-2013) and new offence groups.
- These figures exclude fraud, which is counted nationally by Action Fraud/NFIB. Financial years run from April to March.

## population/: ONS mid-year population estimates

- `ons_mye_regions_countries_2011_latest.csv`: UK regions and countries, mid-2011 to mid-2025.
- `ons_mye_local_authorities_2011_latest.csv`: all UK local authority districts (April 2023 boundaries), mid-2011 to mid-2025, including the 33 London boroughs.
- `ons_sape_london_lsoa21_2024.csv`: London LSOA (2021) population, mid-2024.
- Source: Nomis API, datasets NM_2002_1 (MYE) and NM_2014_1 (small area estimates), https://www.nomisweb.co.uk . Total population, all ages, both sexes.
- `london_borough_itl2_lookup.csv`: written by hand from ONS ITL 2025 definitions (https://www.ons.gov.uk/methodology/geography/ukgeographies/eurostat). It maps each borough to its ITL2 area (five areas of 1.1M to 2.4M people) and to Inner or Outer London.

## offender-victim-characteristics/: crime by nationality, country of birth, ethnicity, age and sex

Fetched 2026-11-23. All files are under OGL v3, except the Met file, which is a Mayor's Question answer that the GLA published under OGL.
- `moj_omsq_prison_population_30sep2026.ods`: MoJ Offender Management Statistics Quarterly, prison population on 30 Sep 2026, England and Wales, from https://www.gov.uk/government/statistics/offender-management-statistics-quarterly-april-to-june-2026 . Tables 1.Q.9 to 1.Q.13 give **nationality**: British, foreign or not recorded, a time series, about 170 individual nationalities, and nationality by prison. Other tables give sex, age, ethnicity, religion and offence group. These are stock counts, not flows. Annual tables (1.A.x, with nationality by offence) come in each April release.
- `ho_arrests_summary_tables_ye_mar2026.ods`: Home Office "Police powers and procedures", year ending March 2026. Arrests for notifiable offences by **sex, age group, self-defined and officer-observed ethnicity**, by police force (Met included), from 2006/07, with Table A.04 giving rates per 1,000 by ethnicity. There is no nationality. The Met's self-defined ethnicity is unknown for 34% of its arrests. Source page: https://www.gov.uk/government/statistics/stop-and-search-arrests-and-mental-health-detentions-march-2026 . The record-level open data file (37 MB ODS) on that page is not stored.
- `ho_arrests_ethnic_disparity_time_series.ods`: arrest rates per 1,000 by ethnic group over time, from the same release.
- `met_mq1263_custody_arrests_by_nationality_2008_2024.xlsx`: the Met's answer to Mayor's Question 1263/2025, "Arrests By Nationality", https://www.london.gov.uk/who-we-are/what-london-assembly-does/questions-mayor/find-an-answer/arrests-nationality . It gives custody records per year (Apr 2008 to Dec 2024) by self-declared nationality, London-wide only. Country names changed spelling when the Met moved custody systems in November 2022 (for example "Albania" became "Albanian"), and nationality is NULL for 11% of records in 2024. The unit is custody records, not people.
- `ons_csew_annual_supplementary_tables_ye_mar2026.xlsx`: ONS Crime Survey annual supplementary tables, year ending March 2026, from https://www.ons.gov.uk/peoplepopulationandcommunity/crimeandjustice/datasets/crimeinenglandandwalesannualsupplementarytables . Table A1 gives **victimisation** by personal characteristics, including country of birth (born in the UK or not), ethnicity, age and sex. It covers England and Wales and is a survey.

Population denominators for these, in `population/`. All are Census 2021 (21 March 2021) counts of usual residents, all ages, from Nomis, by country, region and 2022 local authority:
- `census2021_ts004_country_of_birth_12_ew_regions_las.csv` (TS004, 12 groups)
- `census2021_ts012_country_of_birth_detailed_ew_regions_las.csv` (TS012, about 60 countries)
- `census2021_ts005_passports_held_ew_regions_las.csv` (TS005, the best census proxy for **nationality**; each person is counted once, with a UK passport taking priority, then Irish, then other)
- `census2021_ts013_passports_held_detailed_ew_london.csv` (TS013, about 50 countries; England and Wales plus London only)
- `census2021_ts021_ethnic_group_20_ew_regions_las.csv` (TS021, 19 ethnic groups plus total)
- The ONS Annual Population Survey series by country of birth and nationality stopped being updated in 2021-2022, so there is no official post-2021 local population by nationality on Nomis.

## data-police-uk/

- `police-uk-category-mappings.csv`: maps Home Office offence codes to the 14 police.uk categories, from https://data.police.uk/static/files/police-uk-category-mappings.csv .
- The street-level records themselves are not stored, because each monthly archive is about 1.7 GB. Download them from https://data.police.uk/data/archive/YYYY-MM.zip (each covers the last 36 months for England, Wales and Northern Ireland) or query the API at https://data.police.uk/docs/ .

## scotland/: Police Scotland recorded crimes and offences (Scottish Government)

Fetched 2026-11-23. OGL v3.
- `sg_recorded_crimes_offences_council_area_1996-97_to_2025-26.csv`: "Recorded Crimes and Offences" from https://data.gov.scot/dataset/recorded_crimes_and_offences . Long format with columns GeographyCode, GeographyName, GeographyType, DateCode, Measurement (Count or Ratio per 10,000 population), Units, Value and "Crime Or Offence" (crime groups and individual crimes). Covers Scotland and its 32 council areas by financial year, 1996/97 to 2025/26. Updated annually; the next update is June 2027.
- `sg_recorded_crime_in_scotland_2025-26_tables.xlsx`: the "Recorded Crime in Scotland, 2025-26" bulletin tables, from https://www.gov.scot/publications/recorded-crime-scotland-2025-26/ . They give crimes and offences by detailed type (2016-17 to 2025-26), clear-up rates, rates per 10,000 by council area, a long series from 1971, cyber-crime, hate aggravations, a few victim-gender splits (domestic abuse, rape and sexual assault), and NRS mid-year population by council area.
- Scotland's legal classification differs from England and Wales. "Crimes" are the more serious group and "offences" the less serious; England and Wales "notifiable offences" roughly match Scottish crimes plus some offences. In 2025/26 Scotland recorded 315,357 crimes and 192,276 offences. These tables give no offender nationality, ethnicity or age.

## northern-ireland/: PSNI police recorded crime

Fetched 2026-11-23. Published by PSNI Statistics Branch (NISRA statisticians), under OGL v3. Source page: https://www.psni.police.uk/about-us/our-publications-and-reports/official-statistics/police-recorded-crime-statistics . PSNI follows the Home Office Counting Rules, so offence types are broadly comparable with England and Wales.
- `psni_recorded_crime_tables_period_ending_2026-09-30.xlsx`: the latest monthly update, covering the last 24 months. It has crime by type and by the 11 policing districts (which equal the council areas; Belfast is also split into four sub-areas), monthly pivot tables by district and crime type, outcomes, and **crime and population rates by victim age and gender**. Updated monthly.
- `psni_recorded_crime_tables_period_ending_2026-03-31.xlsx`: the 2025/26 financial-year update, with fuller tables.
- `psni_recorded_crime_trends_1998-99_to_2024-25.xlsx`: annual trends from 1998/99 to 2024/25.
- These tables give no offender nationality or ethnicity.

Population denominators for Scottish council areas and Northern Ireland districts are in `population/ons_mye_local_authorities_2011_latest.csv`, which covers the whole UK.
