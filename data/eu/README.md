# EU and pan-European crime data

Fetched 2026-11-23. Each subfolder is a raw download from an official, free source; files are unmodified unless noted.

## eurostat/

Source: Eurostat dissemination API, bulk TSV (`https://ec.europa.eu/eurostat/api/dissemination/sdmx/2.1/data/<code>?format=TSV&compressed=true`).
License: free reuse with attribution (Eurostat copyright notice, equivalent to CC BY 4.0): https://ec.europa.eu/eurostat/about-us/policies/copyright

TSV format: first column is a comma-joined key (`freq,dim1,dim2,...,geo`), then one column per year; `:` means missing, letter flags (`b` break, `p` provisional, `e` estimate) follow the value.

| File | Dataset | Coverage |
| --- | --- | --- |
| `crim_gen_reg.tsv.gz` | Police-recorded offences by NUTS 3 region (7 ICCS categories: homicide, assault, robbery, burglary, residential burglary, theft, motor-vehicle theft), counts and per 100k | 2008–2024, NUTS 0–3 for EU, EFTA (incl. CH), candidates. E.g. ES51 Catalonia, ES511 Barcelona province, AT130 Vienna, DE212 Munich city, CH040 Zurich canton, ITC4C Milan, SE110 Stockholm, NL329 Greater Amsterdam, CZ010 Prague, HU110 Budapest, PT170 Lisbon metro, BE100 Brussels |
| `crim_off_cat.tsv.gz` | Police-recorded offences by offence category (25 ICCS categories), counts and per 100k | 2008–2024, countries |
| `crim_hom_ocit.tsv.gz`, `crim_hom_vcit.tsv.gz` | Intentional homicide offences / victims in largest cities (Urban Audit city codes, e.g. ES002C Barcelona) | 2008–2024 |
| `crim_just_ctz.tsv.gz` | Suspects, prosecuted and convicted persons by citizenship (national / foreign) | 2008–2024, countries. Note: `P_HTHAB` is per 100k of the *total* population, not of the national/foreign group |
| `crim_just_sex.tsv.gz`, `crim_just_age.tsv.gz` | Suspects, prosecuted, convicted by sex / adult-minor | 2008–2024, countries |
| `demo_r_pjanaggr3.tsv.gz` | Population on 1 January by broad age group and sex, NUTS 3 | 1990–2025 |
| `demo_gind.tsv.gz` | Population change, incl. average and 1 January population, countries | 1960–2025 |
| `migr_pop1ctz_totals.tsv.gz` | Population on 1 January by citizenship. Filtered from the full `migr_pop1ctz` file to all ages, both sexes and citizenship groups TOTAL, NAT, EU27_2020_FOR, NEU27_2020_FOR, STLS (foreigners = EU27_2020_FOR + NEU27_2020_FOR + STLS) | 1998–2025, countries |
| `ilc_mddw03.tsv.gz` | EU-SILC: share of people reporting crime, violence or vandalism in their area (victimisation/perception proxy) | 2003–2023 |

## unodc/

Source: UNODC Data Portal, https://data.unodc.org (files from `/sites/dataportal.unodc.org/files/2026-07/`). Data from the UN Crime Trends Survey (UN-CTS).
License: UN terms of use, free with citation "UNODC (2026), UNODC Research – Data Portal": https://www.un.org/en/about-us/terms-of-use

| File | Content |
| --- | --- |
| `data_cts_intentional_homicide.xlsx` | Homicide victims by country (counts, rates, sex, mechanism, relationship), plus city-level homicide for up to three largest cities |
| `data_cts_violent_and_sexual_crime.xlsx` | Serious assault, kidnapping, sexual violence, rape, sexual assault, sexual exploitation by country |

Not downloaded (same portal): `data_cts_corruption_and_economic_crime.xlsx` (burglary, theft, vehicle theft, fraud, cybercrime by country).

## germany_bka/

Source: Bundeskriminalamt, Polizeiliche Kriminalstatistik (PKS) 2025, tables V1.x, https://www.bka.de/DE/AktuelleInformationen/StatistikenLagebilder/PolizeilicheKriminalstatistik/PKS2025/pksTabellen_Interpretationshilfen/
License: free use with source attribution ("Quelle: Bundeskriminalamt, PKS 2025"); BKA site terms.

| File | Content |
| --- | --- |
| `LA-F-02-T01-Laender-Faelle-HZ.xlsx` | T01 cases by offence key and Land (Bayern etc.), with rate per 100k (HZ, Census 2022 base), clearance, suspects, share of non-German suspects |
| `LA-TV-07-T61-Laender-TV-nichtdeutsch-Aufenthaltsanlass.xlsx` | T61 non-German suspects by Land, sex and residence status (illegal stay, asylum seeker, protected/refugee, student, worker, tourist, etc.) |
| `ST-F-01-T01-Staedte-Faelle-HZ.xlsx` | T01 cases with HZ for cities ≥100k (e.g. München, Berlin, Hamburg, Köln), selected offences |
| `ST-TV-01-T20-Staedte-TV.xlsx` | T20 suspects by age and sex, cities ≥100k |
| `ST-TV-05-T50-Staedte-TV-nichtdeutsch.xlsx` | T50 non-German suspects by age and sex, cities ≥100k |

## netherlands_cbs/

Source: CBS StatLine OData (`https://opendata.cbs.nl/ODataFeed/odata/<table>/TypedDataSet`), fetched with `scripts/cbs_fetch.py` (`python3 -I scripts/cbs_fetch.py TABLE "FILTER" OUT.csv`). Codes are explained in `cbs_codes.csv`.
License: CC BY 4.0 (https://www.cbs.nl/en-gb/about-us/website/copyright).

| File | Content |
| --- | --- |
| `cbs_83648NED_registered_crime_NL_NH_ZH_Amsterdam_Rotterdam.csv` | 83648NED registered crimes by offence type, total and per 1,000 inhabitants, cleared, suspects; filtered to Nederland, Noord-Holland, Zuid-Holland, Amsterdam, Rotterdam; 2010–2025 |
| `cbs_85658NED_suspects_by_sex_age_origin.csv` | 85658NED registered suspects by sex, age, generation (born in NL / abroad, parents) and country of origin (herkomst), counts and per 10,000 inhabitants of the same group; filtered to all education and income levels; national; 2010–2025 |
| `cbs_codes.csv` | Code lists for the two tables |

## france_ssmsi/

Source: Ministère de l'Intérieur, SSMSI, "Bases statistiques communale, départementale et régionale de la délinquance enregistrée par la police et la gendarmerie nationales", edition July 2026, https://www.data.gouv.fr/datasets/bases-statistiques-communale-departementale-et-regionale-de-la-delinquance-enregistree-par-la-police-et-la-gendarmerie-nationales
License: Licence Ouverte / Open Licence 2.0.

| File | Content |
| --- | --- |
| `ssmsi_delinquance_regions_2016-2025.csv` | Recorded offences/victims by indicator and region (e.g. 84 Auvergne-Rhône-Alpes, 11 Île-de-France), counts, rate per 1,000, INSEE population; `;`-separated, decimal comma |
| `ssmsi_delinquance_departements_2016-2025.csv` | Same by département (e.g. 75 Paris, 69 Rhône, 13 Bouches-du-Rhône) |

The commune-level file (40 MB csv.gz) is on the same page and was not downloaded.
