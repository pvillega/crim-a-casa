"""WP4: Switzerland, its 26 cantons and the canton of Zurich, from Eurostat and the Swiss PKS.

Run after pipeline/eu/build.py (which writes the shared Eurostat sources): python3 pipeline/ch/build.py
Reads data/eu/eurostat/ and data/switzerland/bfs/; writes src/data/{regions,observations,factors,sources,caveats}/ch-*.json.

- Eurostat (family `eurostat`) is the base for every measure, so Swiss duels with Eurostat regions stay like for like.
- The PKS (family `ch-pks`) adds robbery and all StGB offences for every year up to 2025. Other PKS articles do not
  match the site's measures: Einbruchdiebstahl covers every kind of premises, Fahrzeugdiebstahl includes bicycles,
  and Tötungsdelikte include attempts.
- Eurostat's vehicle theft is Fahrzeugdiebstahl without bicycles, which still counts e-bikes and e-scooters (84% of it
  in 2024), so every Swiss vehicle theft row is flagged not-comparable (caveat ch-vehicle-theft-ebikes).
- Eurostat's Swiss home burglary appears to include sneak-in thefts, so it is flagged definition-differs (grade B at
  most, caveat ch-burglary-sneak-in) until the BFS confirms what it sends.
- Factors: accused persons by PKS residence group (arrests stage), with residents-only shares, plus Eurostat
  convictions by citizenship for Switzerland.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "eu"))
from common import (  # noqa: E402
    FIRST_YEAR, ROOT, caveat, ctz_factors, denominator, eurostat_observations, eurostat_populations, factor, observation,
    own_map, population, read_csv, region, slugify, sort_obs, source, write,
)
from xlsx import read_sheets  # noqa: E402

BFS = ROOT / "data/switzerland/bfs"
FAMILY = "ch-pks"
SRC_OFFENCES = "ch-bfs-pks-offences"
SRC_ACCUSED = "ch-bfs-pks-accused"
SRC_STATPOP = "ch-bfs-statpop"
SRC_ACCUSED_NAT = "ch-bfs-pks-accused-nationality"
SRC_STATPOP_NAT = "ch-bfs-statpop-nationality"
BFS_LICENCE = "Free use including commercial, with source attribution (FSO terms of use)"
BFS_ATTRIBUTION = "Source: FSO/BFS"

# BFS canton name (before any " / ") -> (NUTS 3 code, (ca, es, en)). Ids are ch- plus the slugified BFS name.
CANTONS = {
    "Zürich": ("CH040", ("Zuric", "Zúrich", "Zurich")),
    "Bern": ("CH021", ("Berna", "Berna", "Bern")),
    "Luzern": ("CH061", ("Lucerna", "Lucerna", "Lucerne")),
    "Uri": ("CH062", ("Uri", "Uri", "Uri")),
    "Schwyz": ("CH063", ("Schwyz", "Schwyz", "Schwyz")),
    "Obwalden": ("CH064", ("Obwalden", "Obwalden", "Obwalden")),
    "Nidwalden": ("CH065", ("Nidwalden", "Nidwalden", "Nidwalden")),
    "Glarus": ("CH051", ("Glarus", "Glaris", "Glarus")),
    "Zug": ("CH066", ("Zug", "Zug", "Zug")),
    "Fribourg": ("CH022", ("Friburg", "Friburgo", "Fribourg")),
    "Solothurn": ("CH023", ("Solothurn", "Soleura", "Solothurn")),
    "Basel-Stadt": ("CH031", ("Basilea-Ciutat", "Basilea-Ciudad", "Basel-Stadt")),
    "Basel-Landschaft": ("CH032", ("Basilea-Camp", "Basilea-Campiña", "Basel-Landschaft")),
    "Schaffhausen": ("CH052", ("Schaffhausen", "Schaffhausen", "Schaffhausen")),
    "Appenzell Ausserrhoden": ("CH053", ("Appenzell Rodes Exteriors", "Appenzell Rodas Exteriores", "Appenzell Ausserrhoden")),
    "Appenzell Innerrhoden": ("CH054", ("Appenzell Rodes Interiors", "Appenzell Rodas Interiores", "Appenzell Innerrhoden")),
    "St. Gallen": ("CH055", ("Sankt Gallen", "San Galo", "St. Gallen")),
    "Graubünden": ("CH056", ("Grisons", "Grisones", "Graubünden")),
    "Aargau": ("CH033", ("Argòvia", "Argovia", "Aargau")),
    "Thurgau": ("CH057", ("Turgòvia", "Turgovia", "Thurgau")),
    "Ticino": ("CH070", ("Ticino", "Tesino", "Ticino")),
    "Vaud": ("CH011", ("Vaud", "Vaud", "Vaud")),
    "Valais": ("CH012", ("Valais", "Valais", "Valais")),
    "Neuchâtel": ("CH024", ("Neuchâtel", "Neuchâtel", "Neuchâtel")),
    "Genève": ("CH013", ("Ginebra", "Ginebra", "Geneva")),
    "Jura": ("CH025", ("Jura", "Jura", "Jura")),
}
PKS_MEASURES = {"Raub (Art. 140)": "rob", "Straftat - Total": "tot"}
PER = {"rob": 100000, "tot": 1000}
# PKS residence groups -> group key. "other" are cross-border commuters, tourists and people without legal residence.
GROUPS = {
    "Total alle Beschuldigte": "all",
    "Total Schweizer Beschuldigte": "swiss",
    "Total Beschuldigte aus der ständigen ausländischen Wohnbevölkerung": "resident",
    "Total Beschuldigte aus der Asylbevölkerung": "asylum",
    "Total übrige ausländische Beschuldigte": "other",
}
def canton_key(name):
    return name.split(" / ")[0]


def canton_id(name):
    return "ch-" + slugify(canton_key(name))


def years_table(path, keys):
    """PKS STAT-TAB CSV -> {(key columns...): {year: int}}."""
    rows = read_csv(path)
    header = rows[0]
    years = [int(h) for h in header[keys:]]
    out = {}
    for r in rows[1:]:
        # "X" marks a count the BFS suppresses for confidentiality; it is kept as None, never read as zero.
        out[tuple(r[:keys])] = {y: int(v) if v.strip().isdigit() else None for y, v in zip(years, r[keys:])
                                if v.strip().isdigit() or v.strip() == "X"}
    return out


def statpop():
    """Population on 31 December: {(canton, permit, permanent or not): {year: int}}."""
    out = {}
    for r in read_csv(BFS / "statpop_population_by_canton_permit_type_2010-2025.csv")[1:]:
        if r[4] != "Geschlecht - Total" or r[5] != "Altersklasse - Total":
            continue
        out.setdefault((r[1], r[3], r[2]), {})[int(r[0])] = int(r[6])
    return out


def pks_observations(offences, pop, canton):
    """ch-pks rows for one canton (or "Schweiz"). Rates use residents on 31 December of the previous year, as BFS does."""
    obs = []
    for label, measure in PKS_MEASURES.items():
        counts = offences[(label, canton, "Ausführungsgrad - Total", "Aufklärungsgrad - Total")]
        for year, count in counts.items():
            residents = pop[(canton, "Anwesenheitsbewilligung - Total", "Ständige Wohnbevölkerung")].get(year - 1)
            if year < FIRST_YEAR or not residents or count is None:
                continue
            obs.append(observation(measure, year, count, residents, count / residents * PER[measure], SRC_OFFENCES, FAMILY))
    return obs


# PKS accused-person rows used for each core measure. Theft and vehicle theft have no row that matches: the PKS splits
# Art. 139 into sub-rows that cannot be summed for people, and Fahrzeugdiebstahl includes bicycles.
ACCUSED_ROWS = {
    None: "Straftat - Total",
    "hom": "Tötungsdelikte (Art. 111 - 113/116)",
    "rob": "Raub (Art. 140)",
    "bur": "Einbruchdiebstahl (Art. 139)",
    "asl": "Einfache Körperverletzung (Art. 123)",
}
# BFS definitions (PKS annual report, section on residence status): the permanent foreign resident population is
# permits B, C and Ci (with diplomats and international officials); the asylum population is permits F, N and S
# whatever the length of stay; permit L and everyone without a permit are "other foreigners" (no resident population).
FOREIGN_RESIDENT_PERMITS = ("Aufenthalter (B)", "Niedergelassener (C)", "Aufenthalter mit Erwerbstätigkeit (Ci)",
                            "Diplomat, internationaler Funktionär mit diplomatischer Immunität",
                            "Internationaler Funktionär ohne diplomatische Immunität")
ASYLUM_PERMITS = ("Asylsuchender (N)", "Vorläufig Aufgenommener (F)", "Schutzbedürftiger (S)")
SHARED = ["who-split-not-crimes", "who-naturalised-count-as-nationals"]
RESIDENCE_GROUPS = {"swiss": "nationals", "resident": "foreign-residents", "asylum": "asylum", "other": "non-residents"}


def residence_split(accused, pop, canton):
    """Accused people by PKS residence group, for all offences and each core measure, against residents by permit
    on 31 December of the year before. Non-residents have no resident population, so no denominator."""
    p = lambda permit, year, kind="Ständige Wohnbevölkerung": pop.get((canton, permit, kind), {}).get(year, 0)
    out = []
    for measure, label in ACCUSED_ROWS.items():
        rows = {g: accused[(label, canton, lab, "Geschlecht - Total", "Altersklasse - Total")] for lab, g in GROUPS.items()}
        year = max(rows["all"])
        n = {g: r.get(year, 0) for g, r in rows.items()}
        if None in n.values() or n["all"] == 0:
            continue  # a suppressed or empty split cannot be shown
        assert n["all"] == n["swiss"] + n["resident"] + n["asylum"] + n["other"], (canton, label, n)
        y0 = year - 1
        res = {
            "swiss": p("Schweizer", y0),
            "resident": sum(p(x, y0) for x in FOREIGN_RESIDENT_PERMITS),
            "asylum": sum(p(x, y0) + p(x, y0, "Nichtständige Wohnbevölkerung") for x in ASYLUM_PERMITS),
        }
        res_total = sum(res.values())
        for g, group in RESIDENCE_GROUPS.items():
            dens = [denominator("residence", res[g], res_total, y0, SRC_STATPOP)] if g in res else []
            out.append(factor("arrests", year, "residence", group, n[g], n["all"], "people", SRC_ACCUSED,
                              SHARED + ["ch-pks-residence-groups"] + (["ch-pks-offence-rows"] if measure else [])
                              + ([] if dens else ["who-no-resident-population"]),
                              dens, measure=measure, non_residents=True))
    return out


# PKS nationality names (sheet "Ständige Wohnbevölkerung") -> ISO 3166 alpha-2, lower case; XK is Kosovo.
ISO = {
    "Belgien": "be", "Bulgarien": "bg", "Deutschland": "de", "Frankreich": "fr", "Vereinigtes Königreich": "gb",
    "Griechenland": "gr", "Italien": "it", "Niederlande": "nl", "Österreich": "at", "Polen": "pl", "Portugal": "pt",
    "Rumänien": "ro", "Spanien": "es", "Türkiye": "tr", "Ungarn": "hu", "Slowakei": "sk", "Tschechien": "cz",
    "Serbien": "rs", "Kroatien": "hr", "Slowenien": "si", "Bosnien und Herzegowina": "ba", "Nordmazedonien": "mk",
    "Kosovo": "xk", "Russland": "ru", "Ukraine": "ua", "Algerien": "dz", "Kamerun": "cm", "Kongo (Kinshasa)": "cd",
    "Marokko": "ma", "Somalia": "so", "Tunesien": "tn", "Eritrea": "er", "Brasilien": "br",
    "Dominikanische Republik": "do", "Afghanistan": "af", "Sri Lanka": "lk", "China": "cn", "Irak": "iq",
    "Iran": "ir", "Syrien": "sy",
}
# STATPOP lists nationalities in continent blocks; each block starts at this column (BFS order: Türkiye is in Europe).
CONTINENT_STARTS = [("Albanien", "europe"), ("Äquatorialguinea", "africa"), ("Argentinien", "americas"),
                    ("Afghanistan", "asia"), ("Australien", "oceania"), ("Staatenlos", None)]


def nationality_split(year=2025):
    """Switzerland: Swiss and permanent foreign resident accused, with the foreign part by continent and country,
    against permanent residents by nationality on 31 December of the year before."""
    rows = read_sheets(BFS / "pks_accused_stgb_by_title_residence_status_nationality_2009-2025.xlsx", [str(year)])[str(year)]
    accused, section = {}, None
    for r in rows:
        if r and r[0]:
            section = r[0]
        if section and section.startswith("Ständige Wohnbevölkerung") and len(r) > 2 and r[1]:
            accused[r[1]] = int(r[2])
    pop_rows = read_csv(BFS / "statpop_permanent_population_switzerland_by_nationality_detail_2010-2025.csv")
    header = pop_rows[0]
    residents = dict(zip(header, next(r for r in pop_rows[1:] if r[0] == str(year - 1))))
    residents = {k: int(v) for k, v in residents.items() if v.isdigit()}
    continent_of, current = {}, None
    starts = dict(CONTINENT_STARTS)
    for name in header[header.index("Albanien"):]:
        current = starts.get(name, current) if name in starts else current
        continent_of[name] = current
    assert continent_of["Türkiye"] == "europe" and continent_of["Eritrea"] == "africa" and continent_of["Brasilien"] == "americas"

    total, swiss, foreign = accused["Total"], accused["Schweiz"], accused["Total Ausländer/innen"]
    assert total == swiss + foreign
    countries = {n: c for n, c in accused.items() if n in ISO}
    assert set(countries) | {"Total", "Schweiz", "Total Ausländer/innen", "übrige Nationalitäten"} == set(accused), set(accused) - set(ISO)
    assert sum(countries.values()) + accused["übrige Nationalitäten"] == foreign
    res_total, res_swiss = residents["Staatsangehörigkeit - Total"], residents["Schweiz"]
    res_foreign = res_total - res_swiss
    den = lambda count: [denominator("nationality", count, res_total, year - 1, SRC_STATPOP_NAT)]
    caveats = SHARED + ["ch-pks-nationality-residents"]
    f = lambda group, count, res, parent=None: factor("arrests", year, "nationality", group, count, total, "people",
                                                       SRC_ACCUSED_NAT, caveats, den(res), parent=parent, non_residents=False)
    out = [f("nationals", swiss, res_swiss), f("foreign", foreign, res_foreign)]
    for continent in ("africa", "americas", "europe", "asia"):
        names = [n for n in countries if continent_of[n] == continent]
        out.append(f(continent, sum(countries[n] for n in names), sum(residents[n] for n in names), "foreign"))
        for n in sorted(names, key=lambda n: -countries[n]):
            out.append(f(ISO[n], countries[n], residents[n], continent))
    listed = sum(residents[n] for n in countries)
    out.append(f("other", accused["übrige Nationalitäten"], res_foreign - listed, "foreign"))
    return out


SOURCES = {
    SRC_ACCUSED_NAT: source("Federal Statistical Office (FSO/BFS)",
                            "Police crime statistics (PKS): accused persons by residence status and nationality",
                            "https://www.bfs.admin.ch/bfs/en/home/statistics/crime-criminal-justice/police/accused.html",
                            BFS_LICENCE, BFS_ATTRIBUTION, "ch-pks-accused", "arrests"),
    SRC_STATPOP_NAT: source("Federal Statistical Office (FSO/BFS)",
                            "STATPOP: permanent resident population by nationality",
                            "https://www.pxweb.bfs.admin.ch/pxweb/en/px-x-0103010000_101/",
                            BFS_LICENCE, BFS_ATTRIBUTION, "ch-statpop", "population"),
    SRC_OFFENCES: source("Federal Statistical Office (FSO/BFS)",
                         "Police crime statistics (PKS): offences under the Criminal Code by canton",
                         "https://www.pxweb.bfs.admin.ch/pxweb/en/px-x-1903020100_101/",
                         BFS_LICENCE, BFS_ATTRIBUTION, FAMILY, "recorded"),
    SRC_ACCUSED: source("Federal Statistical Office (FSO/BFS)",
                        "Police crime statistics (PKS): accused persons by canton and residence group",
                        "https://www.pxweb.bfs.admin.ch/pxweb/en/px-x-1903020100_102/",
                        BFS_LICENCE, BFS_ATTRIBUTION, "ch-pks-accused", "arrests"),
    SRC_STATPOP: source("Federal Statistical Office (FSO/BFS)",
                        "STATPOP: permanent resident population by canton and residence permit",
                        "https://www.pxweb.bfs.admin.ch/pxweb/en/px-x-0103010000_101/",
                        BFS_LICENCE, BFS_ATTRIBUTION, "ch-statpop", "population"),
}
CAVEAT_VEHICLE = "ch-vehicle-theft-ebikes"
CAVEAT_BURGLARY = "ch-burglary-sneak-in"
CAVEATS = {
    CAVEAT_BURGLARY: caveat(
        "warn",
        {
            "ca": "La xifra suïssa de robatoris en domicilis sembla incloure entrades sense força, que Espanya compta com a furt.",
            "es": "La cifra suiza de robos en domicilios parece incluir entradas sin fuerza, que España cuenta como hurto.",
            "en": "Switzerland's home burglary figure appears to include entries without force, which Spain counts as theft.",
        },
        {
            "ca": "Suïssa envia a Eurostat 27.576 robatoris en domicilis el 2024, però la policia suïssa en compta 19.693 amb entrada forçada en pisos i cases. La diferència probablement són furts en habitatges on el lladre entra sense forçar res (Einschleichdiebstahl), que la definició internacional compta com a robatori en domicili i Espanya com a furt. L'Oficina Federal d'Estadística no ho ha confirmat. Fins que ho confirmi, el robatori en domicili entre Suïssa i un altre país té com a màxim grau B.",
            "es": "Suiza envía a Eurostat 27.576 robos en domicilios en 2024, pero la policía suiza cuenta 19.693 con entrada forzada en pisos y casas. La diferencia probablemente son hurtos en viviendas donde el ladrón entra sin forzar nada (Einschleichdiebstahl), que la definición internacional cuenta como robo en domicilio y España como hurto. La Oficina Federal de Estadística no lo ha confirmado. Hasta que lo confirme, el robo en domicilio entre Suiza y otro país tiene como máximo grado B.",
            "en": "Switzerland sends Eurostat 27,576 home burglaries for 2024, while Swiss police count 19,693 forced entries into flats and houses. The difference is probably thefts from homes entered without force (Einschleichdiebstahl), which the international definition counts as burglary and Spain counts as theft. The Federal Statistical Office has not confirmed this. Until it does, home burglary between Switzerland and another country is graded B at most.",
        },
        "https://www.bfs.admin.ch/bfs/en/home/statistics/crime-criminal-justice/police.html",
    ),
    CAVEAT_VEHICLE: caveat(
        "strong",
        {
            "ca": "La xifra suïssa de robatori de vehicles inclou bicicletes i patinets elèctrics; l'espanyola no. No es pot comparar.",
            "es": "La cifra suiza de sustracción de vehículos incluye bicicletas y patinetes eléctricos; la española no. No se puede comparar.",
            "en": "Switzerland's vehicle theft figure includes e-bikes and e-scooters; Spain's does not, so they cannot be compared.",
        },
        {
            "ca": "La xifra suïssa d'Eurostat és el total de robatoris de vehicles de l'Oficina Federal d'Estadística menys les bicicletes (354,9 per 100.000 el 2024). La llei suïssa classifica les bicicletes i els patinets elèctrics com a ciclomotors, i el 2024 en van ser 26.761 dels 32.053 robatoris, un 84%. Cotxes, camions, motos i ciclomotors de gasolina en van ser 4.757 (53 per 100.000). Espanya i Àustria compten només vehicles de motor i ciclomotors: a Espanya, les bicicletes i els patinets elèctrics no són vehicles de motor i robar-ne un és un furt. L'auge de les bicicletes elèctriques explica també que la taxa suïssa es multipliqués per 4,7 entre el 2015 i el 2024. Per això el robatori de vehicles entre Suïssa i un altre país té grau C.",
            "es": "La cifra suiza de Eurostat es el total de sustracciones de vehículos de la Oficina Federal de Estadística menos las bicicletas (354,9 por 100.000 en 2024). La ley suiza clasifica las bicicletas y los patinetes eléctricos como ciclomotores, y en 2024 fueron 26.761 de las 32.053 sustracciones, un 84%. Coches, camiones, motos y ciclomotores de gasolina fueron 4.757 (53 por 100.000). España y Austria cuentan solo vehículos a motor y ciclomotores: en España, las bicicletas y los patinetes eléctricos no son vehículos a motor y robar uno es un hurto. El auge de las bicicletas eléctricas explica también que la tasa suiza se multiplicara por 4,7 entre 2015 y 2024. Por eso la sustracción de vehículos entre Suiza y otro país tiene grado C.",
            "en": "Eurostat's Swiss figure is the Federal Statistical Office's vehicle theft total minus bicycles (354.9 per 100,000 in 2024). Swiss law classes e-bikes and e-scooters as mopeds, and in 2024 they were 26,761 of those 32,053 thefts, 84%. Cars, lorries, motorcycles and petrol mopeds came to 4,757 (53 per 100,000). Spain and Austria count only motor vehicles and mopeds: in Spain e-bikes and e-scooters are not motor vehicles, and taking one is ordinary theft. The e-bike boom is also why the Swiss rate grew 4.7 times from 2015 to 2024. So vehicle theft between Switzerland and another country is graded C.",
        },
        "https://www.bfs.admin.ch/bfs/en/home/statistics/crime-criminal-justice/police.html",
    ),
    "ch-pks-residence-groups": caveat(
        "warn",
        {
            "ca": "La policia suïssa separa residents, població d'asil (permisos F, N i S) i estrangers no residents.",
            "es": "La policía suiza separa residentes, población de asilo (permisos F, N y S) y extranjeros no residentes.",
            "en": "Swiss police separate residents, the asylum population (permits F, N and S) and foreign non-residents.",
        },
        {
            "ca": "Cada persona investigada es compta una vegada l'any. Els estrangers residents tenen permís B, C o Ci (inclosos diplomàtics). La població d'asil són les persones amb permís F, N o S, sigui quina sigui la durada de l'estada. La resta (permís L, transfronterers, turistes, persones sense estada legal o d'estatus desconegut) no té cap població resident equivalent. Els habitants són els del 31 de desembre de l'any anterior.",
            "es": "Cada persona investigada se cuenta una vez al año. Los extranjeros residentes tienen permiso B, C o Ci (incluidos diplomáticos). La población de asilo son las personas con permiso F, N o S, sea cual sea la duración de la estancia. El resto (permiso L, transfronterizos, turistas, personas sin estancia legal o de estatus desconocido) no tiene una población residente equivalente. Los habitantes son los del 31 de diciembre del año anterior.",
            "en": "Each accused person is counted once a year. Foreign residents hold a B, C or Ci permit (diplomats included). The asylum population is people holding an F, N or S permit, whatever the length of stay. The rest (permit L, cross-border commuters, tourists, people without legal stay or with unknown status) has no matching resident population. Residents are those on 31 December of the year before.",
        },
        "https://www.bfs.admin.ch/bfs/en/home/statistics/crime-criminal-justice/police.html",
    ),
    "ch-pks-offence-rows": caveat(
        "info",
        {
            "ca": "L'homicidi inclou les temptatives; el robatori en domicili, tots els edificis; les lesions són només les simples.",
            "es": "El homicidio incluye tentativas; el robo en domicilio, todos los edificios; las lesiones son solo las simples.",
            "en": "Homicide includes attempts, burglary covers every kind of building, and assault is simple bodily harm.",
        },
        {
            "ca": "L'estadística suïssa de persones investigades no té un total de furts ni de robatoris de vehicles que es pugui fer servir: els furts es divideixen en subtipus que no es poden sumar per persones, i el robatori de vehicles inclou les bicicletes. Per això aquestes dues mesures no tenen divisió.",
            "es": "La estadística suiza de personas investigadas no tiene un total de hurtos ni de sustracciones de vehículos utilizable: los hurtos se dividen en subtipos que no se pueden sumar por personas, y la sustracción de vehículos incluye las bicicletas. Por eso estas dos medidas no tienen división.",
            "en": "The Swiss accused-person statistics have no usable total for theft or vehicle theft: theft is split into sub-types that cannot be summed for people, and vehicle theft includes bicycles. Those two measures have no split.",
        },
    ),
    "ch-pks-nationality-residents": caveat(
        "warn",
        {
            "ca": "Només residents: investigats amb permís B, C o Ci, davant de tots els habitants de cada nacionalitat.",
            "es": "Solo residentes: investigados con permiso B, C o Ci, frente a todos los habitantes de cada nacionalidad.",
            "en": "Residents only: accused people with a B, C or Ci permit, against all residents of each nationality.",
        },
        {
            "ca": "Els habitants per nacionalitat inclouen persones amb permís F, N o S que fa més de 12 mesos que hi viuen, mentre que la policia les compta com a població d'asil. Per a nacionalitats amb molts refugiats (Ucraïna, Afganistan, Eritrea, Síria) la proporció d'habitants és, doncs, una mica massa alta. Els països que no surten a la taula de la policia formen el grup «altres».",
            "es": "Los habitantes por nacionalidad incluyen personas con permiso F, N o S que llevan más de 12 meses en el país, mientras que la policía las cuenta como población de asilo. Para nacionalidades con muchos refugiados (Ucrania, Afganistán, Eritrea, Siria) la proporción de habitantes es, por tanto, algo más alta de lo que debería. Los países que no salen en la tabla de la policía forman el grupo «otros».",
            "en": "Residents by nationality include people with an F, N or S permit who have lived in Switzerland for over 12 months, whom the police count as the asylum population. For nationalities with many refugees (Ukraine, Afghanistan, Eritrea, Syria) the share of residents is therefore slightly too high. Countries the police table does not list form the \"other\" group.",
        },
    ),
}


def swiss_eurostat(measure, o):
    # Eurostat's Swiss vehicle theft is PKS Fahrzeugdiebstahl without bicycles, so it includes e-bikes and e-scooters.
    if measure == "veh":
        o["flags"].append("not-comparable")
        o["caveats"].append(CAVEAT_VEHICLE)
    # Swiss home burglary appears to include sneak-in thefts, which Spain counts as theft (unconfirmed by the BFS).
    if measure == "bur":
        o["flags"].append("definition-differs")
        o["caveats"].append(CAVEAT_BURGLARY)


def bfs_vehicles_without_bicycles(year):
    """BFS rate per 100,000 for "Fahrzeugdiebstahl (ohne Fahrrad)", Switzerland (selected offences by canton)."""
    rows = read_sheets(BFS / "pks_selected_offences_cantons_2009-2025.xlsx", ["19.2.1.1.3"])["19.2.1.1.3"]
    start = next(i for i, r in enumerate(rows) if r and r[0] == "davon Fahrzeugdiebstahl (ohne Fahrrad) (Art. 139)")
    row = next(r for r in rows[start + 1:] if r and r[0] and r[0].split()[0] == str(year))
    return float(row[1]) * 100


def main():
    offences = years_table(BFS / "pks_offences_stgb_by_canton_2009-2025.csv", 4)
    accused = years_table(BFS / "pks_accused_stgb_by_offence_canton_residence_group_2009-2025.csv", 5)
    pop = statpop()
    for sid, s in SOURCES.items():
        write(f"sources/{sid}.json", s)
    for cid, c in CAVEATS.items():
        write(f"caveats/{cid}.json", c)

    write("regions/ch-switzerland.json", region(
        "ch-switzerland", "L", "twin", None, "CH", ("Suïssa", "Suiza", "Switzerland"),
        eurostat_populations("CH"), map="ch-switzerland"))
    write("observations/ch-switzerland.json", sort_obs(eurostat_observations("CH", swiss_eurostat) + pks_observations(offences, pop, "Schweiz")))
    swiss_split = residence_split(accused, pop, "Schweiz")
    write("factors/ch-switzerland.json", swiss_split + nationality_split() + ctz_factors("CH", ("convictions",)))

    cantons = sorted({k[1] for k in offences if k[1] != "Schweiz"})
    assert len(cantons) == 26 and {canton_key(c) for c in cantons} == set(CANTONS), cantons
    for name in cantons:
        nuts, names = CANTONS[canton_key(name)]
        rid = canton_id(name)
        # The Eurostat 1 January population must equal STATPOP on 31 December of the year before (checks the NUTS mapping).
        assert population(nuts, 2025) == pop[(name, "Anwesenheitsbewilligung - Total", "Ständige Wohnbevölkerung")][2024], name
        if rid == "ch-zurich":
            # The canton is also the Barcelona-city-sized twin (1.6M); the city of Zurich alone has 0.44M.
            r = region(rid, "S", "twin", "ch-switzerland", "CH",
                       ("Cantó de Zuric", "Cantón de Zúrich", "Canton of Zurich"), eurostat_populations(nuts),
                       map=rid, slugs=("canto-de-zuric", "canton-de-zurich", "zurich-canton"))
        elif rid in ("ch-vaud", "ch-luzern"):
            # Regions abroad for Girona and Tarragona (Vaud) and Lleida (Lucerne), still parts of the Swiss map.
            r = region(rid, "none", "twin", "ch-switzerland", "CH", names, eurostat_populations(nuts), map=own_map(rid))
        else:
            r = region(rid, "none", "part", "ch-switzerland", "CH", names, eurostat_populations(nuts))
        write(f"factors/{rid}.json", residence_split(accused, pop, name))
        write(f"regions/{rid}.json", r)
        write(f"observations/{rid}.json", sort_obs(eurostat_observations(nuts, swiss_eurostat) + pks_observations(offences, pop, name)))

    # Figures in the design (Who page): non-residents are 19.8% of accused in 2025; all foreign nationals are 2.1 times
    # their share of residents, foreign residents alone 1.2 times.
    top = {f["group"]: f for f in swiss_split if "measure" not in f}
    share = lambda g: top[g]["numerator"]["count"] / top[g]["numerator"]["total"]
    res = lambda g: top[g]["denominators"][0]["share"]
    assert round(share("non-residents"), 3) == 0.198
    foreign_res = 1 - res("nationals")
    assert round((1 - share("nationals")) / foreign_res, 1) == 2.1
    assert round(share("foreign-residents") / res("foreign-residents"), 1) == 1.2
    # Eurostat's Swiss vehicle theft is the BFS row without bicycles (357.4 against 354.9 per 100,000 in 2024; the BFS
    # rounds its rates), so it still holds e-bikes and e-scooters. The caveat quotes these figures.
    veh = {o["period"]["year"]: o for o in eurostat_observations("CH") if o["measure"] == "veh"}
    assert (veh[2024]["count"], veh[2024]["rate"], veh[2015]["rate"]) == (31807, 354.9, 76.28)
    assert abs(bfs_vehicles_without_bicycles(2024) / veh[2024]["rate"] - 1) < 0.01
    # The burglary caveat quotes Eurostat's 2024 count.
    assert [o["count"] for o in eurostat_observations("CH") if o["measure"] == "bur" and o["period"]["year"] == 2024] == [27576]
    print("ch: wrote Switzerland and", len(cantons), "cantons")


if __name__ == "__main__":
    main()
