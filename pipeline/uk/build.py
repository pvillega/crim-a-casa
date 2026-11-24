"""Builds the UK files under src/data/ (regions, observations, factors, sources, caveats; all gb-*)
from the raw files in data/uk/. Standard library only. Run from the repository root:

    python3 -I pipeline/uk/build.py

See pipeline/uk/README.md for what each figure is and why.
"""

import csv
import gzip
import json
import os
import re
import sys
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nationalities import classify  # noqa: E402
from sheets import read_ods, read_xlsx  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
RAW = os.path.join(ROOT, "data", "uk")
OUT = os.path.join(ROOT, "src", "data")

# Calendar years built from Home Office financial quarters (Apr-Jun is quarter 1).
YEARS = range(2021, 2026)
# Burglary of a home exists as its own code only from April 2023, so the first full calendar year is 2024.
BUR_YEARS = range(2024, 2026)

# Home Office offence codes for each measure. Rates are per 100,000, except tot (per 1,000).
MEASURES = {
    # Murder, manslaughter, infanticide, corporate manslaughter.
    "hom": {"codes": {"1", "4.1", "4.2", "4.10"}},
    # Robbery of personal and of business property.
    "rob": {"codes": {"34A", "34B"}},
    # Residential burglary of a home, attempted, distraction and aggravated; not sheds or garages
    # in its grounds (28M to 28P, 29C).
    "bur": {"codes": {"28I", "28J", "28K", "28L", "29B"}},
    # Theft from the person, shoplifting, bicycle theft and other theft; not burglary, not vehicle
    # offences, not blackmail.
    "the": {"codes": {"39", "46", "44", "40", "41", "42", "43", "47", "49", "49A"}},
    # Theft or unauthorised taking of a motor vehicle, including aggravated taking; not theft from one.
    "veh": {"codes": {"48", "37.2"}},
    # The Home Office "violence with injury" subgroup.
    "asl": {"subgroup": "Violence with injury"},
    # All police recorded crime (fraud is recorded nationally and is not in these tables).
    "tot": {"all": True},
}
PER = {m: (1000 if m == "tot" else 100000) for m in MEASURES}


def matches(measure, code, subgroup):
    spec = MEASURES[measure]
    if spec.get("all"):
        return True
    if "subgroup" in spec:
        return subgroup == spec["subgroup"]
    return code in spec["codes"]


def kebab(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def write(sub, rid, data):
    path = os.path.join(OUT, sub, f"{rid}.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")


def loc(ca, es=None, en=None):
    return {"ca": ca, "es": es if es is not None else ca, "en": en if en is not None else ca}


# ---------------------------------------------------------------- geography and population

lookup = list(csv.DictReader(open(os.path.join(RAW, "population", "london_borough_itl2_lookup.csv"))))
assert len(lookup) == 33

mye = {}
with open(os.path.join(RAW, "population", "ons_mye_local_authorities_2011_latest.csv")) as f:
    for r in csv.DictReader(f):
        mye[(r["GEOGRAPHY_CODE"], int(r["DATE_NAME"]))] = int(r["OBS_VALUE"])
with open(os.path.join(RAW, "population", "ons_mye_regions_countries_2011_latest.csv")) as f:
    for r in csv.DictReader(f):
        mye[(r["GEOGRAPHY_CODE"], int(r["DATE_NAME"]))] = int(r["OBS_VALUE"])
LONDON, BIRMINGHAM, ENGLAND, WALES = "E12000007", "E08000025", "E92000001", "W92000004"

# ITL2 groups: id, names, tier and role. Twins in src/data/pairs.json are tier S; the rest are context.
GROUPS = {
    "TLI3": ("gb-inner-london-west", loc("Londres interior oest", "Londres interior oeste", "Inner London West"),
             loc("londres-interior-oest", "londres-interior-oeste", "inner-london-west"), "S", "twin"),
    "TLI4": ("gb-inner-london-east", loc("Londres interior est", "Londres interior este", "Inner London East"),
             loc("londres-interior-est", "londres-interior-este", "inner-london-east"), "none", "context"),
    "TLI5": ("gb-outer-london-east-and-north-east",
             loc("Londres exterior est i nord-est", "Londres exterior este y noreste", "Outer London East and North East"),
             loc("londres-exterior-est-i-nord-est", "londres-exterior-este-y-noreste", "outer-london-east-and-north-east"),
             "none", "context"),
    "TLI6": ("gb-outer-london-south", loc("Londres exterior sud", "Londres exterior sur", "Outer London South"),
             loc("londres-exterior-sud", "londres-exterior-sur", "outer-london-south"), "S", "twin"),
    "TLI7": ("gb-outer-london-west-and-north-west",
             loc("Londres exterior oest i nord-oest", "Londres exterior oeste y noroeste", "Outer London West and North West"),
             loc("londres-exterior-oest-i-nord-oest", "londres-exterior-oeste-y-noroeste", "outer-london-west-and-north-west"),
             "none", "context"),
}

boroughs = []  # (region id, name, lad code, ITL2 code, Inner/Outer)
for r in lookup:
    boroughs.append((f"gb-{kebab(r['borough'])}", r["borough"], r["lad_code"], r["itl2_code"], r["inner_outer"]))
borough_by_csp = {name: rid for rid, name, *_ in boroughs}
borough_by_csp["London, City of"] = borough_by_csp.pop("City of London")

# Each aggregate region lists the boroughs it sums, so groups never drift from the lookup.
members = {
    "gb-greater-london": [b[0] for b in boroughs],
    "gb-outer-london": [b[0] for b in boroughs if b[4] == "Outer"],
}
for code, (gid, *_rest) in GROUPS.items():
    members[gid] = [b[0] for b in boroughs if b[3] == code]

pop = defaultdict(dict)  # region id -> year -> residents
for rid, _name, lad, *_ in boroughs:
    for y in range(2021, 2026):
        pop[rid][y] = mye[(lad, y)]
for gid, ids in members.items():
    for y in range(2021, 2026):
        pop[gid][y] = sum(pop[b][y] for b in ids)
for y in range(2021, 2026):
    assert pop["gb-greater-london"][y] == mye[(LONDON, y)], ("London boroughs do not sum to London", y)
    pop["gb-birmingham"][y] = mye[(BIRMINGHAM, y)]
    pop["gb-england-and-wales"][y] = mye[(ENGLAND, y)] + mye[(WALES, y)]

# Police force areas paired with the small Catalan provinces: the force's name in the Home Office tables, its
# names, and the local authorities (April 2023 boundaries) whose mid-year estimates make up its residents.
FORCES = {
    "gb-suffolk": ("Suffolk", loc("Suffolk"), loc("suffolk"),
                   ["E07000200", "E07000244", "E07000202", "E07000203", "E07000245"]),  # Babergh, East Suffolk, Ipswich, Mid Suffolk, West Suffolk
    "gb-dorset": ("Dorset", loc("Dorset"), loc("dorset"),
                  ["E06000059", "E06000058"]),  # Dorset; Bournemouth, Christchurch and Poole
    "gb-cumbria": ("Cumbria", loc("Cúmbria", "Cumbria", "Cumbria"), loc("cumbria"),
                   ["E06000063", "E06000064"]),  # Cumberland; Westmorland and Furness
}
force_region = {force: rid for rid, (force, *_rest) in FORCES.items()}
for rid, (_force, _name, _slug, lads) in FORCES.items():
    for y in range(2021, 2026):
        pop[rid][y] = sum(mye[(lad, y)] for lad in lads)

# ---------------------------------------------------------------- recorded crime

def calendar_year(fy, quarter):
    """Financial year '2024/25' quarter 1-3 is in 2024; quarter 4 (Jan-Mar) is in 2025."""
    start = int(fy[:4])
    return start + 1 if quarter == 4 else start


counts = defaultdict(int)  # (region id, measure, year) -> offences
quarters = defaultdict(set)  # (region id, year) -> quarters seen
unassigned_met = defaultdict(int)  # (measure, year) -> offences the Met could not place in a borough
met_total = defaultdict(int)
force_csp = defaultdict(int)  # (force region id, measure, year) -> offences summed over the force's CSPs
with gzip.open(os.path.join(RAW, "ons-home-office", "ho_prc_csp_quarterly_2020-21_to_2026-27Q1.csv.gz"), "rt") as f:
    for r in csv.DictReader(f):
        force, csp = r["Police Force"], r["CSP Name"]
        if force in force_region:
            # Force areas are counted from the force tables below; their CSP sums only cross-check them.
            y = calendar_year(r["Financial Year"], int(r["Financial Quarter"]))
            if y in YEARS:
                for m in MEASURES:
                    if matches(m, r["Offence Code"], r["Offence Subgroup"]):
                        force_csp[(force_region[force], m, y)] += int(r["Offence Count"] or 0)
            continue
        if force not in ("Metropolitan Police", "London, City of") and csp != "Birmingham":
            continue
        y = calendar_year(r["Financial Year"], int(r["Financial Quarter"]))
        if y not in YEARS:
            continue
        n = int(r["Offence Count"] or 0)
        targets = []
        if csp == "Birmingham":
            targets = ["gb-birmingham"]
        elif csp == "Unassigned Metropolitan Police":
            # Counted in Greater London only: it cannot be placed in a borough or group.
            targets = ["gb-greater-london"]
        else:
            b = borough_by_csp[csp]
            targets = [b] + [g for g, ids in members.items() if b in ids]
        for m in MEASURES:
            if matches(m, r["Offence Code"], r["Offence Subgroup"]):
                for t in targets:
                    counts[(t, m, y)] += n
                if force == "Metropolitan Police":
                    met_total[(m, y)] += n
                    if csp == "Unassigned Metropolitan Police":
                        unassigned_met[(m, y)] += n
        for t in targets:
            quarters[(t, y)].add((r["Financial Year"], r["Financial Quarter"]))

for (t, y), qs in quarters.items():
    assert len(qs) == 4, (t, y, qs)

# Cross-check: Greater London equals the Met plus City of London force totals in the force-level tables.
pfa = defaultdict(int)
with gzip.open(os.path.join(RAW, "ons-home-office", "ho_prc_pfa_quarterly_2012-13_to_2026-27Q1.csv.gz"), "rt") as f:
    for r in csv.DictReader(f):
        force = r["Force Name"]
        if force not in ("Metropolitan Police", "London, City of") and force not in force_region:
            continue
        y = calendar_year(r["Financial Year"], int(r["Financial Quarter"]))
        if y not in YEARS:
            continue
        if force in force_region:
            quarters[(force_region[force], y)].add((r["Financial Year"], r["Financial Quarter"]))
        for m in MEASURES:
            if matches(m, r["Offence Code"], r["Offence Subgroup"]):
                n = int(float(r["Number of Offences"] or 0))
                if force in force_region:
                    counts[(force_region[force], m, y)] += n
                else:
                    pfa[(m, y)] += n
for (t, y), qs in quarters.items():
    assert len(qs) == 4, (t, y, qs)
# Cross-check: each force area equals the sum of its CSPs.
for rid in FORCES:
    for m in MEASURES:
        for y in YEARS:
            a, b = force_csp[(rid, m, y)], counts[(rid, m, y)]
            if a != b:
                print(f"note: {rid} {m} {y}: CSP tables {a}, force tables {b} ({(a - b) / b:+.2%})")
                assert abs(a - b) <= max(5, 0.01 * b), "CSP and force tables disagree by more than 1%"
for m in MEASURES:
    for y in YEARS:
        a, b = counts[("gb-greater-london", m, y)], pfa[(m, y)]
        if a != b:
            print(f"note: Greater London {m} {y}: CSP tables {a}, force tables {b} ({(a - b) / b:+.2%})")
            assert abs(a - b) <= max(5, 0.01 * b), "CSP and force tables disagree by more than 1%"

LATEST = max(YEARS)
unassigned_share = unassigned_met[("tot", LATEST)] / met_total[("tot", LATEST)]
print(f"Unassigned Metropolitan Police, {LATEST}: {unassigned_share:.1%} of all Met recorded crime")
for m in MEASURES:
    print(f"  {m}: {unassigned_met[(m, LATEST)] / max(1, met_total[(m, LATEST)]):.1%}")

# ---------------------------------------------------------------- sources

FETCHED = "2026-11-23"
OGL = "Open Government Licence v3.0"
OGL_ATTR = "Contains public sector information licensed under the Open Government Licence v3.0"
sources = {
    "gb-ho-prc-csp": {
        "publisher": "Home Office",
        "title": "Police recorded crime open data, Community Safety Partnership tables, year ending March 2021 to year ending June 2026",
        "url": "https://www.gov.uk/government/statistical-data-sets/police-recorded-crime-and-outcomes-open-data-tables",
        "licence": OGL,
        "attribution": f"Home Office, police recorded crime. {OGL_ATTR}",
        "family": "gb-police",
        "stage": "recorded",
    },
    "gb-ons-mye": {
        "publisher": "Office for National Statistics",
        "title": "Population estimates for the UK: mid-year estimates, mid-2021 to mid-2025",
        "url": "https://www.nomisweb.co.uk/datasets/pestsyoala",
        "licence": OGL,
        "attribution": f"Office for National Statistics. {OGL_ATTR}",
        "family": "gb-ons-mye",
        "stage": "population",
    },
    "gb-census-2021-passports": {
        "publisher": "Office for National Statistics",
        "title": "Census 2021: Passports held",
        "url": "https://www.nomisweb.co.uk/sources/census_2021_bulk",
        "licence": OGL,
        "attribution": f"Office for National Statistics, Census 2021. {OGL_ATTR}",
        "family": "gb-census",
        "stage": "population",
    },
    "gb-census-2021-birth": {
        "publisher": "Office for National Statistics",
        "title": "Census 2021: Country of birth",
        "url": "https://www.nomisweb.co.uk/sources/census_2021_bulk",
        "licence": OGL,
        "attribution": f"Office for National Statistics, Census 2021. {OGL_ATTR}",
        "family": "gb-census",
        "stage": "population",
    },
    "gb-met-custody-nationality": {
        "publisher": "Metropolitan Police Service",
        "title": "Arrests by nationality: custody records by self-declared nationality, April 2008 to December 2024",
        "url": "https://www.london.gov.uk/who-we-are/what-london-assembly-does/questions-mayor/find-an-answer/arrests-nationality",
        "licence": "Open Government Licence",
        "attribution": f"Metropolitan Police Service, published by the Greater London Authority. {OGL_ATTR}",
        "family": "gb-met-custody",
        "stage": "arrests",
    },
    "gb-moj-omsq": {
        "publisher": "Ministry of Justice",
        "title": "Offender Management Statistics Quarterly: prison population by nationality, 30 September 2026",
        "url": "https://www.gov.uk/government/statistics/offender-management-statistics-quarterly-april-to-june-2026",
        "licence": OGL,
        "attribution": f"Ministry of Justice. {OGL_ATTR}",
        "family": "gb-moj-prison",
        "stage": "prison",
    },
}
for sid, s in sources.items():
    write("sources", sid, {**s, "fetched": FETCHED})

# ---------------------------------------------------------------- regions

def region(rid, tier, role, parent, name, slug, map_id, feature_id):
    write("regions", rid, {
        "id": rid,
        "tier": tier,
        "role": role,
        "parent": parent,
        "country": "GB",
        "name": name,
        "slug": slug,
        "population": [{"year": y, "value": pop[rid][y], "sourceId": "gb-ons-mye"} for y in sorted(pop[rid])],
        "map": map_id,
        "featureId": feature_id,
    })


region("gb-greater-london", "L", "twin", None, loc("Gran Londres", "Gran Londres", "Greater London"),
       loc("gran-londres", "gran-londres", "greater-london"), "gb-greater-london", "gb-greater-london")
region("gb-outer-london", "M", "twin", "gb-greater-london", loc("Londres exterior", "Londres exterior", "Outer London"),
       loc("londres-exterior", "londres-exterior", "outer-london"), "gb-outer-london", None)
for code, (gid, name, slug, tier, role) in GROUPS.items():
    region(gid, tier, role, "gb-greater-london", name, slug, gid, None)
for rid, name, *_ in boroughs:
    if name == "City of London":
        region(rid, "none", "part", "gb-greater-london", loc("City de Londres", "City de Londres", name),
               loc("city-de-londres", "city-de-londres", "city-of-london"), None, rid)
    else:
        region(rid, "none", "part", "gb-greater-london", loc(name), loc(kebab(name)), None, rid)
region("gb-birmingham", "S", "twin", None, loc("Birmingham"), loc("birmingham"), "gb-birmingham", "gb-birmingham")
# Twins of Girona, Lleida and Tarragona provinces, tier none like them. The map stays null until its geometry
# (src/data/geo/<id>.topo.json) is on main: the build draws every twin that names a map.
for rid, (_force, name, slug, _lads) in FORCES.items():
    region(rid, "none", "twin", None, name, slug, None, rid)
# Context for the England and Wales prison figures; it has no map and no recorded-crime observations.
region("gb-england-and-wales", "none", "context", None, loc("Anglaterra i Gal·les", "Inglaterra y Gales", "England and Wales"),
       loc("anglaterra-i-gales", "inglaterra-y-gales", "england-and-wales"), None, None)

# ---------------------------------------------------------------- caveats

pct = round(unassigned_share * 100)
caveats = {
    "gb-one-crime-per-victim": {
        "severity": "info",
        "short": loc(
            "La policia d'Anglaterra i Gal·les compta un delicte per víctima: un fet amb tres víctimes són tres delictes.",
            "La policía de Inglaterra y Gales cuenta un delito por víctima: un hecho con tres víctimas son tres delitos.",
            "Police in England and Wales count one crime per victim: one incident with three victims is three crimes.",
        ),
        "long": loc(
            "Les normes de recompte del Home Office registren en general un delicte per cada víctima. Les fonts espanyoles compten fets coneguts, de manera que els fets amb diverses víctimes pesen més a les xifres angleses.",
            "Las normas de recuento del Home Office registran en general un delito por cada víctima. Las fuentes españolas cuentan hechos conocidos, por lo que los hechos con varias víctimas pesan más en las cifras inglesas.",
            "The Home Office Counting Rules generally record one crime for each victim. Spanish sources count known incidents, so incidents with several victims weigh more in the English figures.",
        ),
        "link": "https://www.gov.uk/government/publications/counting-rules-for-recorded-crime",
    },
    # Named difference for the grade B theft row against es-balance in src/data/comparability.json.
    "gb-es-theft-definition": {
        "severity": "info",
        "short": loc(
            "A Espanya un furt que força un pany o una finestra és robatori amb força; a Anglaterra és furt si no és un robatori en edifici.",
            "En España un hurto que fuerza una cerradura o ventana es robo con fuerza; en Inglaterra es hurto si no es un robo en edificio.",
            "Spain counts a theft that forces a lock or window as robbery with force; England and Wales count it as theft unless it is burglary.",
        ),
        "long": loc(
            "Cap dels dos costats inclou robatoris en domicilis, robatoris de vehicles ni robatoris amb violència. La xifra anglesa suma furts a la persona, a botigues, de bicicletes i altres furts, i deixa fora els furts de dins dels vehicles. Els furts de qualsevol import compten als dos costats.",
            "Ninguno de los dos lados incluye robos en domicilios, sustracciones de vehículos ni robos con violencia. La cifra inglesa suma hurtos a la persona, en tiendas, de bicicletas y otros hurtos, y deja fuera los hurtos del interior de vehículos. Los hurtos de cualquier importe cuentan en los dos lados.",
            "Neither side includes burglary, vehicle theft or robbery. The English figure adds theft from the person, shoplifting, bicycle theft and other theft, and leaves out theft from inside vehicles. Thefts of any value count on both sides.",
        ),
        "link": None,
    },
    "gb-burglary-home-only": {
        "severity": "info",
        "short": loc(
            "Només robatoris en habitatges, amb temptatives; no inclou coberts ni garatges separats de la casa.",
            "Solo robos en viviendas, con tentativas; no incluye cobertizos ni garajes separados de la casa.",
            "Burglary of a home only, attempts included; sheds and garages separate from the house are left out.",
        ),
        "long": loc(
            "Des d'abril de 2023 la policia separa el robatori en un habitatge del robatori en edificis annexos. Per això la sèrie comença el 2024, el primer any natural sencer amb aquesta separació.",
            "Desde abril de 2023 la policía separa el robo en una vivienda del robo en edificios anexos. Por eso la serie empieza en 2024, el primer año natural completo con esa separación.",
            "Since April 2023 police record burglary of a home separately from burglary of outbuildings. The series therefore starts in 2024, the first full calendar year with that split.",
        ),
        "link": None,
    },
    "gb-met-unassigned": {
        "severity": "info",
        "short": loc(
            f"Un {pct}% dels delictes de la Met no té districte assignat; compten per a Londres però no per a les seves parts.",
            f"Un {pct}% de los delitos de la Met no tiene distrito asignado; cuentan para Londres pero no para sus partes.",
            f"About {pct}% of Met crimes have no borough; they count for London as a whole but not for its parts.",
        ),
        "long": loc(
            "La Policia Metropolitana registra alguns delictes sense poder-los situar en un districte. Les xifres dels districtes, de Londres exterior i dels grups de districtes són una mica baixes per aquest motiu.",
            "La Policía Metropolitana registra algunos delitos sin poder situarlos en un distrito. Las cifras de los distritos, de Londres exterior y de los grupos de distritos son algo bajas por ese motivo.",
            "The Metropolitan Police record some crimes without being able to place them in a borough. Figures for boroughs, Outer London and the borough groups are slightly low for that reason.",
        ),
        "link": None,
    },
    "gb-custody-records": {
        "severity": "warn",
        "short": loc(
            "Compta ingressos a calabossos de la Met, no persones; un 11% no té nacionalitat registrada.",
            "Cuenta ingresos en calabozos de la Met, no personas; un 11% no tiene nacionalidad registrada.",
            "Counts Met custody records, not people; 11% have no nationality recorded.",
        ),
        "long": loc(
            "Una persona detinguda dues vegades compta dues vegades. La nacionalitat la declara la persona detinguda. No inclou la Policia de la City de Londres ni les detencions sense pas per calabós.",
            "Una persona detenida dos veces cuenta dos veces. La nacionalidad la declara la persona detenida. No incluye la Policía de la City de Londres ni las detenciones sin paso por calabozo.",
            "A person arrested twice counts twice. Nationality is self-declared. City of London Police and arrests that never reached custody are not included.",
        ),
        "link": "https://www.london.gov.uk/who-we-are/what-london-assembly-does/questions-mayor/find-an-answer/arrests-nationality",
    },
    "gb-prison-snapshot": {
        "severity": "info",
        "short": loc(
            "Població reclusa en un sol dia (30 de setembre), no les entrades de tot un any.",
            "Población reclusa en un solo día (30 de septiembre), no las entradas de todo un año.",
            "Prison population on one day (30 September), not admissions over a year.",
        ),
        "long": loc(
            "Les condemnes llargues pesen més en una foto d'un dia que en el recompte d'entrades. Inclou preventius i presos per motius no penals, com ara la detenció per immigració.",
            "Las condenas largas pesan más en una foto de un día que en el recuento de entradas. Incluye preventivos y presos por motivos no penales, como la detención por extranjería.",
            "Long sentences weigh more in a one-day snapshot than in a count of admissions. It includes remand and non-criminal prisoners, such as immigration detainees.",
        ),
        "link": None,
    },
    "gb-census-passports": {
        "severity": "warn",
        "short": loc(
            "La nacionalitat dels residents surt dels passaports del cens del 2021; qui no en té compta com a britànic.",
            "La nacionalidad de los residentes sale de los pasaportes del censo de 2021; quien no tiene pasaporte cuenta como británico.",
            "Residents' nationality comes from passports held in the 2021 census; people without one count as British.",
        ),
        "long": loc(
            "El Regne Unit no publica la població per nacionalitat després del 2021. Qui té passaport britànic i un altre compta com a britànic. El cens és d'uns anys abans que les detencions o les presons.",
            "El Reino Unido no publica la población por nacionalidad después de 2021. Quien tiene pasaporte británico y otro cuenta como británico. El censo es de varios años antes que las detenciones o las prisiones.",
            "The UK publishes no population by nationality after 2021. People holding a UK and another passport count as British. The census predates the arrest and prison figures by several years.",
        ),
        "link": None,
    },
}
for cid, c in caveats.items():
    for lang, s in c["short"].items():
        assert len(s) <= 140, (cid, lang, len(s))
    write("caveats", cid, c)

# ---------------------------------------------------------------- observations

for rid in ["gb-greater-london", "gb-outer-london", *(g[0] for g in GROUPS.values()), *(b[0] for b in boroughs), "gb-birmingham", *FORCES]:
    rows = []
    for m in MEASURES:
        for y in (BUR_YEARS if m == "bur" else YEARS):
            n = counts[(rid, m, y)]
            p = pop[rid][y]
            cav = []
            if m != "hom":
                cav.append("gb-one-crime-per-victim")
            if m == "bur":
                cav.append("gb-burglary-home-only")
            if rid in ("gb-outer-london", *(g[0] for g in GROUPS.values()), *(b[0] for b in boroughs)):
                cav.append("gb-met-unassigned")
            rows.append({
                "measure": m,
                "period": {"year": y, "kind": "calendar", "end": f"{y}-12-31"},
                "count": n,
                "population": p,
                "rate": round(n / p * PER[m], 2),
                "sourceId": "gb-ho-prc-csp",
                "family": "gb-police",
                "provisional": False,
                "flags": [],
                "caveats": cav,
            })
    write("observations", rid, rows)

# ---------------------------------------------------------------- factors
# Each factors file holds one split per stage: nationals, foreign, the foreign part by continent, and
# by country for the countries the census names. Every entry shares the numerator total and unknown share.

CONTINENTS = ["africa", "americas", "asia", "europe", "oceania", "other"]
# Census continent rows; Europe also holds the United Kingdom, which is subtracted.
CENSUS_CONTINENT = {
    "Africa": "africa",
    "The Americas and the Caribbean": "americas",
    "Middle East and Asia": "asia",
    "Europe": "europe",
    "Antarctica and Oceania": "oceania",
    "British Overseas Territories": "other",  # passports only; the birth table has no such row
}


def census_groups(filename, area):
    """Residents of `area` by group: nationals, foreign, continents, countries. Plus the total."""
    rows = {}
    with open(os.path.join(RAW, "population", filename)) as f:
        for r in csv.reader(f):
            if r[0] == area:
                rows[r[-2]] = int(r[-1])
    total = rows["Total: All usual residents"]
    uk = rows["Europe: United Kingdom"]
    # Passports: people holding no passport are counted with the British, as their nationality is not asked.
    nationals = uk + rows.get("No passport held", 0)
    groups = {"nationals": nationals, "foreign": total - nationals}
    for label, g in CENSUS_CONTINENT.items():
        if label in rows:
            groups[g] = rows[label] - (uk if g == "europe" else 0)
    for label, n in rows.items():
        name = re.sub(r"\s*\(.*\)$", "", label.split(": ")[-1])
        try:
            kind, iso = classify(name)
        except KeyError:
            continue  # "Other ..." and sub-continent rows
        if iso and ": " in label:
            assert iso not in groups or groups[iso] == n, (filename, label)
            groups[iso] = n
    return groups, total


def denominators(area, group):
    out = []
    for filename, basis, sid in [
        ("census2021_ts013_passports_held_detailed_ew_london.csv", "nationality", "gb-census-2021-passports"),
        ("census2021_ts012_country_of_birth_detailed_ew_regions_las.csv", "birth", "gb-census-2021-birth"),
    ]:
        groups, total = census_groups(filename, area)
        if group in groups:
            n = groups[group]
            out.append({"basis": basis, "share": round(n / total, 4), "count": n, "total": total, "year": 2021, "sourceId": sid})
    return out


def split(labels, area, base):
    """`labels` maps each source label to its count. Returns the factor entries of one split."""
    counts = defaultdict(int)
    unknown = 0
    for label, n in labels.items():
        kind, iso = classify(label)
        if kind == "unknown":
            unknown += n
            continue
        counts[kind] += n
        if kind != "nationals":
            counts["foreign"] += n
        if iso:
            counts[(kind, iso)] += n
    total = sum(labels.values())
    assert counts["nationals"] + counts["foreign"] + unknown == total

    passports, _ = census_groups("census2021_ts013_passports_held_detailed_ew_london.csv", area)
    entries = []

    def entry(group, parent, n):
        e = {**base, "group": group}
        if parent:
            e["parent"] = parent
        e["numerator"] = {**base["numerator"], "count": n, "total": total, "unknownShare": round(unknown / total, 4)}
        e["denominators"] = denominators(area, group)
        e["sourceId"], e["caveats"] = base["sourceId"], base["caveats"]
        return e

    entries.append(entry("nationals", None, counts["nationals"]))
    entries.append(entry("foreign", None, counts["foreign"]))
    for c in CONTINENTS:
        entries.append(entry(c, "foreign", counts[c]))
        # Countries only where the census names them, so every country row has residents to compare with.
        isos = sorted((iso for (k, iso) in [key for key in counts if isinstance(key, tuple)] if k == c and iso in passports),
                      key=lambda iso: (-counts[(c, iso)], iso))
        for iso in isos:
            entries.append(entry(iso, c, counts[(c, iso)]))
    return entries, total, counts, unknown


# London: Met custody records by self-declared nationality, 2024.
sheet = read_xlsx(os.path.join(RAW, "offender-victim-characteristics", "met_mq1263_custody_arrests_by_nationality_2008_2024.xlsx"))["Arrests"]
header = sheet[5]
assert header[1] == "Nationality"
col = header.index(2024.0)
custody = defaultdict(int)
for r in sheet[6:]:
    if r and len(r) > col and r[1] and r[col]:
        custody[r[1]] += int(r[col])
base = {
    "stage": "arrests", "year": 2024, "basis": "nationality",
    "numerator": {"unit": "events", "includesNonResidents": True},
    "sourceId": "gb-met-custody-nationality",
    "caveats": ["gb-custody-records", "gb-census-passports", "who-split-not-crimes", "who-visitors-not-separated",
                "who-naturalised-count-as-nationals", "who-not-adjusted"],
}
entries, total, counts, unknown = split(custody, "London", base)
print(f"Met custody 2024: {total} records, {counts['foreign']} foreign ({counts['foreign'] / total:.1%}), "
      f"{unknown} unknown ({unknown / total:.1%}); " + ", ".join(f"{c} {counts[c]}" for c in CONTINENTS))
print(f"  {sum(1 for e in entries if len(e['group']) == 2)} country rows")
write("factors", "gb-greater-london", entries)

# England and Wales: prison population by nationality, 30 September 2026 (Table 1.Q.12).
table = read_ods(os.path.join(RAW, "offender-victim-characteristics", "moj_omsq_prison_population_30sep2026.ods"))["Table_1_Q_12"]
assert table[4][:3] == ["Region", "Nationality", "Male and female"]
MOJ_REGION = {"Africa": "africa", "Asia": "asia", "Middle East": "asia", "Central and South America": "americas",
              "North America": "americas", "West Indies": "americas", "Oceania": "oceania", "Europe": "europe"}
prison = {}
for r in table[5:]:
    if len(r) > 2 and r[1]:
        prison[r[1]] = int(r[2])
        kind, iso = classify(r[1])
        # The MoJ's own regions agree with the census continents, except for British Overseas Territories.
        assert kind in ("unknown", "nationals", "other") or MOJ_REGION[r[0]] == kind, r[:2]
base = {
    "stage": "prison", "year": 2026, "basis": "nationality",
    "numerator": {"unit": "people", "includesNonResidents": True},
    "sourceId": "gb-moj-omsq",
    "caveats": ["gb-prison-snapshot", "gb-census-passports", "who-visitors-not-separated",
                "who-naturalised-count-as-nationals", "who-not-adjusted"],
}
entries, total, counts, unknown = split(prison, "England and Wales", base)
assert total == 87712 and counts["foreign"] == 10217, "does not match Table 1.Q.9"
print(f"Prisons E&W 30 Sep 2026: {total}, foreign {counts['foreign']} ({counts['foreign'] / total:.1%}); "
      + ", ".join(f"{c} {counts[c]}" for c in CONTINENTS))
write("factors", "gb-england-and-wales", entries)
print("wrote", len(boroughs) + 9 + len(FORCES), "regions")
