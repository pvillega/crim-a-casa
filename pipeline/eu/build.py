"""WP4: European twins from Eurostat, shared Eurostat sources and caveats, and the Spanish hand-off file.

Run from anywhere: python3 pipeline/eu/build.py (then python3 pipeline/ch/build.py for Switzerland).
Reads data/eu/eurostat/ only; writes src/data/{regions,observations,factors}/<at|se|cz|hu|pt|fr|de|it>-*.json,
the shared eurostat-* sources and caveats, and pipeline/eu/out/es-eurostat.json.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import (  # noqa: E402
    CAVEAT_THEFT_ES, EUROSTAT_FAMILY, SRC_CTZ, SRC_GEN_REG, SRC_MIGR, SRC_OFF_CAT, SRC_POP,
    caveat, ctz_factors, eurostat_observations, eurostat_populations, region, source, write,
)

# (id, NUTS code, tier, ISO country, (ca, es, en), slugs or None, caveat for every observation or None)
TWINS = [
    ("at-austria", "AT", "L", "AT", ("Àustria", "Austria", "Austria"), None, None),
    ("se-sweden", "SE", "L", "SE", ("Suècia", "Suecia", "Sweden"), None, None),
    ("cz-czechia", "CZ", "L", "CZ", ("Txèquia", "Chequia", "Czechia"), None, None),
    ("hu-hungary", "HU", "L", "HU", ("Hongria", "Hungría", "Hungary"), None, None),
    ("pt-portugal", "PT", "L", "PT", ("Portugal", "Portugal", "Portugal"), None, None),
    ("fr-auvergne-rhone-alpes", "FRK", "L", "FR", ("Alvèrnia-Roine-Alps", "Auvernia-Ródano-Alpes", "Auvergne-Rhône-Alpes"), None, None),
    ("at-vienna", "AT130", "S", "AT", ("Viena", "Viena", "Vienna"), None, None),
    ("de-munich", "DE212", "S", "DE", ("Munic", "Múnich", "Munich"), None, None),
    ("it-milan", "ITC4C", "S", "IT", ("Milà (ciutat metropolitana)", "Milán (ciudad metropolitana)", "Milan (metropolitan city)"),
     ("mila", "milan", "milan"), "it-milan-metropolitan-city"),
    ("cz-prague", "CZ010", "S", "CZ", ("Praga", "Praga", "Prague"), None, None),
    ("hu-budapest", "HU110", "S", "HU", ("Budapest", "Budapest", "Budapest"), None, None),
    ("se-stockholm", "SE110", "S", "SE", ("Estocolm (comtat)", "Estocolmo (provincia)", "Stockholm County"),
     ("estocolm", "estocolmo", "stockholm"), "se-stockholm-county"),
]
# Countries whose crim_just_ctz rows split foreign and national citizens (Sweden, France and the Länder do not).
CTZ = {"at-austria": "AT", "cz-czechia": "CZ", "hu-hungary": "HU", "pt-portugal": "PT"}

EUROSTAT_LICENCE = "Free reuse with attribution (Eurostat copyright notice)"
EUROSTAT_ATTRIBUTION = "Source: Eurostat"
SOURCES = {
    SRC_GEN_REG: source("Eurostat", "Recorded offences by offence category and NUTS 3 region (crim_gen_reg)",
                        "https://ec.europa.eu/eurostat/databrowser/view/crim_gen_reg/default/table",
                        EUROSTAT_LICENCE, EUROSTAT_ATTRIBUTION, EUROSTAT_FAMILY, "recorded"),
    SRC_OFF_CAT: source("Eurostat", "Recorded offences by offence category, countries (crim_off_cat)",
                        "https://ec.europa.eu/eurostat/databrowser/view/crim_off_cat/default/table",
                        EUROSTAT_LICENCE, EUROSTAT_ATTRIBUTION, EUROSTAT_FAMILY, "recorded"),
    SRC_POP: source("Eurostat", "Population on 1 January by broad age group, sex and NUTS 3 region (demo_r_pjanaggr3)",
                    "https://ec.europa.eu/eurostat/databrowser/view/demo_r_pjanaggr3/default/table",
                    EUROSTAT_LICENCE, EUROSTAT_ATTRIBUTION, "eurostat-demo", "population"),
    SRC_MIGR: source("Eurostat", "Population on 1 January by citizenship (migr_pop1ctz)",
                     "https://ec.europa.eu/eurostat/databrowser/view/migr_pop1ctz/default/table",
                     EUROSTAT_LICENCE, EUROSTAT_ATTRIBUTION, "eurostat-demo", "population"),
    SRC_CTZ["arrests"]: source("Eurostat", "Suspects by citizenship (crim_just_ctz)",
                               "https://ec.europa.eu/eurostat/databrowser/view/crim_just_ctz/default/table",
                               EUROSTAT_LICENCE, EUROSTAT_ATTRIBUTION, "eurostat-justice", "arrests"),
    SRC_CTZ["convictions"]: source("Eurostat", "Convicted persons by citizenship (crim_just_ctz)",
                                   "https://ec.europa.eu/eurostat/databrowser/view/crim_just_ctz/default/table",
                                   EUROSTAT_LICENCE, EUROSTAT_ATTRIBUTION, "eurostat-justice", "convictions"),
}

CAVEATS = {
    CAVEAT_THEFT_ES: caveat(
        "strong",
        {
            "ca": "La xifra de furts d'Eurostat per a Espanya deixa fora els furts lleus: no es pot comparar.",
            "es": "La cifra de hurtos de Eurostat para España deja fuera los hurtos leves: no se puede comparar.",
            "en": "Eurostat's theft figure for Spain leaves out minor thefts, so it cannot be compared.",
        },
        {
            "ca": "El 2024 Eurostat compta 78.980 furts a Catalunya, i el Balanç de Criminalitat del Ministeri de l'Interior en compta 168.501. La conversió espanyola a les categories internacionals (ICCS) sembla deixar fora els delictes lleus de furt. Per això les comparacions de furts amb aquesta xifra tenen grau C.",
            "es": "En 2024 Eurostat cuenta 78.980 hurtos en Cataluña y el Balance de Criminalidad del Ministerio del Interior cuenta 168.501. La conversión española a las categorías internacionales (ICCS) parece dejar fuera los delitos leves de hurto. Por eso las comparaciones de hurtos con esta cifra tienen grado C.",
            "en": "For 2024 Eurostat counts 78,980 thefts in Catalonia, against 168,501 in the Ministry of the Interior's Balance. Spain's mapping to the international categories (ICCS) appears to leave out minor thefts (delitos leves), so theft comparisons that use this figure are graded C.",
        },
    ),
    "it-milan-metropolitan-city": caveat(
        "warn",
        {
            "ca": "Les xifres són de la Ciutat Metropolitana de Milà (3,2 milions d'habitants), no només del municipi.",
            "es": "Las cifras son de la Ciudad Metropolitana de Milán (3,2 millones de habitantes), no solo del municipio.",
            "en": "Figures cover the Metropolitan City of Milan (3.2 million residents), not the city of Milan alone.",
        },
        {
            "ca": "Eurostat publica els delictes per regions NUTS 3; la més petita que conté Milà és la Ciutat Metropolitana (ITC4C). El municipi té 1,4 milions d'habitants.",
            "es": "Eurostat publica los delitos por regiones NUTS 3; la más pequeña que contiene Milán es la Ciudad Metropolitana (ITC4C). El municipio tiene 1,4 millones de habitantes.",
            "en": "Eurostat publishes offences by NUTS 3 region, and the smallest one containing Milan is the Metropolitan City (ITC4C). The city itself has 1.4 million residents.",
        },
    ),
    "se-stockholm-county": caveat(
        "warn",
        {
            "ca": "Les xifres són del comtat d'Estocolm (2,5 milions d'habitants), no només del municipi.",
            "es": "Las cifras son de la provincia de Estocolmo (2,5 millones de habitantes), no solo del municipio.",
            "en": "Figures cover Stockholm County (2.5 million residents), not the city of Stockholm alone.",
        },
        {
            "ca": "Eurostat publica els delictes per regions NUTS 3; la més petita que conté Estocolm és el comtat (SE110). El municipi té 1,0 milions d'habitants. Eurostat no publica homicidis per a aquesta regió.",
            "es": "Eurostat publica los delitos por regiones NUTS 3; la más pequeña que contiene Estocolmo es la provincia (SE110). El municipio tiene 1,0 millones de habitantes. Eurostat no publica homicidios para esta región.",
            "en": "Eurostat publishes offences by NUTS 3 region, and the smallest one containing Stockholm is the county (SE110). The municipality has 1.0 million residents. Eurostat publishes no homicide figure for this region.",
        },
    ),
    "eurostat-justice-counting": caveat(
        "warn",
        {
            "ca": "Cada país compta els sospitosos i condemnats a la seva manera (per cas o per persona), així que no es comparen entre països.",
            "es": "Cada país cuenta sospechosos y condenados a su manera (por caso o por persona), así que no se comparan entre países.",
            "en": "Each country counts suspects and convictions its own way (per case or per person), so they are not compared across countries.",
        },
        {
            "ca": "Eurostat recull les xifres que envia cada país sense harmonitzar-les. La proporció d'estrangers dins d'un mateix país sí que és coherent.",
            "es": "Eurostat recoge las cifras que envía cada país sin armonizarlas. La proporción de extranjeros dentro de un mismo país sí es coherente.",
            "en": "Eurostat collects what each country sends without harmonising it. The foreign share within one country is consistent; the levels across countries are not.",
        },
        "https://ec.europa.eu/eurostat/cache/metadata/en/crim_just_esms.htm",
    ),
}


def spain_theft(measure, o):
    if measure == "the":
        o["flags"].append("not-comparable")
        o["caveats"].append(CAVEAT_THEFT_ES)


def by_year(obs, measure):
    return {o["period"]["year"]: o for o in obs if o["measure"] == measure}


def main():
    for sid, s in SOURCES.items():
        write(f"sources/{sid}.json", s)
    for cid, c in CAVEATS.items():
        write(f"caveats/{cid}.json", c)

    for rid, geo, tier, country, names, slugs, obs_caveat in TWINS:
        write(f"regions/{rid}.json", region(rid, tier, "twin", None, country, names, eurostat_populations(geo), map=rid, slugs=slugs))
        add = (lambda m, o, c=obs_caveat: o["caveats"].append(c)) if obs_caveat else None
        obs = eurostat_observations(geo, add)
        assert obs, rid
        write(f"observations/{rid}.json", obs)
        if rid in CTZ:
            write(f"factors/{rid}.json", ctz_factors(CTZ[rid]))

    # Hand-off for WP1: Eurostat rows for the Spanish regions crim_gen_reg covers. Barcelona city has none.
    spain = {
        "es-catalonia": eurostat_observations("ES51", spain_theft),
        "es-barcelona-province": eurostat_observations("ES511", spain_theft),
    }
    write("pipeline/eu/out/es-eurostat.json", spain)

    # Figures quoted in the source catalogue and the caveats above; a change in the raw files fails here.
    cat = spain["es-catalonia"]
    assert by_year(cat, "rob")[2023]["rate"] == 321.70
    assert by_year(cat, "the")[2023]["rate"] == 1023.29
    assert by_year(cat, "the")[2024]["count"] == 78980
    assert by_year(cat, "the")[2024]["flags"] == ["not-comparable"]
    assert by_year(cat, "rob")[2024]["flags"] == []
    print("eu: wrote", len(TWINS), "twins and", sum(map(len, spain.values())), "Spanish hand-off rows")


if __name__ == "__main__":
    main()
