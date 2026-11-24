"""Write the US data files under src/data/ (every file named us-*) from data/usa/ and pipeline/us/.

- New York City and its five boroughs: NYPD complaints by report date (family us-nypd), from
  pipeline/us/nyc_nypd_complaints_by_report_year_boro_offense.csv (see fetch_nypd.py).
- Philadelphia, Phoenix and San Antonio: Real-Time Crime Index monthly counts (family us-rtci),
  from data/usa/rtci_big_cities_monthly.csv.
- Populations: Census Vintage 2025 (July 1). Denominators for the Who pages: ACS 2025 1-year.
- One factors entry per twin saying that US police record no nationality, with the Texas exception.

Run from the repository root: python3 -I pipeline/us/build.py
"""

import csv
import json
import pathlib
from collections import defaultdict

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW = ROOT / "data" / "usa"
OUT = ROOT / "src" / "data"
YEARS = range(2020, 2026)
LATEST = max(YEARS)
FETCHED = "2026-11-24"
TEXAS_DPS = "https://www.dps.texas.gov/section/crime-records/texas-criminal-illegal-noncitizen-data"


def loc(ca, es, en):
    return {"ca": ca, "es": es, "en": en}


# id: tier, role, parent, names, slugs, Census name, NYPD borough (None = whole city), RTCI agency, ACS geo id.
REGIONS = {
    "us-new-york-city": dict(
        tier="L", role="twin", parent=None,
        name=loc("Nova York", "Nueva York", "New York City"),
        slug=loc("nova-york", "nueva-york", "new-york-city"),
        census="New York city, New York", nypd="*", acs="1600000US3651000", arrests="us-nypd-arrests",
    ),
    "us-manhattan": dict(
        tier="S", role="twin", parent="us-new-york-city",
        name=loc("Manhattan", "Manhattan", "Manhattan"), slug=loc("manhattan", "manhattan", "manhattan"),
        census="Manhattan (New York)", nypd="MANHATTAN", acs="0500000US36061", arrests="us-nypd-arrests",
    ),
    "us-bronx": dict(
        tier="S", role="twin", parent="us-new-york-city",
        name=loc("el Bronx", "el Bronx", "the Bronx"), slug=loc("bronx", "bronx", "bronx"),
        census="Bronx", nypd="BRONX", acs="0500000US36005", arrests="us-nypd-arrests",
    ),
    "us-brooklyn": dict(
        tier="none", role="part", parent="us-new-york-city",
        name=loc("Brooklyn", "Brooklyn", "Brooklyn"), slug=loc("brooklyn", "brooklyn", "brooklyn"),
        census="Brooklyn (Kings)", nypd="BROOKLYN",
    ),
    "us-queens": dict(
        tier="none", role="part", parent="us-new-york-city",
        name=loc("Queens", "Queens", "Queens"), slug=loc("queens", "queens", "queens"),
        census="Queens", nypd="QUEENS",
    ),
    "us-staten-island": dict(
        tier="none", role="part", parent="us-new-york-city",
        name=loc("Staten Island", "Staten Island", "Staten Island"),
        slug=loc("staten-island", "staten-island", "staten-island"),
        census="Staten Island (Richmond)", nypd="STATEN ISLAND",
    ),
    "us-philadelphia": dict(
        tier="S", role="twin", parent=None,
        name=loc("Filadèlfia", "Filadelfia", "Philadelphia"), slug=loc("filadelfia", "filadelfia", "philadelphia"),
        census="Philadelphia city, Pennsylvania", rtci="Philadelphia", acs="1600000US4260000", arrests="us-fbi-cde",
    ),
    "us-phoenix": dict(
        tier="S", role="twin", parent=None,
        name=loc("Phoenix", "Phoenix", "Phoenix"), slug=loc("phoenix", "phoenix", "phoenix"),
        census="Phoenix city, Arizona", rtci="Phoenix", acs="1600000US0455000", arrests="us-fbi-cde",
    ),
    "us-san-antonio": dict(
        tier="S", role="twin", parent=None,
        name=loc("San Antonio", "San Antonio", "San Antonio"), slug=loc("san-antonio", "san-antonio", "san-antonio"),
        census="San Antonio city, Texas", rtci="San Antonio", acs="1600000US4865000", arrests="us-fbi-cde",
    ),
}

# NYPD offence descriptions per measure. Vehicle theft and assault use the categories the NYPD reports
# to the FBI (they match the Real-Time Crime Index's New York counts); theft adds petit larceny, because
# FBI larceny-theft has no value threshold.
NYPD_MEASURES = {
    "hom": {"MURDER & NON-NEGL. MANSLAUGHTER"},
    "rob": {"ROBBERY"},
    "bur": {"BURGLARY"},
    "the": {"GRAND LARCENY", "PETIT LARCENY"},
    "veh": {"GRAND LARCENY OF MOTOR VEHICLE"},
    "asl": {"FELONY ASSAULT"},
    "tot": None,  # every complaint: felonies, misdemeanours and violations
}
RTCI_MEASURES = {
    "hom": "Murder",
    "rob": "Robbery",
    "bur": "Burglary",
    "the": "Theft",
    "veh": "Motor Vehicle Theft",
    "asl": "Aggravated Assault",
}
MEASURE_CAVEATS = {"bur": ["us-burglary-all-buildings"], "asl": ["us-assault-aggravated"]}

SOURCES = {
    "us-nypd-complaints": dict(
        publisher="New York City Police Department",
        title="NYPD Complaint Data Historic, counted by report date",
        url="https://data.cityofnewyork.us/Public-Safety/NYPD-Complaint-Data-Historic/qgea-i56i",
        licence="NYC Open Data terms of use", attribution="NYPD via NYC Open Data",
        fetched=FETCHED, family="us-nypd", stage="recorded",
    ),
    "us-rtci": dict(
        publisher="AH Datalytics",
        title="Real-Time Crime Index, monthly FBI Part I counts by city",
        url="https://github.com/AH-Datalytics/rtci",
        licence="Public data, free to use with attribution", attribution="Real-Time Crime Index (AH Datalytics)",
        fetched="2026-11-23", family="us-rtci", stage="recorded",
    ),
    "us-census-vintage-2025": dict(
        publisher="US Census Bureau", title="Population estimates, Vintage 2025",
        url="https://www.census.gov/programs-surveys/popest.html",
        licence="Public domain (US Government work)", attribution="US Census Bureau",
        fetched="2026-11-23", family="us-census", stage="population",
    ),
    "us-census-acs-2025": dict(
        publisher="US Census Bureau",
        title="American Community Survey 2025 1-year, nativity and citizenship",
        url="https://www2.census.gov/programs-surveys/acs/summary_file/2025/table-based-SF/",
        licence="Public domain (US Government work)", attribution="US Census Bureau, American Community Survey",
        fetched="2026-11-23", family="us-census", stage="population",
    ),
    "us-nypd-arrests": dict(
        publisher="New York City Police Department", title="NYPD Arrests Data Historic",
        url="https://data.cityofnewyork.us/Public-Safety/NYPD-Arrests-Data-Historic-/8h9b-rp9u",
        licence="NYC Open Data terms of use", attribution="NYPD via NYC Open Data",
        fetched="2026-11-23", family="us-nypd", stage="arrests",
    ),
    "us-fbi-cde": dict(
        publisher="Federal Bureau of Investigation", title="Crime Data Explorer, arrests by age, sex and race",
        url="https://cde.ucr.cjis.gov/",
        licence="Public domain (US Government work)", attribution="FBI Uniform Crime Reporting Program",
        fetched=FETCHED, family="us-fbi", stage="arrests",
    ),
}

CAVEATS = {
    "us-nypd-report-date": dict(
        severity="info",
        short=loc(
            "Nova York compta les denúncies per data de denúncia; Espanya, per data de registre.",
            "Nueva York cuenta las denuncias por fecha de denuncia; España, por fecha de registro.",
            "New York counts complaints by report date; Spain counts by date recorded.",
        ),
        long=loc(
            "Les dades de l'NYPD inclouen totes les denúncies rebudes durant l'any, també les de fets d'anys anteriors.",
            "Los datos de la NYPD incluyen todas las denuncias recibidas durante el año, también las de hechos de años anteriores.",
            "The NYPD data include every complaint received during the year, including those about earlier events.",
        ),
        link=None,
    ),
    "us-burglary-all-buildings": dict(
        severity="warn",
        short=loc(
            "Als EUA el robatori amb força compta entrades a qualsevol edifici, no només a habitatges.",
            "En EE. UU. el robo con fuerza cuenta entradas en cualquier edificio, no solo en viviendas.",
            "US burglary counts break-ins to any building, not only homes.",
        ),
        long=loc(
            "La definició de l'FBI inclou habitatges, botigues, oficines i altres edificis. La xifra espanyola només inclou domicilis, de manera que la taxa dels EUA surt més alta només per això.",
            "La definición del FBI incluye viviendas, tiendas, oficinas y otros edificios. La cifra española solo incluye domicilios, así que la tasa de EE. UU. sale más alta solo por eso.",
            "The FBI definition covers homes, shops, offices and other structures. The Spanish figure covers homes only, so US rates come out higher for that reason alone.",
        ),
        link=None,
    ),
    "us-assault-aggravated": dict(
        severity="warn",
        short=loc(
            "Als EUA les lesions només compten l'agressió greu (amb arma o ferides greus); les lleus en queden fora.",
            "En EE. UU. las lesiones solo cuentan la agresión grave (con arma o heridas graves); las leves quedan fuera.",
            "US assault counts aggravated assault only (a weapon or serious injury); minor assaults are left out.",
        ),
        long=loc(
            "La policia dels EUA informa l'FBI de l'agressió greu com a categoria pròpia; a Nova York correspon a felony assault. Les agressions simples es compten a part i no s'hi inclouen.",
            "La policía de EE. UU. informa al FBI de la agresión grave como categoría propia; en Nueva York corresponde a felony assault. Las agresiones simples se cuentan aparte y no se incluyen.",
            "US police report aggravated assault to the FBI as its own category; New York's equivalent is felony assault. Simple assaults are counted separately and are not included.",
        ),
        link=None,
    ),
    "us-rtci-provisional": dict(
        severity="info",
        short=loc(
            "Les xifres del Real-Time Crime Index són provisionals i poden canviar quan l'FBI publiqui les definitives.",
            "Las cifras del Real-Time Crime Index son provisionales y pueden cambiar cuando el FBI publique las definitivas.",
            "Real-Time Crime Index counts are preliminary and may change when the FBI publishes final figures.",
        ),
        long=loc(
            "L'índex recull cada mes les dades de cada policia o del programa estatal d'estadística. Les xifres anuals de l'FBI arriben més tard i de vegades difereixen una mica.",
            "El índice recoge cada mes los datos de cada policía o del programa estatal de estadística. Las cifras anuales del FBI llegan más tarde y a veces difieren un poco.",
            "The Index collects each police department's or state programme's figures every month. The FBI's annual figures come later and sometimes differ slightly.",
        ),
        link="https://github.com/AH-Datalytics/rtci",
    ),
    "us-nypd-larceny": dict(
        severity="info",
        short=loc(
            "Els furts de Nova York sumen denúncies de furt major i menor; les altres ciutats dels EUA usen el recompte de l'FBI.",
            "Los hurtos de Nueva York suman denuncias de hurto mayor y menor; las demás ciudades de EE. UU. usan el recuento del FBI.",
            "New York theft adds grand and petit larceny complaints; the other US cities use FBI larceny-theft counts.",
        ),
        long=loc(
            "Les dues xifres inclouen furts de qualsevol import, però l'NYPD compta denúncies amb les seves pròpies categories i l'FBI aplica les seves regles de recompte. El Real-Time Crime Index només publica el furt major per a Nova York, per això aquí es fan servir les dades de l'NYPD.",
            "Las dos cifras incluyen hurtos de cualquier importe, pero la NYPD cuenta denuncias con sus propias categorías y el FBI aplica sus reglas de recuento. El Real-Time Crime Index solo publica el hurto mayor para Nueva York, por eso aquí se usan los datos de la NYPD.",
            "Both figures include thefts of any value, but the NYPD counts complaints in its own categories and the FBI applies its own counting rules. The Real-Time Crime Index only publishes grand larceny for New York, so the site uses NYPD data instead.",
        ),
        link=None,
    ),
    "us-no-nationality": dict(
        severity="strong",
        short=loc(
            "La policia dels EUA no registra la nacionalitat ni la situació migratòria. Texas és l'única excepció, per a tot l'estat.",
            "La policía de EE. UU. no registra la nacionalidad ni la situación migratoria. Texas es la única excepción, para todo el estado.",
            "US police do not record nationality or immigration status. Texas is the only exception, statewide.",
        ),
        long=loc(
            "Les detencions de Nova York, Filadèlfia, Phoenix i San Antonio, i les dades nacionals de l'FBI, registren edat, sexe i raça, però no la ciutadania; la raça no la substitueix. El Departament de Seguretat Pública de Texas publica per a tot l'estat els càrrecs i condemnes de persones que els controls federals d'immigració van identificar com a en situació irregular, sense desglossament per ciutats ni dades de residents legals.",
            "Las detenciones de Nueva York, Filadelfia, Phoenix y San Antonio, y los datos nacionales del FBI, registran edad, sexo y raza, pero no la ciudadanía; la raza no la sustituye. El Departamento de Seguridad Pública de Texas publica para todo el estado los cargos y condenas de personas que los controles federales de inmigración identificaron como en situación irregular, sin desglose por ciudades ni datos de residentes legales.",
            "Arrest records in New York, Philadelphia, Phoenix and San Antonio, and the FBI's national data, record age, sex and race but not citizenship; race is no substitute. The Texas Department of Public Safety publishes statewide charges and convictions of people federal immigration checks identified as illegally present, with no city breakdown and nothing on legal residents.",
        ),
        link=TEXAS_DPS,
    ),
}


def read_csv(path):
    with open(path, newline="") as f:
        return list(csv.DictReader(f))


def write(sub, name, data):
    path = OUT / sub / f"{name}.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")


def observation(measure, year, count, population, source, family, provisional, caveats):
    per = 1000 if measure == "tot" else 100000
    return {
        "measure": measure,
        "period": {"year": year, "kind": "calendar", "end": f"{year}-12-31"},
        "count": count,
        "population": population,
        "rate": round(count / population * per, 1),
        "sourceId": source,
        "family": family,
        "provisional": provisional,
        "flags": [],
        "caveats": caveats,
    }


census = {r["name"]: r for r in read_csv(RAW / "census_population_2020_2025.csv")}
population = {rid: {y: int(census[r["census"]][f"pop_{y}"]) for y in YEARS} for rid, r in REGIONS.items()}

# NYPD: complaints by report year, borough and offence. The whole city also counts complaints with no borough.
nypd = defaultdict(int)
for row in read_csv(pathlib.Path(__file__).with_name("nyc_nypd_complaints_by_report_year_boro_offense.csv")):
    year, n = int(row["year"]), int(row["complaints"])
    for boro in ("*", row["boro"]):
        for measure, offences in NYPD_MEASURES.items():
            if offences is None or row["offense"] in offences:
                nypd[boro, year, measure] += n

# RTCI: sum the 12 months of each complete year.
rtci = defaultdict(int)
months = defaultdict(int)
for row in read_csv(RAW / "rtci_big_cities_monthly.csv"):
    year = int(row["Year"])
    months[row["Agency"], year] += 1
    for measure, column in RTCI_MEASURES.items():
        rtci[row["Agency"], year, measure] += int(row[column])

acs = defaultdict(dict)
for row in read_csv(RAW / "acs2025_1yr_nativity_race_agesex.csv"):
    if row["table"] == "B05001":
        acs[row["geo_id"]][row["variable"]] = int(row["estimate"])

for rid, r in REGIONS.items():
    write("regions", rid, {
        "id": rid,
        "tier": r["tier"],
        "role": r["role"],
        "parent": r["parent"],
        "country": "US",
        "name": r["name"],
        "slug": r["slug"],
        "population": [{"year": y, "value": population[rid][y], "sourceId": "us-census-vintage-2025"} for y in YEARS],
        # Every twin has a map (New York City's draws the boroughs; the others are one-feature outlines).
        "map": rid if r["role"] == "twin" else None,
        "featureId": rid,
    })

    obs = []
    if "nypd" in r:
        for measure in NYPD_MEASURES:
            for y in YEARS:
                caveats = ["us-nypd-report-date", *MEASURE_CAVEATS.get(measure, [])]
                obs.append(observation(measure, y, nypd[r["nypd"], y, measure], population[rid][y],
                                       "us-nypd-complaints", "us-nypd", False, caveats))
    else:
        for measure in RTCI_MEASURES:
            for y in YEARS:
                assert months[r["rtci"], y] == 12, (rid, y)
                caveats = [*MEASURE_CAVEATS.get(measure, []), *(["us-rtci-provisional"] if y == LATEST else [])]
                obs.append(observation(measure, y, rtci[r["rtci"], y, measure], population[rid][y],
                                       "us-rtci", "us-rtci", y == LATEST, caveats))
    write("observations", rid, obs)

    # Who pages: US police record no nationality. Residents' shares are kept so the page can show them.
    if r["role"] == "twin":
        b = acs[r["acs"]]
        total = b["B05001_001"]
        non_citizen = b["B05001_006"]
        foreign_born = b["B05001_005"] + b["B05001_006"]
        write("factors", rid, [{
            "stage": "arrests",
            "year": LATEST,
            "basis": "nationality",
            "group": "non-citizen",
            "numerator": None,
            "denominators": [
                {"basis": "nationality", "share": round(non_citizen / total, 4), "count": non_citizen,
                 "total": total, "year": 2025, "sourceId": "us-census-acs-2025"},
                {"basis": "birth", "share": round(foreign_born / total, 4), "count": foreign_born,
                 "total": total, "year": 2025, "sourceId": "us-census-acs-2025"},
            ],
            "sourceId": r["arrests"],
            "caveats": ["us-no-nationality"],
        }])

for sid, s in SOURCES.items():
    write("sources", sid, s)
for cid, c in CAVEATS.items():
    write("caveats", cid, c)

# The design's 2025 New York figures (NYPD API, report date) must reproduce.
assert nypd["*", 2025, "hom"] == 309 and nypd["*", 2025, "rob"] == 15092 and nypd["*", 2025, "tot"] == 579561
assert [nypd[b, 2025, "hom"] for b in ("BRONX", "BROOKLYN", "MANHATTAN", "QUEENS", "STATEN ISLAND")] == [101, 92, 53, 60, 3]
print(f"wrote {len(REGIONS)} regions, {len(SOURCES)} sources, {len(CAVEATS)} caveats")
