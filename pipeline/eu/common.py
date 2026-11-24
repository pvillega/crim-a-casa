"""Shared readers and writers for the WP4 pipelines (pipeline/eu and pipeline/ch).

Standard library only. Paths are relative to the repository root, found from this file.
"""
import csv
import gzip
import json
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EUROSTAT = ROOT / "data/eu/eurostat"
DATA = ROOT / "src/data"
FETCHED = "2026-11-23"
FIRST_YEAR = 2015

# Site measure -> Eurostat ICCS code (crim_gen_reg and crim_off_cat). No Eurostat row for "tot".
ICCS = {
    "hom": "ICCS0101",
    "asl": "ICCS02011",
    "rob": "ICCS0401",
    "bur": "ICCS05012",
    "the": "ICCS0502",
    "veh": "ICCS050211",
}
MEASURE_ORDER = ["hom", "rob", "bur", "the", "veh", "asl", "tot"]

# Shared ids that other packages (WP1, WP11, WP13) rely on; see pipeline/eu/README.md.
EUROSTAT_FAMILY = "eurostat"
SRC_GEN_REG = "eurostat-crim-gen-reg"
SRC_OFF_CAT = "eurostat-crim-off-cat"
SRC_POP = "eurostat-demo-r-pjanaggr3"
CAVEAT_THEFT_ES = "eurostat-theft-spain"
CAVEAT_ROBBERY_ES = "eurostat-robbery-spain"
CAVEAT_ASSAULT_CZ = "eurostat-assault-czechia"

# What a country sends, applied to every one of its regions. Assault (ICCS 02011) is serious plus minor assault, but in
# Czechia an injury that does not hamper daily life for about a week is a misdemeanour, not a crime, so its count equals
# its serious assault (4,253 both in 2024). Germany sent serious assault only up to 2019 and all assault from 2023
# (154,541 serious of 612,865), with no Eurostat b flag.
NOT_COMPARABLE = {("CZ", "asl"): CAVEAT_ASSAULT_CZ}
SERIES_BREAKS = {("DE", "asl"): 2023}


def read_tsv(name):
    """Eurostat bulk TSV -> {key tuple: {year: (value, flags)}}. Missing (':') cells are left out."""
    out = {}
    with gzip.open(EUROSTAT / f"{name}.tsv.gz", "rt", encoding="utf-8") as f:
        header = f.readline().rstrip("\r\n").split("\t")
        years = [int(h.strip()) for h in header[1:]]
        for line in f:
            cells = line.rstrip("\r\n").split("\t")
            key = tuple(cells[0].split(","))
            row = {}
            for y, cell in zip(years, cells[1:]):
                parts = cell.strip().split(" ")
                if parts[0] == ":":
                    continue
                row[y] = (float(parts[0]), parts[1] if len(parts) > 1 else "")
            out[key] = row
    return out


_cache = {}


def table(name):
    if name not in _cache:
        _cache[name] = read_tsv(name)
    return _cache[name]


def population(geo, year):
    """Population on 1 January of `year` (demo_r_pjanaggr3, NUTS 0-3)."""
    cell = table("demo_r_pjanaggr3").get(("A", "NR", "T", "TOTAL", geo), {}).get(year)
    return int(cell[0]) if cell else None


def eurostat_flags(letters):
    flags = []
    if "b" in letters:
        flags.append("series-break")
    if "e" in letters:
        flags.append("estimated")
    return flags


def eurostat_observations(geo, extra=None):
    """Observations for one NUTS code from crim_gen_reg, falling back to crim_off_cat (countries only).

    `extra(measure, observation)` may add flags or caveats, such as the Spanish theft flag.
    """
    gen, cat = table("crim_gen_reg"), table("crim_off_cat")
    obs = []
    for measure, iccs in ICCS.items():
        counts, rates, source = gen.get(("A", "NR", iccs, geo)), gen.get(("A", "P_HTHAB", iccs, geo)), SRC_GEN_REG
        if not counts and len(geo) == 2:
            counts, rates, source = cat.get(("A", iccs, "NR", geo)), cat.get(("A", iccs, "P_HTHAB", geo)), SRC_OFF_CAT
        for year, (count, letters) in sorted((counts or {}).items()):
            if year < FIRST_YEAR:
                continue
            pop = population(geo, year)
            rate_cell = (rates or {}).get(year)
            if rate_cell:
                rate = rate_cell[0]
            elif pop:
                rate = count / pop * 100000
            else:
                continue
            o = observation(measure, year, int(count), pop, rate, source, EUROSTAT_FAMILY,
                            provisional="p" in letters, flags=eurostat_flags(letters))
            if SERIES_BREAKS.get((geo[:2], measure)) == year and "series-break" not in o["flags"]:
                o["flags"].append("series-break")
            if (geo[:2], measure) in NOT_COMPARABLE:
                o["flags"].append("not-comparable")
                o["caveats"].append(NOT_COMPARABLE[(geo[:2], measure)])
            if extra:
                extra(measure, o)
            obs.append(o)
    return sort_obs(obs)


SRC_CTZ = {"arrests": "eurostat-crim-just-ctz-suspects", "convictions": "eurostat-crim-just-ctz-convicted"}
LEG_STAT = {"arrests": "PER_SUSP", "convictions": "PER_CNV"}
SRC_MIGR = "eurostat-migr-pop1ctz"


def denominator(basis, count, total, year, source):
    return {"basis": basis, "share": round(count / total, 4), "count": count, "total": total, "year": year, "sourceId": source}


def factor(stage, year, basis, group, count, total, unit, source, caveats, denominators=(), parent=None, measure=None,
           unknown=0, non_residents=True, rates=None):
    """One factor entry. Entries with the same stage, year, basis, measure and unit form one split (one total)."""
    f = {"stage": stage, "year": year, "basis": basis, "group": group}
    if parent:
        f["parent"] = parent
    if measure:
        f["measure"] = measure
    f["numerator"] = {"count": count, "total": total, "unit": unit, "unknownShare": round(unknown / total, 4),
                      "includesNonResidents": non_residents}
    f["denominators"] = list(denominators)
    if rates:
        f["rates"] = rates
    f["sourceId"] = source
    f["caveats"] = list(caveats)
    return f


def ctz_factors(geo, stages=("arrests", "convictions")):
    """Nationals and foreign citizens among suspects or convicted persons (crim_just_ctz), latest year with residents.

    Residents by citizenship on 1 January of the same year (migr_pop1ctz). Eurostat's own P_HTHAB rates divide
    by the whole population, so they are not used.
    """
    just, migr = table("crim_just_ctz"), table("migr_pop1ctz_totals")
    pop = lambda c: migr.get(("A", c, "TOTAL", "NR", "T", geo), {})
    out = []
    for stage in stages:
        get = lambda c: just.get(("A", LEG_STAT[stage], c, "NR", geo), {})
        tot, nat, fgn = get("TOTAL"), get("NAT"), get("FOR")
        years = [y for y in tot if y in nat and y in fgn and all(y in pop(c) for c in ("TOTAL", "NAT", "EU27_2020_FOR", "NEU27_2020_FOR"))]
        if not years:
            continue
        y = max(years)
        total, nationals, foreign = int(tot[y][0]), int(nat[y][0]), int(fgn[y][0])
        residents = int(pop("TOTAL")[y][0])
        res_nat = int(pop("NAT")[y][0])
        res_for = sum(int(pop(c)[y][0]) for c in ("EU27_2020_FOR", "NEU27_2020_FOR", "STLS") if y in pop(c))
        unknown = max(0, total - nationals - foreign)
        caveats = ["eurostat-justice-counting", "who-not-adjusted"]
        out.append(factor(stage, y, "nationality", "nationals", nationals, total, "people", SRC_CTZ[stage], caveats,
                          [denominator("nationality", res_nat, residents, y, SRC_MIGR)], unknown=unknown))
        out.append(factor(stage, y, "nationality", "foreign", foreign, total, "people", SRC_CTZ[stage], caveats,
                          [denominator("nationality", res_for, residents, y, SRC_MIGR)], unknown=unknown))
    return out


def observation(measure, year, count, population, rate, source, family, provisional=False, flags=None, caveats=None):
    return {
        "measure": measure,
        "period": {"year": year, "kind": "calendar", "end": f"{year}-12-31"},
        "count": count,
        "population": population,
        "rate": round(rate, 2),
        "sourceId": source,
        "family": family,
        "provisional": provisional,
        "flags": flags or [],
        "caveats": caveats or [],
    }


def sort_obs(obs):
    return sorted(obs, key=lambda o: (MEASURE_ORDER.index(o["measure"]), o["family"], o["period"]["year"]))


def slugify(text):
    s = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    out, dash = [], False
    for ch in s:
        if ch.isalnum():
            out.append(ch)
            dash = False
        elif not dash and out:
            out.append("-")
            dash = True
    return "".join(out).strip("-")


def region(id, tier, role, parent, country, names, populations, map=None, slugs=None):
    """names: (ca, es, en). Slugs default to the slugified names."""
    ca, es, en = names
    slugs = slugs or (slugify(ca), slugify(es), slugify(en))
    return {
        "id": id,
        "tier": tier,
        "role": role,
        "parent": parent,
        "country": country,
        "name": {"ca": ca, "es": es, "en": en},
        "slug": {"ca": slugs[0], "es": slugs[1], "en": slugs[2]},
        "population": populations,
        "map": map,
        "featureId": id,
    }


def own_map(id):
    """A twin draws its own map, named only once its geometry exists (src/data/geo/geo.test.ts requires the file)."""
    return id if (DATA / "geo" / f"{id}.topo.json").exists() else None


def eurostat_populations(geo, years=(2024, 2025)):
    return [{"year": y, "value": population(geo, y), "sourceId": SRC_POP} for y in years if population(geo, y)]


def write(rel, value):
    path = DATA / rel if not rel.startswith("pipeline/") else ROOT / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def caveat(severity, short, long, link=None):
    for lang, text in short.items():
        assert len(text) <= 140, f"caveat short.{lang} is {len(text)} characters: {text}"
    return {"severity": severity, "short": short, "long": long, "link": link}


def source(publisher, title, url, licence, attribution, family, stage):
    return {
        "publisher": publisher,
        "title": title,
        "url": url,
        "licence": licence,
        "attribution": attribution,
        "fetched": FETCHED,
        "family": family,
        "stage": stage,
    }


def read_csv(path, **kw):
    with open(path, encoding="utf-8-sig", newline="") as f:
        return list(csv.reader(f, **kw))
