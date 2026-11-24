"""WP4: European twins from Eurostat, shared Eurostat sources and caveats, and the Spanish hand-off file.

Run from anywhere: python3 pipeline/eu/build.py (then python3 pipeline/ch/build.py for Switzerland).
Reads data/eu/eurostat/ only; writes src/data/{regions,observations,factors}/<at|se|cz|hu|pt|fr|de|it>-*.json,
the shared eurostat-* sources and caveats, and pipeline/eu/out/es-eurostat.json.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import national  # noqa: E402
from common import (  # noqa: E402
    CAVEAT_ASSAULT_CZ, CAVEAT_ROBBERY_ES, CAVEAT_THEFT_ES, EUROSTAT_FAMILY, SRC_CTZ, SRC_GEN_REG, SRC_MIGR, SRC_OFF_CAT, SRC_POP,
    caveat, ctz_factors, eurostat_observations, eurostat_populations, own_map, region, source, table, write,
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
    # Regions abroad for Girona, Lleida and Tarragona (tier none, as the three provinces): territories of their size.
    ("fr-haute-savoie", "FRK28", "none", "FR", ("Alta Savoia", "Alta Saboya", "Haute-Savoie"), None, None),
    ("fr-pyrenees-atlantiques", "FRI15", "none", "FR", ("Pirineus Atlàntics", "Pirineos Atlánticos", "Pyrénées-Atlantiques"), None, None),
    ("fr-gard", "FRJ12", "none", "FR", ("Gard", "Gard", "Gard"), None, None),
    ("fr-pyrenees-orientales", "FRJ15", "none", "FR", ("Pirineus Orientals", "Pirineos Orientales", "Pyrénées-Orientales"), None, None),
    ("fr-savoie", "FRK27", "none", "FR", ("Savoia", "Saboya", "Savoie"), None, None),
    ("at-tyrol", "AT33", "none", "AT", ("Tirol", "Tirol", "Tyrol"), None, None),
    ("at-vorarlberg", "AT34", "none", "AT", ("Vorarlberg", "Vorarlberg", "Vorarlberg"), None, None),
    ("at-salzburg", "AT32", "none", "AT", ("Salzburg (estat)", "Salzburgo (estado)", "Salzburg (state)"),
     ("salzburg", "salzburgo", "salzburg"), None),
    ("it-genoa", "ITC33", "none", "IT", ("Gènova (ciutat metropolitana)", "Génova (ciudad metropolitana)", "Genoa (metropolitan city)"),
     ("genova", "genova", "genoa"), None),
    ("it-south-tyrol", "ITH10", "none", "IT", ("Tirol del Sud", "Tirol del Sur", "South Tyrol"), None, None),
    ("pt-algarve", "PT150", "none", "PT", ("Algarve", "Algarve", "Algarve"), None, None),
]
# Countries whose crim_just_ctz rows split foreign and national citizens (Sweden, France and the Länder do not).
CTZ = {"at-austria": "AT", "cz-czechia": "CZ", "hu-hungary": "HU", "pt-portugal": "PT"}

EUROSTAT_LICENCE = "Free reuse with attribution (Eurostat copyright notice)"
EUROSTAT_ATTRIBUTION = "Source: Eurostat"
SOURCES = {
    SRC_GEN_REG: source("Eurostat", "Recorded offences by offence category and NUTS 3 region",
                        "https://ec.europa.eu/eurostat/databrowser/view/crim_gen_reg/default/table",
                        EUROSTAT_LICENCE, EUROSTAT_ATTRIBUTION, EUROSTAT_FAMILY, "recorded"),
    SRC_OFF_CAT: source("Eurostat", "Recorded offences by offence category, countries",
                        "https://ec.europa.eu/eurostat/databrowser/view/crim_off_cat/default/table",
                        EUROSTAT_LICENCE, EUROSTAT_ATTRIBUTION, EUROSTAT_FAMILY, "recorded"),
    SRC_POP: source("Eurostat", "Population on 1 January by broad age group, sex and NUTS 3 region",
                    "https://ec.europa.eu/eurostat/databrowser/view/demo_r_pjanaggr3/default/table",
                    EUROSTAT_LICENCE, EUROSTAT_ATTRIBUTION, "eurostat-demo", "population"),
    SRC_MIGR: source("Eurostat", "Population on 1 January by citizenship",
                     "https://ec.europa.eu/eurostat/databrowser/view/migr_pop1ctz/default/table",
                     EUROSTAT_LICENCE, EUROSTAT_ATTRIBUTION, "eurostat-demo", "population"),
    SRC_CTZ["arrests"]: source("Eurostat", "Suspects by citizenship",
                               "https://ec.europa.eu/eurostat/databrowser/view/crim_just_ctz/default/table",
                               EUROSTAT_LICENCE, EUROSTAT_ATTRIBUTION, "eurostat-justice", "arrests"),
    SRC_CTZ["convictions"]: source("Eurostat", "Convicted persons by citizenship",
                                   "https://ec.europa.eu/eurostat/databrowser/view/crim_just_ctz/default/table",
                                   EUROSTAT_LICENCE, EUROSTAT_ATTRIBUTION, "eurostat-justice", "convictions"),
}

CAVEATS = {
    CAVEAT_ASSAULT_CZ: caveat(
        "strong",
        {
            "ca": "A Txèquia les lesions lleus no són delicte i no surten a la xifra; a Espanya sí. No es pot comparar.",
            "es": "En Chequia las lesiones leves no son delito y no entran en la cifra; en España sí. No se puede comparar.",
            "en": "In Czechia minor injuries are not a crime and are left out; in Spain they count, so the figures cannot be compared.",
        },
        {
            "ca": "La xifra de lesions d'Eurostat hauria d'incloure les agressions greus i les lleus. Al codi penal txec, una lesió que no dificulta la vida diària durant una setmana aproximadament és una infracció administrativa, no un delicte, i la policia no la registra. Per això la xifra txeca coincideix amb la d'agressions greus (4.253 el 2024), mentre que Espanya n'envia 123.030, de les quals 28.724 greus. Per això les lesions entre Espanya i Txèquia tenen grau C.",
            "es": "La cifra de lesiones de Eurostat debería incluir las agresiones graves y las leves. En el código penal checo, una lesión que no dificulta la vida diaria durante una semana aproximadamente es una infracción administrativa, no un delito, y la policía no la registra. Por eso la cifra checa coincide con la de agresiones graves (4.253 en 2024), mientras que España envía 123.030, de las que 28.724 son graves. Por eso las lesiones entre España y Chequia tienen grado C.",
            "en": "Eurostat's assault figure should include serious and minor assault. Under the Czech criminal code an injury that does not hamper daily life for about a week is a misdemeanour, not a crime, and the police do not record it. So the Czech figure equals its serious assault (4,253 in 2024), while Spain sends 123,030, of which 28,724 serious. So assault between Spain and Czechia is graded C.",
        },
    ),
    CAVEAT_ROBBERY_ES: caveat(
        "strong",
        {
            "ca": "Espanya compta com a robatori amb violència les estrebades; molts països les compten com a furt. No es pot comparar.",
            "es": "España cuenta como robo con violencia los tirones; muchos países los cuentan como hurto. No se puede comparar.",
            "en": "Spain counts bag snatches as violent robbery; many countries count them as theft, so the figures cannot be compared.",
        },
        {
            "ca": "Espanya envia a Eurostat la mateixa xifra que el Balanç de Criminalitat (24.734 robatoris amb violència o intimidació a Catalunya el 2024). Amb aquesta definició, la taxa catalana és de 7 a 45 vegades la de cada país europeu (Hongria 6,9, Txèquia 12,7, Suïssa 23,6 per 100.000), una diferència massa gran i massa regular per ser real. Per això el robatori amb violència entre Espanya i un bessó europeu té grau C.",
            "es": "España envía a Eurostat la misma cifra que el Balance de Criminalidad (24.734 robos con violencia o intimidación en Cataluña en 2024). Con esa definición, la tasa catalana es de 7 a 45 veces la de cada país europeo (Hungría 6,9, Chequia 12,7, Suiza 23,6 por 100.000), una diferencia demasiado grande y regular para ser real. Por eso el robo con violencia entre España y un gemelo europeo tiene grado C.",
            "en": "Spain sends Eurostat the same count as the Ministry's Balance (24,734 robberies with violence or intimidation in Catalonia in 2024). With that definition Catalonia's rate is 7 to 45 times every European country's (Hungary 6.9, Czechia 12.7, Switzerland 23.6 per 100,000), a gap too large and too regular to be real. So violent robbery between Spain and a European twin is graded C.",
        },
    ),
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
    # Theft leaves out minor thefts; robbery includes the snatch thefts other countries count as theft.
    if measure in ("the", "rob"):
        o["flags"].append("not-comparable")
        o["caveats"].append(CAVEAT_THEFT_ES if measure == "the" else CAVEAT_ROBBERY_ES)


def by_year(obs, measure):
    return {o["period"]["year"]: o for o in obs if o["measure"] == measure}


def main():
    for sid, s in SOURCES.items():
        write(f"sources/{sid}.json", s)
    for cid, c in CAVEATS.items():
        write(f"caveats/{cid}.json", c)

    for rid, geo, tier, country, names, slugs, obs_caveat in TWINS:
        write(f"regions/{rid}.json", region(rid, tier, "twin", None, country, names, eurostat_populations(geo), map=own_map(rid), slugs=slugs))
        add = (lambda m, o, c=obs_caveat: o["caveats"].append(c)) if obs_caveat else None
        obs = eurostat_observations(geo, add)
        assert obs, rid
        write(f"observations/{rid}.json", obs)
        if rid in CTZ:
            write(f"factors/{rid}.json", ctz_factors(CTZ[rid]))

    national.build()

    # Hand-off for WP1: Eurostat rows for the Spanish regions crim_gen_reg covers. Barcelona city has none.
    spain = {
        "es-catalonia": eurostat_observations("ES51", spain_theft),
        "es-barcelona-province": eurostat_observations("ES511", spain_theft),
        "es-girona-province": eurostat_observations("ES512", spain_theft),
        "es-lleida-province": eurostat_observations("ES513", spain_theft),
        "es-tarragona-province": eurostat_observations("ES514", spain_theft),
    }
    write("pipeline/eu/out/es-eurostat.json", spain)

    # Figures quoted in the source catalogue and the caveats above; a change in the raw files fails here.
    cat = spain["es-catalonia"]
    assert by_year(cat, "rob")[2023]["rate"] == 321.70
    assert by_year(cat, "the")[2023]["rate"] == 1023.29
    assert by_year(cat, "the")[2024]["count"] == 78980
    assert by_year(cat, "the")[2024]["flags"] == ["not-comparable"]
    assert by_year(cat, "rob")[2024]["flags"] == ["not-comparable"]
    assert by_year(cat, "rob")[2024]["count"] == 24734
    # The assault rules in common.py: Czech assault is serious assault only; Germany adds minor assault from 2023.
    cz = by_year(eurostat_observations("CZ"), "asl")[2024]
    assert cz["count"] == table("crim_off_cat")[("A", "ICCS020111", "NR", "CZ")][2024][0] == 4253
    assert cz["flags"] == ["not-comparable"]
    es_asl = table("crim_gen_reg")[("A", "NR", "ICCS02011", "ES")][2024][0]
    assert (es_asl, table("crim_off_cat")[("A", "ICCS020111", "NR", "ES")][2024][0]) == (123030, 28724)
    de = by_year(eurostat_observations("DE"), "asl")
    assert (de[2019]["count"], de[2023]["count"], de[2023]["flags"]) == (133084, 612865, ["series-break"])
    # Previews in the design for the regions abroad of the small provinces (2024).
    pick = lambda obs, m: (lambda o: (o["count"], round(o["rate"], 1), o["flags"]))(by_year(obs, m)[2024])
    assert pick(spain["es-girona-province"], "bur") == (2520, 306.9, [])
    assert pick(eurostat_observations("AT33"), "bur") == (242, 31.2, [])
    assert pick(spain["es-lleida-province"], "veh") == (170, 37.6, [])
    assert pick(eurostat_observations("FRJ15"), "veh") == (1170, 233.5, [])
    for rid in ("es-girona-province", "es-lleida-province", "es-tarragona-province"):
        assert pick(spain[rid], "rob")[2] == pick(spain[rid], "the")[2] == ["not-comparable"], rid
    print("eu: wrote", len(TWINS), "twins and", sum(map(len, spain.values())), "Spanish hand-off rows")


if __name__ == "__main__":
    main()
