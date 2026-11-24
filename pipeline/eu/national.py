"""WP4: national sources beside Eurostat. Germany (BKA PKS), France (SSMSI) and the Netherlands (CBS).

Called from pipeline/eu/build.py. Writes:
- de-munich: BKA city table rows for 2025 (family de-pks) and nationals/foreign splits for all offences and each core measure.
- de-bavaria (context): Eurostat rows for DE2 and the nationals/foreign split with the reason for stay.
- fr-auvergne-rhone-alpes: SSMSI rows for 2016 to 2025 (family fr-ssmsi), appended to its Eurostat rows.
- nl-netherlands (context): Eurostat rows, CBS registered crime (tot), and suspects by migration background.
"""
from collections import defaultdict

from common import (
    ROOT, caveat, denominator, eurostat_observations, eurostat_populations, factor, observation, read_csv, region,
    sort_obs, source, write,
)
from xlsx import read_sheets

EU = ROOT / "data/eu"
SRC_BKA_CITY = "de-bka-pks-cities"
SRC_BKA_STATE = "de-bka-pks-states"
SRC_SSMSI = "fr-ssmsi-regions"
SRC_CBS_CRIME = "nl-cbs-registered-crime"
SRC_CBS_SUSPECTS = "nl-cbs-suspects-background"
SHARED = ["who-split-not-crimes", "who-naturalised-count-as-nationals"]

# BKA offence keys (Schlüssel) -> site measure. 890000 is all offences without those only foreigners can commit
# (residence, asylum and free-movement law, key 725000).
BKA_KEYS = {"890000": None, "892500": "hom", "210000": "rob", "435*00": "bur", "****00": "the", "***100": "veh",
            "224000": "asl"}


def munich():
    rows = read_sheets(EU / "germany_bka/ST-F-01-T01-Staedte-Faelle-HZ.xlsx")["T01_Städte"]
    city = {r[0]: r for r in rows if len(r) > 15 and r[3] == "München"}
    total = city["------"]
    population = round(int(total[4]) / float(total[5]) * 100000)  # BKA rates use Census 2022 based populations
    obs = []
    for key, measure in [("------", "tot"), ("210000", "rob"), ("435*00", "bur"), ("***100", "veh"), ("224000", "asl")]:
        count = int(city[key][4])
        obs.append(observation(measure, 2025, count, population, count / population * (1000 if measure == "tot" else 100000),
                               SRC_BKA_CITY, "de-pks", caveats=["de-bka-pks"]))
    # Homicide: completed offences only (the BKA row includes attempts).
    hom = int(city["892500"][4]) - int(city["892500"][6])
    obs.append(observation("hom", 2025, hom, population, hom / population * 100000, SRC_BKA_CITY, "de-pks", caveats=["de-bka-pks"]))

    factors = []
    for key, measure in BKA_KEYS.items():
        r = city[key]
        suspects, foreign = int(r[12]), int(r[15])
        caveats = SHARED + ["who-visitors-not-separated", "de-bka-no-resident-split"]
        for group, count in (("nationals", suspects - foreign), ("foreign", foreign)):
            factors.append(factor("arrests", 2025, "nationality", group, count, suspects, "people", SRC_BKA_CITY,
                                  caveats, measure=measure))
    assert (int(city["890000"][12]), int(city["890000"][15])) == (41191, 21525)
    return obs, factors


def bavaria():
    rows = read_sheets(EU / "germany_bka/LA-TV-07-T61-Laender-TV-nichtdeutsch-Aufenthaltsanlass.xlsx")
    r = next(r for r in next(iter(rows.values())) if len(r) > 13 and r[0] == "890000" and r[2] == "Bayern" and r[3] == "X")
    total, foreign = int(r[4]), int(r[5])  # r[6] is the non-German share in %
    no_stay, illegal, legal, asylum, protected, tolerated, other = (int(x) for x in r[7:14])
    assert foreign == no_stay + illegal + legal and legal == asylum + protected + tolerated + other, r
    caveats = SHARED + ["de-bka-reason-for-stay", "de-bka-no-resident-split"]
    f = lambda group, count, parent=None: factor("arrests", 2025, "nationality", group, count, total, "people",
                                                 SRC_BKA_STATE, caveats, parent=parent)
    return [
        f("nationals", total - foreign), f("foreign", foreign),
        f("non-residents", no_stay, "foreign"), f("illegal-stay", illegal, "foreign"),
        # Tolerated stay (Duldung) is mostly rejected asylum seekers whose deportation is suspended.
        f("asylum", asylum + tolerated, "foreign"), f("protected", protected, "foreign"),
        f("other-legal-stay", other, "foreign"),
    ]


# SSMSI indicators -> measure. Robbery adds armed and unarmed violent theft.
SSMSI = {"Homicides": "hom", "Vols avec armes": "rob", "Vols violents sans arme": "rob", "Cambriolages de logement": "bur",
         "Vols sans violence contre des personnes": "the", "Vols de véhicule": "veh",
         "Violences physiques hors cadre familial": "asl"}


def auvergne_rhone_alpes():
    counts, pops = defaultdict(int), {}
    for r in read_csv(EU / "france_ssmsi/ssmsi_delinquance_regions_2016-2025.csv", delimiter=";")[1:]:
        if r[0] == "84" and r[2] in SSMSI:
            year = int(r[1])
            counts[(SSMSI[r[2]], year)] += int(r[4])
            pops[year] = int(r[6])
    return [observation(m, y, c, pops[y], c / pops[y] * 100000, SRC_SSMSI, "fr-ssmsi", caveats=["fr-ssmsi-units"])
            for (m, y), c in counts.items()]


# CBS 85658NED Geboorteland codes -> background group.
BACKGROUND = {"A051760": "native-background", "A051736": "first-generation", "A051777": "second-generation",
              "A051778": "second-generation"}


def netherlands():
    obs = eurostat_observations("NL")
    for r in read_csv(EU / "netherlands_cbs/cbs_83648NED_registered_crime_NL_NH_ZH_Amsterdam_Rotterdam.csv")[1:]:
        if r[0] == "T001161" and r[1] == "NL01":
            year = int(r[2][:4])
            if year >= 2015:
                obs.append(observation("tot", year, int(r[3]), None, float(r[5]), SRC_CBS_CRIME, "nl-cbs"))

    year = 2025
    count, rate = defaultdict(int), defaultdict(float)
    for r in read_csv(EU / "netherlands_cbs/cbs_85658NED_suspects_by_sex_age_origin.csv")[1:]:
        if r[0] == "T001038" and r[1] == "10000" and r[3] == "T001040" and r[6] == f"{year}JJ00" and r[2] in BACKGROUND | {"T001638": 0}:
            g = BACKGROUND.get(r[2], "total")
            count[g] += int(r[7])
            # Residents of the group, implied by the published count and rate per 10,000 of the group.
            rate[g] += int(r[7]) / int(r[14]) * 10000
    total = count.pop("total")
    rate.pop("total")
    residents = sum(rate.values())  # the groups cover everyone; the total row's rounded rate is less precise
    assert total == sum(count.values()) == 139960
    factors = []
    for g in ("native-background", "first-generation", "second-generation"):
        rest = (total - count[g]) / (residents - rate[g]) * 10000
        factors.append(factor("arrests", year, "background", g, count[g], total, "people", SRC_CBS_SUSPECTS,
                              ["who-split-not-crimes", "nl-cbs-background"],
                              [{"basis": "background", "share": round(rate[g] / residents, 4), "count": None,
                                "total": None, "year": year, "sourceId": SRC_CBS_SUSPECTS}],
                              non_residents=False,
                              rates={"group": round(count[g] / rate[g] * 10000, 1), "rest": round(rest, 1), "per": 10000}))
    return sort_obs(obs), factors


SOURCES = {
    SRC_BKA_CITY: source("Bundeskriminalamt", "Police crime statistics (PKS) 2025: cities of 100,000 or more",
                         "https://www.bka.de/DE/AktuelleInformationen/StatistikenLagebilder/PolizeilicheKriminalstatistik/pks_node.html",
                         "Free use with source attribution", "Quelle: Bundeskriminalamt, PKS 2025", "de-pks", "recorded"),
    SRC_BKA_STATE: source("Bundeskriminalamt", "Police crime statistics (PKS) 2025: non-German suspects by reason for stay",
                          "https://www.bka.de/DE/AktuelleInformationen/StatistikenLagebilder/PolizeilicheKriminalstatistik/pks_node.html",
                          "Free use with source attribution", "Quelle: Bundeskriminalamt, PKS 2025", "de-pks-suspects", "arrests"),
    SRC_SSMSI: source("Ministère de l'Intérieur, SSMSI", "Crime recorded by the police and gendarmerie, by region",
                      "https://www.data.gouv.fr/datasets/bases-statistiques-communale-departementale-et-regionale-de-la-delinquance-enregistree-par-la-police-et-la-gendarmerie-nationales",
                      "Licence Ouverte / Open Licence 2.0", "Source: SSMSI, Ministère de l'Intérieur", "fr-ssmsi", "recorded"),
    SRC_CBS_CRIME: source("Statistics Netherlands (CBS)", "Registered crime by type of offence and region",
                          "https://opendata.cbs.nl/statline/#/CBS/nl/dataset/83648NED/table", "CC BY 4.0",
                          "Source: CBS", "nl-cbs", "recorded"),
    SRC_CBS_SUSPECTS: source("Statistics Netherlands (CBS)", "Registered suspects by migration background",
                             "https://opendata.cbs.nl/statline/#/CBS/nl/dataset/85658NED/table", "CC BY 4.0",
                             "Source: CBS", "nl-cbs-suspects", "arrests"),
}

CAVEATS = {
    "de-bka-pks": caveat(
        "info",
        {"ca": "Dades de la policia alemanya: homicidi només consumat, lesions simples, robatori en habitatges.",
         "es": "Datos de la policía alemana: homicidio solo consumado, lesiones simples, robo en viviendas.",
         "en": "German police figures: completed homicide only, simple assault, and burglary of homes."},
        {"ca": "Les taxes fan servir la població del cens del 2022 que publica la Bundeskriminalamt. El robatori de vehicles només inclou els cotxes.",
         "es": "Las tasas usan la población del censo de 2022 que publica la Bundeskriminalamt. La sustracción de vehículos solo incluye los coches.",
         "en": "Rates use the population based on the 2022 census the Bundeskriminalamt publishes. Vehicle theft means cars."},
    ),
    "de-bka-no-resident-split": caveat(
        "warn",
        {"ca": "Les dades alemanyes no inclouen els habitants per nacionalitat d'aquesta zona: no hi ha proporció d'habitants.",
         "es": "Los datos alemanes no incluyen los habitantes por nacionalidad de esta zona: no hay proporción de habitantes.",
         "en": "The German figures come without residents by nationality for this area, so there is no share of residents."},
        {"ca": "El total deixa fora els delictes que només pot cometre un estranger (lleis de residència, asil i lliure circulació).",
         "es": "El total deja fuera los delitos que solo puede cometer un extranjero (leyes de residencia, asilo y libre circulación).",
         "en": "The total leaves out offences only a foreign national can commit (residence, asylum and free-movement law)."},
    ),
    "de-bka-reason-for-stay": caveat(
        "info",
        {"ca": "La policia alemanya anota el motiu d'estada; l'estada tolerada (Duldung) es compta amb els sol·licitants d'asil.",
         "es": "La policía alemana anota el motivo de estancia; la estancia tolerada (Duldung) se cuenta con los solicitantes de asilo.",
         "en": "German police record the reason for stay; tolerated stay (Duldung) is counted with asylum seekers."},
        {"ca": "Sense estada a Alemanya: turistes, viatgers i transfronterers. Estada irregular: persones sense permís. Altres estades legals: treballadors, estudiants, familiars i ciutadans de la UE.",
         "es": "Sin estancia en Alemania: turistas, viajeros y transfronterizos. Estancia irregular: personas sin permiso. Otras estancias legales: trabajadores, estudiantes, familiares y ciudadanos de la UE.",
         "en": "No stay in Germany: tourists, travellers and cross-border commuters. Irregular stay: people without a permit. Other legal stay: workers, students, family members and EU citizens."},
    ),
    "fr-ssmsi-units": caveat(
        "warn",
        {"ca": "França compta víctimes en homicidis, lesions i furts, i vehicles en robatoris de vehicles.",
         "es": "Francia cuenta víctimas en homicidios, lesiones y hurtos, y vehículos en sustracciones de vehículos.",
         "en": "France counts victims for homicide, assault and theft, and vehicles for vehicle theft."},
        {"ca": "El robatori suma els robatoris amb arma i sense. Les lesions són les de fora de la família.",
         "es": "El robo suma los robos con arma y sin ella. Las lesiones son las de fuera de la familia.",
         "en": "Robbery adds armed and unarmed violent theft. Assault is physical violence outside the family."},
    ),
    "nl-cbs-background": caveat(
        "warn",
        {"ca": "Base: origen migratori, no nacionalitat. Només residents registrats als Països Baixos.",
         "es": "Base: origen migratorio, no nacionalidad. Solo residentes registrados en los Países Bajos.",
         "en": "Basis: migration background, not nationality. Registered residents of the Netherlands only."},
        {"ca": "Primera generació: nascuts fora. Segona generació: nascuts al país amb almenys un progenitor nascut fora. Les taxes per 10.000 habitants de cada grup les publica el CBS; la proporció d'habitants es dedueix d'aquestes taxes.",
         "es": "Primera generación: nacidos fuera. Segunda generación: nacidos en el país con al menos un progenitor nacido fuera. Las tasas por 10.000 habitantes de cada grupo las publica el CBS; la proporción de habitantes se deduce de esas tasas.",
         "en": "First generation: born abroad. Second generation: born in the Netherlands with at least one parent born abroad. CBS publishes the rates per 10,000 residents of each group; the share of residents is derived from them."},
    ),
}


def build():
    for sid, s in SOURCES.items():
        write(f"sources/{sid}.json", s)
    for cid, c in CAVEATS.items():
        write(f"caveats/{cid}.json", c)

    obs, factors = munich()
    write("observations/de-munich.json", sort_obs(eurostat_observations("DE212") + obs))
    write("factors/de-munich.json", factors)

    write("regions/de-bavaria.json", region("de-bavaria", "none", "context", None, "DE", ("Baviera", "Baviera", "Bavaria"),
                                            eurostat_populations("DE2")))
    write("observations/de-bavaria.json", eurostat_observations("DE2"))
    write("factors/de-bavaria.json", bavaria())

    write("observations/fr-auvergne-rhone-alpes.json", sort_obs(eurostat_observations("FRK") + auvergne_rhone_alpes()))

    nl_obs, nl_factors = netherlands()
    write("regions/nl-netherlands.json", region("nl-netherlands", "none", "context", None, "NL",
                                                ("Països Baixos", "Países Bajos", "Netherlands"), eurostat_populations("NL")))
    write("observations/nl-netherlands.json", nl_obs)
    write("factors/nl-netherlands.json", nl_factors)
