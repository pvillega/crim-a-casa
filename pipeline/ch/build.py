"""WP4: Switzerland, its 26 cantons and the canton of Zurich, from Eurostat and the Swiss PKS.

Run after pipeline/eu/build.py (which writes the shared Eurostat sources): python3 pipeline/ch/build.py
Reads data/eu/eurostat/ and data/switzerland/bfs/; writes src/data/{regions,observations,factors,sources,caveats}/ch-*.json.

- Eurostat (family `eurostat`) is the base for every measure, so Swiss duels with Eurostat regions stay like for like.
- The PKS (family `ch-pks`) adds robbery and all StGB offences for every year up to 2025. Other PKS articles do not
  match the site's measures: Einbruchdiebstahl covers every kind of premises, Fahrzeugdiebstahl includes bicycles,
  and Tötungsdelikte include attempts.
- Factors: accused persons by PKS residence group (arrests stage), with residents-only shares, plus Eurostat
  convictions by citizenship for Switzerland.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "eu"))
from common import (  # noqa: E402
    FIRST_YEAR, ROOT, caveat, ctz_factors, eurostat_observations, eurostat_populations, observation, population,
    read_csv, region, slugify, sort_obs, source, write,
)

BFS = ROOT / "data/switzerland/bfs"
FAMILY = "ch-pks"
SRC_OFFENCES = "ch-bfs-pks-offences"
SRC_ACCUSED = "ch-bfs-pks-accused"
SRC_STATPOP = "ch-bfs-statpop"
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
# Permits of the permanent resident population that the PKS counts as the asylum population (N, F) or, since 2022,
# as people in need of protection (S); they are left out of the residents-only denominator.
ASYLUM_PERMITS = ("Asylsuchender (N)", "Vorläufig Aufgenommener (F)", "Schutzbedürftiger (S)")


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
        out[tuple(r[:keys])] = {y: int(v) for y, v in zip(years, r[keys:]) if v.strip().isdigit()}
    return out


def statpop():
    """Permanent resident population on 31 December: {(canton, permit): {year: int}}."""
    out = {}
    for r in read_csv(BFS / "statpop_population_by_canton_permit_type_2010-2025.csv")[1:]:
        if r[2] != "Ständige Wohnbevölkerung" or r[4] != "Geschlecht - Total" or r[5] != "Altersklasse - Total":
            continue
        out.setdefault((r[1], r[3]), {})[int(r[0])] = int(r[6])
    return out


def pks_observations(offences, pop, canton):
    """ch-pks rows for one canton (or "Schweiz"). Rates use residents on 31 December of the previous year, as BFS does."""
    obs = []
    for label, measure in PKS_MEASURES.items():
        counts = offences[(label, canton, "Ausführungsgrad - Total", "Aufklärungsgrad - Total")]
        for year, count in counts.items():
            residents = pop[(canton, "Anwesenheitsbewilligung - Total")].get(year - 1)
            if year < FIRST_YEAR or not residents:
                continue
            obs.append(observation(measure, year, count, residents, count / residents * PER[measure], SRC_OFFENCES, FAMILY))
    return obs


def residence_factor(accused, pop, canton):
    """Foreign accused persons (all foreign groups) against foreign residents, with a residents-only adjustment."""
    year = max(accused[("Straftat - Total", canton, "Total alle Beschuldigte", "Geschlecht - Total", "Altersklasse - Total")])
    n = {g: accused[("Straftat - Total", canton, label, "Geschlecht - Total", "Altersklasse - Total")][year]
         for label, g in GROUPS.items()}
    assert n["all"] == n["swiss"] + n["resident"] + n["asylum"] + n["other"], (canton, n)
    p = lambda permit: pop[(canton, permit)][year - 1]
    residents, swiss = p("Anwesenheitsbewilligung - Total"), p("Schweizer")
    foreign = residents - swiss
    settled_foreign = foreign - sum(p(x) for x in ASYLUM_PERMITS)
    return {
        "stage": "arrests",
        "year": year,
        "basis": "nationality",
        "group": "foreign",
        "numerator": {
            "count": n["all"] - n["swiss"],
            "total": n["all"],
            "unit": "people",
            "unknownShare": 0,
            "includesNonResidents": True,
        },
        "denominators": [{
            "basis": "nationality",
            "share": round(foreign / residents, 4),
            "count": foreign,
            "total": residents,
            "year": year - 1,
            "sourceId": SRC_STATPOP,
        }],
        # Residents only: Swiss and permanent foreign resident accused, against the same two groups of residents.
        "adjusted": {
            "kind": "residents-only",
            "share": round(n["resident"] / (n["swiss"] + n["resident"]), 4),
            "denominatorShare": round(settled_foreign / (swiss + settled_foreign), 4),
            "sourceId": SRC_STATPOP,
        },
        "sourceId": SRC_ACCUSED,
        "caveats": ["ch-pks-residence-groups"],
    }


SOURCES = {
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
CAVEATS = {
    "ch-pks-residence-groups": caveat(
        "warn",
        {
            "ca": "Inclou turistes, treballadors transfronterers i persones sense residència, que no consten entre els habitants.",
            "es": "Incluye turistas, trabajadores transfronterizos y personas sin residencia, que no constan entre los habitantes.",
            "en": "Includes tourists, cross-border commuters and people without residence, who are not counted among residents.",
        },
        {
            "ca": "La policia suïssa classifica cada persona investigada en un grup de residència: suïssos, estrangers residents, població d'asil i altres estrangers. La xifra ajustada només compara suïssos i estrangers residents amb els mateixos grups d'habitants.",
            "es": "La policía suiza clasifica a cada persona investigada en un grupo de residencia: suizos, extranjeros residentes, población de asilo y otros extranjeros. La cifra ajustada solo compara suizos y extranjeros residentes con los mismos grupos de habitantes.",
            "en": "Swiss police classify every accused person by residence group: Swiss, foreign permanent residents, asylum population and other foreigners. The adjusted figure compares only Swiss and foreign permanent residents with the same groups of residents.",
        },
        "https://www.bfs.admin.ch/bfs/en/home/statistics/crime-criminal-justice/police.html",
    ),
}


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
    write("observations/ch-switzerland.json", sort_obs(eurostat_observations("CH") + pks_observations(offences, pop, "Schweiz")))
    write("factors/ch-switzerland.json", [residence_factor(accused, pop, "Schweiz")] + ctz_factors("CH", ("convictions",)))

    cantons = sorted({k[1] for k in offences if k[1] != "Schweiz"})
    assert len(cantons) == 26 and {canton_key(c) for c in cantons} == set(CANTONS), cantons
    for name in cantons:
        nuts, names = CANTONS[canton_key(name)]
        rid = canton_id(name)
        # The Eurostat 1 January population must equal STATPOP on 31 December of the year before (checks the NUTS mapping).
        assert population(nuts, 2025) == pop[(name, "Anwesenheitsbewilligung - Total")][2024], name
        if rid == "ch-zurich":
            # The canton is also the Barcelona-city-sized twin (1.6M); the city of Zurich alone has 0.44M.
            r = region(rid, "S", "twin", "ch-switzerland", "CH",
                       ("Cantó de Zuric", "Cantón de Zúrich", "Canton of Zurich"), eurostat_populations(nuts),
                       map=rid, slugs=("canto-de-zuric", "canton-de-zurich", "zurich-canton"))
            write("factors/ch-zurich.json", [residence_factor(accused, pop, name)])
        else:
            r = region(rid, "none", "part", "ch-switzerland", "CH", names, eurostat_populations(nuts))
        write(f"regions/{rid}.json", r)
        write(f"observations/{rid}.json", sort_obs(eurostat_observations(nuts) + pks_observations(offences, pop, name)))

    # Figures from the source catalogue: 5.9 accused per 1,000 Swiss residents and 12.0 per 1,000 foreign residents in 2025.
    f = residence_factor(accused, pop, "Schweiz")
    swiss_rate = (f["numerator"]["total"] - f["numerator"]["count"]) / (f["denominators"][0]["total"] - f["denominators"][0]["count"]) * 1000
    assert round(swiss_rate, 1) == 5.9, swiss_rate
    print("ch: wrote Switzerland and", len(cantons), "cantons")


if __name__ == "__main__":
    main()
