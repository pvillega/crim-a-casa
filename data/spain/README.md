# Spain, Catalonia and Barcelona: crime and population data

All files were fetched on 2026-11-23. Files are stored as downloaded. Large CSVs are gzipped (`.csv.gz`), and a few large INE population tables are filtered to Spain and Catalonia, as noted below.

## raw/mir_balance/: Ministerio del Interior, Balance de Criminalidad

- Source: Portal Estadístico de Criminalidad, Ministerio del Interior (https://estadisticasdecriminalidad.ses.mir.es/publico/portalestadistico/balances). Download pattern: `https://estadisticasdecriminalidad.ses.mir.es/sec/jaxiPx/files/_px/es/csv_bdsc/DatosBalanceAnt/l0/<table>.csv_bdsc?nocab=1`.
- What: police-recorded criminal offences ("infracciones penales") from Policía Nacional, Guardia Civil, Mossos d'Esquadra, Ertzaintza, Policía Foral and the local police forces that report. Catalonia and Barcelona city are included in every file.
- Files: `balance_<year>q4_{ccaa,provincias,municipios}.csv`, years 2016 to 2025. Each Q4 file holds January to December for that year and the year before, plus the % change, so together they cover 2015 to 2025.
- Format: `;`-separated, UTF-8 with BOM, CRLF line ends, Spanish number format (`1.234` means 1234, `-2,7` means -2.7). Columns: geography, offence type ("Tipología penal"), period, value.
- Municipal coverage threshold: 2016 has provincial capitals and municipalities over 50,000 people; 2017 to 2020 over 30,000; 2021 onward over 20,000. Municipality rows start with the INE code, such as `08019 Barcelona`. Before 2023 the city row reads `- Municipio de Barcelona`.
- Offence typology changes: 2016 uses the old "Delitos y faltas" list; 2017 to 2021 use the EU-indicator list of 1 to 10 categories; the 2022 file onward (which also restates 2019 and 2021) adds the split between I. conventional crime and II. cybercrime, with III. total. Do not join totals across those breaks without checking the labels.
- The figures for the latest year in each file are provisional, so prefer the next year's file for consolidated figures.
- License: public sector information, reusable with attribution under Ley 37/2007 on the reuse of public sector information (Ministerio del Interior legal notice).

## raw/mossos/: Mossos d'Esquadra, known criminal offences

- Source: Generalitat de Catalunya open data portal, dataset `qnyt-emjc` "Fets penals coneguts, fets coneguts resolts i detencions" (https://analisi.transparenciacatalunya.cat/d/qnyt-emjc). Full export: `https://analisi.transparenciacatalunya.cat/api/views/qnyt-emjc/rows.csv?accessType=DOWNLOAD`. Socrata SODA API: `https://analisi.transparenciacatalunya.cat/resource/qnyt-emjc.json`.
- File: `fets_penals_coneguts_qnyt-emjc.csv.gz` (340,144 rows, January 2011 to October 2026).
- Columns: month, month name, year, police region (RP), basic police area (ABP), Penal Code title, offence type, known offences, solved offences, arrests.
- Geography: 9 territorial police regions plus a "Regió Virtual" for offences reported online, and about 60 ABPs. "RP Metropolitana Barcelona" is exactly Barcelona city, with one ABP per district (10) plus a catch-all "ABP Barcelona". There are no municipality codes here.
- The dataset description says it covers offences recorded by the "Policia de Catalunya". Totals do not match the Ministry Balance exactly. For 2025, Catalonia has 582,297 known offences here (559,463 excluding road-safety offences) against 495,742 in the Balance. For Barcelona city the figures are 169,082 here against 169,678 in the Balance. Use one source consistently and do not mix them.
- License: Generalitat de Catalunya open data terms (open-use licence; attribution "Departament d'Interior i Seguretat Pública").

## raw/population/: INE Padrón municipal (official population on 1 January)

- Source: INE, "Cifras oficiales de población de los municipios españoles: Revisión del Padrón Municipal", tables 2861 (Barcelona province), 2870 (Girona), 2878 (Lleida), 2900 (Tarragona). Download pattern: `https://www.ine.es/jaxiT3/files/t/es/csv_bdsc/<table>.csv`.
- Files: `ine_padron_municipios_<province>_t<table>.csv`, one row per municipality, sex and year, 1996 to 2025, `;`-separated, Spanish number format. Province total rows look like `08 Barcelona;Total;2025;5.983.325`.
- Catalonia = sum of the four provinces (8,146,265 on 1 January 2025). Barcelona city (`08019 Barcelona`) = 1,731,649 on 1 January 2025.
- License: INE data are free to reuse with attribution (INE legal notice).

## raw/mir_series/: Ministerio del Interior, annual series on arrests and victims (with nationality, sex, age)

- Source: Portal Estadístico de Criminalidad, "Series anuales" (https://estadisticasdecriminalidad.ses.mir.es/publico/portalestadistico/). Download pattern: `https://estadisticasdecriminalidad.ses.mir.es/sec/jaxiPx/files/_px/es/csv_bdsc/Datos<N>/l0/<table>.csv_bdsc?nocab=1`. Same CSV format as the Balance; gzipped here.
- Years 2010 to 2025. Odd table numbers are by autonomous community; even numbers are by province.
  - `03001`/`03002`: arrests and people investigated ("detenciones e investigados"), by offence type (about 50 categories).
  - `03003`/`03004`: the same for minors, by offence type, sex and nationality (Spanish/foreign).
  - `03005`/`03006`: foreign nationals arrested or investigated, by offence type and sex. Spanish = `03001` total minus this.
  - `03007`/`03008`: foreign nationals arrested or investigated, by nationality (continent and about 45 countries) and sex. No offence-type breakdown.
  - `03009`/`03010`: arrests and people investigated by offence type, age group and sex.
  - `04001`/`04002`: victimizations by offence type, age group and sex. No victim nationality.
- **Catalonia break:** Mossos d'Esquadra records only enter these series from 2020. Before that, Catalonia rows cover only Policía Nacional and Guardia Civil: total arrests jump from 38,424 in 2019 to 77,636 in 2020, and foreign arrests from 2,850 to 37,171. Use 2020 onward for Catalonia, Barcelona province and any Spain total that includes them.
- Counts are arrest or investigation events, not unique people; one person can appear several times in a year.
- License: as for `mir_balance`.

## raw/mir_hate_crimes/: Ministerio del Interior, hate crimes by nationality

- Source: Portal Estadístico de Criminalidad, "Delitos de odio" (`Datos6`, https://estadisticasdecriminalidad.ses.mir.es/publico/delitosOdio). Tables 06013/06014 (victimizations) and 06019/06020 (arrests and people investigated), by community and by province.
- The official CSV exports of these tables are truncated (they stop at about 20 MB, partway through the data), so the complete PC-Axis files (`https://estadisticasdecriminalidad.ses.mir.es/sec/jaxiPx/files/_px/es/px/Datos6/l0/<table>.px?nocab=1`) were downloaded and converted to long CSV with `scripts/px2csv.py` (`python3 -I scripts/px2csv.py in.px out.csv`). The converter checks that the number of cells equals the product of the dimension sizes, and every complete row of the truncated official CSV appears unchanged in the converted file. Values are plain integers (no thousands separator); empty means not available.
- Files (gzipped, `;`-separated, UTF-8):
  - `hate_victims_by_nationality_ccaa_06013.csv.gz`: community × nationality (about 125 countries plus `ESPAÑA` and `TOTAL nacionalidad`) × year × motive ("Ámbito": racism/xenophobia, LGTBI, ideology, aporophobia and others, plus `TOTAL ámbito`) × sex (including legal persons and unknown).
  - `hate_victims_by_nationality_provincias_06014.csv.gz`: the same by province.
  - `hate_arrested_investigated_by_nationality_ccaa_06019.csv.gz` and `..._provincias_06020.csv.gz`: arrests and people investigated, by nationality (about 85 countries), year, motive and sex.
- Years 2021 to 2024 only.
- **Catalonia looks incomplete here:** for 2024 the Ministry has 299 victims and 53 people arrested or investigated in Catalonia, while the Mossos hate-crime dataset (`y48r-ae59`) records 687 criminal offences in Catalonia that year (813 including administrative offences). Spain as a whole has only 1,973 victims in 2024. Use the Mossos dataset for hate-crime counts in Catalonia; these tables are useful mainly for the nationality split.
- License: as for `mir_balance`.

## raw/ine_condenados/: INE, adults and minors convicted (with nationality)

- Source: INE "Estadística de la Población Condenada Adulta" (CONA) and "... Menor de Edad" (CONM), from the Registro Central de Penados. Download pattern: `https://www.ine.es/jaxiT3/files/t/es/csv_bdsc/<table>.csv`. Years 2013 to 2025. Geography is the place of conviction (court), not where the offender lives.
  - `t25704`: adults convicted, by autonomous community, sex and nationality (Spanish/foreign). Catalonia 2025: 49,505, of which 21,085 foreign.
  - `t25708`: the same by province ("lugar de condena").
  - `t76641`: offences ("delitos") by nationality group (Spanish, EU, rest of Europe, Africa, America, Asia, Oceania) and province.
  - `t49050`: offences by detailed offence type and nationality group, Spain only.
  - `t25645`: adults convicted, by sex, nationality and age, Spain only.
  - `t25743`/`t25750`: minors convicted, by autonomous community or province, sex and nationality.
- License: INE, free reuse with attribution.

## raw/population_nationality/: population by nationality and country of birth (denominators)

- `ine_ecp_t77019_ccaa_nacionalidad_edad_sexo.csv.gz`: INE Estadística Continua de Población, table 77019, filtered to Spain (Total Nacional) and Catalonia, 1 January 2002 to 2025, by five-year age group, sex and nationality group (Spanish, foreign, EU27, rest of Europe, Africa, North America, Central America and Caribbean, South America, Asia, Oceania). These groups match the INE conviction tables.
- `ine_ecp_t77023_provincias_nacionalidad_edad_sexo.csv.gz`: the same from table 77023, filtered to Spain and the four Catalan provinces. Tarragona was missing from the first download and was added on 2026-11-24 from a fresh download of the full table; the rows for the other provinces were byte-identical.
- `ine_ecp_t79544_municipios_nacionalidad.csv` and `ine_ecp_t79545_municipios_pais_nacimiento.csv`: INE ECP, 84 large municipalities in Spain (11 in Catalonia, including Barcelona), by sex and nationality (Spanish/foreign) or country of birth (Spain/abroad), 1 January 2021 to 2026. Barcelona on 1 January 2025: 437,663 foreign nationals and 593,108 people born abroad, out of 1,713,247.
- `ine_padron_02005_extranjeros_por_pais_catalunya.csv.gz`: INE Padrón, "Población extranjera por nacionalidad, comunidades, sexo y año" (`t20/e245/p08` table 02005), filtered to Spain and Catalonia, 1998 to 2022, 137 nationalities by country. This series stops in 2022.
- `idescat_poblacio_estrangera_per_pais_catalunya_<year>.csv`: Idescat, foreign population of Catalonia by country of nationality and sex, 1 January 2021 to 2025 (from the INE annual census). Source: `https://www.idescat.cat/poblacioestrangera/?b=12&f=ssv&t=<year>`. Use these for country-level denominators matching `mir_series/03007`. `idescat_poblacio_estrangera_per_pais_<province>_<year>.csv` (barcelona, girona, lleida, tarragona; fetched 2026-11-24 with `&geo=prov:<code>`) are the same by province and match `mir_series/03008`; Idescat shows no provincial figures for 2024, so that year is absent.
- ECP and census figures are slightly lower than the official Padrón figures in `population/` (for example, Barcelona on 1 January 2025: 1,713,247 against 1,731,649). Take the numerator and the denominator from the same population source.
- License: INE and Idescat, free reuse with attribution.

## raw/prisons/: prison population of Catalonia by nationality

- `idescat_poblacio_penitenciaria_nacionalitat_aec15859.csv`: Idescat Statistical Yearbook table 15859, prison population on 31 December by nationality (Spanish/foreign) and region of origin, 2002 to 2024. Source: https://www.idescat.cat/indicadors/?id=aec&n=15859&col=1 (Departament de Justícia). Catalonia runs its own prisons, so these figures are separate from the Spanish central prison statistics.
- License: Idescat, free reuse with attribution.

## raw/eurostat/: Eurostat crim_gen_reg

- Source: Eurostat, "Police-recorded offences by NUTS 3 region" (`crim_gen_reg`, https://ec.europa.eu/eurostat/databrowser/view/crim_gen_reg/default/table). Download: `https://ec.europa.eu/eurostat/api/dissemination/sdmx/2.1/data/crim_gen_reg/A.NR+P_HTHAB..ES+ES5+ES51+ES511+ES512+ES513+ES514+ES3+ES30+ES300?format=SDMX-CSV`.
- File: `crim_gen_reg_spain_catalonia.csv` for Spain (ES), East (ES5), Catalonia (ES51), its four provinces (ES511 Barcelona, ES512 Girona, ES513 Lleida, ES514 Tarragona) and Madrid (ES3/ES30/ES300) for reference. Covers 2008 to 2024; units are counts (NR) and rate per 100,000 people (P_HTHAB). ICCS categories: homicide, assault, robbery, burglary, residential burglary, theft, motor vehicle theft.
- Catalan figures for 2008 and 2009 are near zero (Mossos data not included); use 2010 onward.
- License: Eurostat, CC BY 4.0.

## raw/ajuntament_bcn/: Ajuntament de Barcelona, residents by census section

- `pad_mdbas_sexe.csv.gz`: dataset `pad_mdbas_sexe` "Població per sexe" (https://opendata-ajuntament.barcelona.cat/data/ca/dataset/pad_mdbas_sexe), residents on 1 January 2016 to 2026 by district, neighbourhood, census section and sex. Fetched on 2026-11-24 with `pipeline/es/fetch-ajuntament.ts` through the CKAN datastore API, because the portal's file downloads answer 403 to scripts. Barcelona on 1 January 2025: 1,732,066 (INE Padrón: 1,731,649).
- License: CC BY 4.0, attribution "Ajuntament de Barcelona".

## raw/population_nationality/: additions on 2026-11-24

- `ine_ecp_t79277_ccaa_nacionalidad_pais_nacimiento.csv.gz` and `ine_ecp_t79278_provincias_nacionalidad_pais_nacimiento.csv.gz`: INE Estadística Continua de Población, tables 79277 and 79278, residents by sex, nationality (Spanish/foreign) and country of birth (Spain/abroad), filtered to Spain and Catalonia or its four provinces. Catalonia on 1 January 2025: 2,038,870 born abroad out of 8,124,126.
