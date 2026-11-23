"""Rebuild the demographic tables in data/usa/: offender and victim age/sex/race from city portals,
Texas DPS criminal noncitizen summary, and matching ACS population tables (nativity, race, age/sex).

Run from the repository root:  python3 -I data/usa/fetch_demographics.py
Standard library only, no API keys.
"""

import csv
import io
import json
import os
import re
import urllib.parse
import urllib.request

OUT = os.path.dirname(os.path.abspath(__file__))


def get(url, timeout=600):
    req = urllib.request.Request(url, headers={"User-Agent": "unsafe-or-not research"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def write(name, header, rows):
    with open(os.path.join(OUT, name), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(rows)
    print(name, len(rows), "rows")


def socrata(domain, dataset, cols, where=None):
    select = ", ".join(f"{expr} AS {out}" for out, expr in cols) + ", count(*) AS n"
    group = ", ".join(out for out, _ in cols)
    rows, offset = [], 0
    while True:
        q = {"$select": select, "$group": group, "$order": group, "$limit": 50000, "$offset": offset}
        if where:
            q["$where"] = where
        page = json.loads(get(f"https://{domain}/resource/{dataset}.json?" + urllib.parse.urlencode(q)))
        rows += [[d.get(out, "") for out, _ in cols] + [int(d["n"])] for d in page]
        if len(page) < 50000:
            return rows
        offset += 50000


# --- NYC arrests: perpetrator age group, sex, race by year and borough ---------------
cols = [("year", "date_extract_y(arrest_date)"), ("boro", "arrest_boro"), ("law_cat", "law_cat_cd"),
        ("age_group", "age_group"), ("sex", "perp_sex"), ("race", "perp_race")]
rows = socrata("data.cityofnewyork.us", "8h9b-rp9u", cols, "arrest_date >= '2015-01-01'")
rows += socrata("data.cityofnewyork.us", "uip8-fykc", cols)
write("nyc_nypd_arrests_by_year_boro_demographics.csv", [c for c, _ in cols] + ["arrests"], rows)

# --- NYC complaints: suspect and victim age group, sex, race (seven major felonies) ----
seven = ("'MURDER & NON-NEGL. MANSLAUGHTER','RAPE','ROBBERY','FELONY ASSAULT','BURGLARY',"
         "'GRAND LARCENY','GRAND LARCENY OF MOTOR VEHICLE'")
rows = []
for role in ("susp", "vic"):
    cols = [("year", "date_extract_y(cmplnt_fr_dt)"), ("offense", "ofns_desc"),
            ("age_group", f"{role}_age_group"), ("sex", f"{role}_sex"), ("race", f"{role}_race")]
    for ds in ("qgea-i56i", "5uac-w243"):
        where = f"cmplnt_fr_dt >= '2015-01-01' AND ofns_desc IN ({seven})"
        rows += [["suspect" if role == "susp" else "victim"] + r for r in socrata("data.cityofnewyork.us", ds, cols, where)]
write("nyc_nypd_major_felony_suspects_victims_demographics.csv",
      ["role", "year", "offense", "age_group", "sex", "race", "complaints"], rows)

# --- Chicago: victims of homicides and non-fatal shootings ---------------------------
cols = [("year", "date_extract_y(date)"), ("victimization", "victimization_primary"), ("age", "age"), ("sex", "sex"), ("race", "race")]
write("chicago_homicide_shooting_victims_demographics.csv", [c for c, _ in cols] + ["victims"],
      socrata("data.cityofchicago.org", "gumc-mgzr", cols))

# --- Texas DPS: criminal illegal noncitizen summary (parsed from the web page) ---------
page = get("https://www.dps.texas.gov/section/crime-records/texas-criminal-illegal-noncitizen-data").decode("utf-8", "replace")
text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>|&nbsp;", " ", page))
asof = re.search(r"between June 1, 2011,? and ([A-Z][a-z]+ \d+, \d{4})", text).group(1)
rows = []
# Four paragraphs in page order: (Secure Communities, TDCJ) x (2011-to-date window, entire criminal history).
paras = re.findall(r"charged with more than ([\d,]+) criminal offenses which included arrests for (.*?)\. .*?"
                   r"resulted in over ([\d,]+) convictions including (.*?)\.", text)
labels = [("secure_communities", "since_2011"), ("tdcj_prison", "since_2011"),
          ("secure_communities", "entire_history"), ("tdcj_prison", "entire_history")]
for (group, window), (charges, charge_list, convictions, conv_list) in zip(labels, paras):
    rows.append([asof, group, window, "charges", "all offenses", charges.replace(",", "")])
    rows.append([asof, group, window, "convictions", "all offenses", convictions.replace(",", "")])
    for kind, lst in (("charges", charge_list), ("convictions", conv_list)):
        for n, what in re.findall(r"([\d,]+) ([a-z ]+?) (?:charges|convictions)", lst):
            rows.append([asof, group, window, kind, what.strip(), n.replace(",", "")])
assert len(paras) == 4, f"Texas DPS page layout changed: found {len(paras)} paragraphs"
write("texas_dps_criminal_illegal_noncitizens_summary.csv",
      ["data_through", "identified_by", "window", "measure", "offense", "count"], rows)

# --- ACS 1-year 2025: nativity/citizenship, race/Hispanic origin, sex by age -----------
geos = {
    "1600000US3651000": "New York city, NY", "1600000US1714000": "Chicago city, IL", "1600000US0644000": "Los Angeles city, CA",
    "1600000US4835000": "Houston city, TX", "1600000US4260000": "Philadelphia city, PA", "1600000US0667000": "San Francisco city, CA",
    "1600000US0455000": "Phoenix city, AZ", "1600000US4865000": "San Antonio city, TX", "1600000US0666000": "San Diego city, CA",
    "1600000US4819000": "Dallas city, TX",
    "0500000US36005": "Bronx County (Bronx), NY", "0500000US36047": "Kings County (Brooklyn), NY",
    "0500000US36061": "New York County (Manhattan), NY", "0500000US36081": "Queens County, NY",
    "0500000US36085": "Richmond County (Staten Island), NY",
    "0400000US36": "New York", "0400000US17": "Illinois", "0400000US06": "California", "0400000US48": "Texas",
    "0400000US42": "Pennsylvania", "0400000US04": "Arizona", "0100000US": "United States",
}
ages = ["Under 5", "5-9", "10-14", "15-17", "18-19", "20", "21", "22-24", "25-29", "30-34", "35-39", "40-44", "45-49",
        "50-54", "55-59", "60-61", "62-64", "65-66", "67-69", "70-74", "75-79", "80-84", "85+"]
labels = {
    "B05001": {1: "Total", 2: "US citizen, born in the US", 3: "US citizen, born in Puerto Rico or US Island Areas",
               4: "US citizen, born abroad of American parent(s)", 5: "US citizen by naturalization", 6: "Not a US citizen"},
    "B03002": {1: "Total", 2: "Not Hispanic or Latino", 3: "Not Hispanic: White alone", 4: "Not Hispanic: Black alone",
               5: "Not Hispanic: American Indian and Alaska Native alone", 6: "Not Hispanic: Asian alone",
               7: "Not Hispanic: Native Hawaiian and Pacific Islander alone", 8: "Not Hispanic: Some other race alone",
               9: "Not Hispanic: Two or more races", 12: "Hispanic or Latino (any race)"},
    "B01001": {1: "Total", 2: "Male", 26: "Female", **{3 + i: f"Male: {a}" for i, a in enumerate(ages)},
               **{27 + i: f"Female: {a}" for i, a in enumerate(ages)}},
}
rows = []
for table, labs in labels.items():
    url = f"https://www2.census.gov/programs-surveys/acs/summary_file/2025/table-based-SF/data/1YRData/acsdt1y2025-{table.lower()}.dat"
    for r in csv.DictReader(io.StringIO(get(url).decode("latin-1")), delimiter="|"):
        if r["GEO_ID"] in geos:
            for i, lab in labs.items():
                rows.append([r["GEO_ID"], geos[r["GEO_ID"]], table, f"{table}_{i:03d}", lab,
                             r[f"{table}_E{i:03d}"], r[f"{table}_M{i:03d}"]])
write("acs2025_1yr_nativity_race_agesex.csv", ["geo_id", "name", "table", "variable", "label", "estimate", "moe"], rows)
