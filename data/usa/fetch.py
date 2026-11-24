"""Rebuild the small aggregate CSVs in data/usa/ from free US sources.

Run from the repository root:  python3 -I data/usa/fetch.py
Needs only the Python standard library and internet access. No API keys.
Raw incident files are aggregated in memory or in a temp dir; only aggregates are written.
"""

import csv
import io
import json
import os
import tempfile
import urllib.parse
import urllib.request
from collections import Counter

OUT = os.path.dirname(os.path.abspath(__file__))


class StripDefaultPort(urllib.request.HTTPRedirectHandler):
    # Phoenix redirects to a signed S3 URL with an explicit ":443"; Python would send it in the Host
    # header, which breaks the signature (403). curl drops the default port, so do the same.
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return super().redirect_request(req, fp, code, msg, headers, newurl.replace(":443/", "/", 1))


def get(url, timeout=600):
    req = urllib.request.Request(url, headers={"User-Agent": "unsafe-or-not research"})
    with urllib.request.build_opener(StripDefaultPort).open(req, timeout=timeout) as r:
        return r.read()


def write(name, header, rows):
    with open(os.path.join(OUT, name), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(sorted(rows))
    print(name, len(rows), "rows")


def soql(domain, dataset, select, group, where=None):
    """Socrata group-by query, paged."""
    rows, offset = [], 0
    while True:
        q = {"$select": select, "$group": group, "$order": group, "$limit": 50000, "$offset": offset}
        if where:
            q["$where"] = where
        page = json.loads(get(f"https://{domain}/resource/{dataset}.json?" + urllib.parse.urlencode(q)))
        rows += page
        if len(page) < 50000:
            return rows
        offset += 50000


def socrata_table(name, domain, dataset, cols, where=None, prefix=None):
    """cols: list of (output_name, soql_expression)."""
    select = ", ".join(f"{expr} AS {out}" for out, expr in cols) + ", count(*) AS n"
    group = ", ".join(out for out, _ in cols)
    data = soql(domain, dataset, select, group, where)
    rows = [([prefix] if prefix else []) + [d.get(out, "") for out, _ in cols] + [int(d["n"])] for d in data]
    return rows


# --- NYC: NYPD complaints (felony, misdemeanor, violation) -------------------------
nyc_cols = [("year", "date_extract_y(cmplnt_fr_dt)"), ("boro", "boro_nm"), ("law_cat", "law_cat_cd"), ("offense", "ofns_desc")]
rows = socrata_table("", "data.cityofnewyork.us", "qgea-i56i", nyc_cols, "cmplnt_fr_dt >= '2006-01-01'", "historic")
rows += socrata_table("", "data.cityofnewyork.us", "5uac-w243", nyc_cols, "cmplnt_fr_dt >= '2006-01-01'", "ytd")
write("nyc_nypd_complaints_by_year_boro_offense.csv", ["dataset", "year", "boro", "law_cat", "offense", "complaints"], rows)

# --- Chicago: CPD incidents with FBI code ------------------------------------------
rows = socrata_table("", "data.cityofchicago.org", "ijzp-q8t2", [("year", "year"), ("primary_type", "primary_type"), ("fbi_code", "fbi_code")])
write("chicago_crimes_by_year_type.csv", ["year", "primary_type", "fbi_code", "incidents"], rows)

# --- Los Angeles: legacy UCR-coded datasets and the NIBRS dataset (Mar 2024 on) -----
la_cols = [("year", "date_extract_y(date_occ)"), ("part_1_2", "part_1_2"), ("crm_cd_desc", "crm_cd_desc")]
rows = socrata_table("", "data.lacity.org", "63jg-8b9z", la_cols, None, "2010-2019")
rows += socrata_table("", "data.lacity.org", "2nrs-mtv8", la_cols, None, "2020-2024")
write("la_lapd_crimes_by_year_type_legacy.csv", ["dataset", "year", "part_1_2", "crm_cd_desc", "crimes"], rows)
rows = socrata_table("", "data.lacity.org", "k7nn-b2ep",
                     [("year", "date_extract_y(date_occ)"), ("crime_against", "crime_against"), ("nibr_code", "nibr_code")])
write("la_lapd_nibrs_offenses_by_year.csv", ["year", "crime_against", "nibr_code", "offenses"], rows)

# --- San Francisco: SFPD incident reports -------------------------------------------
rows = socrata_table("", "data.sf.gov", "tmnf-yvry", [("year", "date_extract_y(date)"), ("category", "category")], None, "2003-2018")
rows += socrata_table("", "data.sf.gov", "wg3w-h783", [("year", "incident_year"), ("category", "incident_category")], None, "2018-present")
write("sf_sfpd_incidents_by_year_category.csv", ["dataset", "year", "category", "incidents"], rows)

# --- Philadelphia: PPD incidents (Carto SQL API) ------------------------------------
sql = ("SELECT extract(year from dispatch_date_time)::int AS year, ucr_general, text_general_code, count(*) AS n "
       "FROM incidents_part1_part2 GROUP BY 1,2,3")
data = json.loads(get("https://phl.carto.com/api/v2/sql?q=" + urllib.parse.quote(sql)))["rows"]
write("philadelphia_incidents_by_year_ucr.csv", ["year", "ucr_general", "text_general_code", "incidents"],
      [[d["year"] or 0, d["ucr_general"] or "", d["text_general_code"] or "", d["n"]] for d in data])

# --- Houston: HPD NIBRS yearly CSVs (about 35 MB each, aggregated then discarded) ----
counts = Counter()
for y in range(2019, 2027):
    url = f"https://www.houstontx.gov/sites/default/files/migrated/police/cs/xls/NIBRSPublicView{y}.csv"
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "f.csv")
        with open(path, "wb") as f:
            f.write(get(url))
        with open(path, newline="", encoding="utf-8-sig", errors="replace") as f:
            for raw in csv.DictReader(f):
                # Column names differ by year ("RMSOccurrenceDate" vs "Occurrence Date"); dates are m/d/yyyy or yyyy-mm-dd.
                r = {k.replace(" ", "").replace("RMS", "").lower(): v for k, v in raw.items() if k}
                d = r["occurrencedate"]
                year = d[:4] if "-" in d else d.split("/")[-1][:4]
                counts[(y, year, r["nibrsclass"], r["nibrsdescription"])] += int(r["offensecount"] or 1)
write("houston_hpd_nibrs_by_year.csv", ["file_year", "occurrence_year", "nibrs_class", "nibrs_description", "offenses"],
      [list(k) + [v] for k, v in counts.items()])


def csv_counts(url, key):
    """Download a big CSV to a temp dir and count rows by key(row)."""
    c = Counter()
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "f.csv")
        with open(path, "wb") as f:
            f.write(get(url))
        with open(path, newline="", encoding="utf-8-sig", errors="replace") as f:
            for r in csv.DictReader(f):
                c[key(r)] += 1
    return [list(k) + [v] for k, v in c.items()]


# --- Phoenix: PPD crime data (UCR category, Nov 2015 on, about 75 MB) -----------------
# Dates are "mm/dd/yyyy  hh:mm" or "m/d/yyyy  h:mm:ssPM"; use OCCURRED TO when OCCURRED ON is blank.
write("phoenix_ppd_crimes_by_year_ucr.csv", ["year", "ucr_crime_category", "crimes"], csv_counts(
    "https://www.phoenixopendata.com/dataset/cc08aace-9ca9-467f-b6c1-f0879ab1a358/resource/"
    "0ce3411a-2fc6-4302-a33f-167f68608a20/download/crime-data_crime-data_crimestat.csv",
    lambda r: ((r["OCCURRED ON"] or r["OCCURRED TO"] or "//").split("/")[2][:4], r["UCR CRIME CATEGORY"])))

# --- San Antonio: SAPD NIBRS offenses (rolling window, 2023 on, about 11 MB) ----------
write("san_antonio_sapd_offenses_by_year_nibrs.csv", ["year", "nibrs_crime_against", "nibrs_group", "nibrs_code_name", "offenses"],
      csv_counts("https://data.sanantonio.gov/dataset/04991fd6-25aa-47ed-946c-4ea204ab3558/resource/"
                 "f36bb931-8fb4-481c-83d9-a3589108bb20/download/pubsafedash_offenses.csv",
                 lambda r: (r["Report_Date"][:4], r["NIBRS_Crime_Against"], r["NIBRS_Group"], r["NIBRS_Code_Name"])))

# --- San Diego: SDPD NIBRS offenses, yearly CSVs (one row per countable offense, 2020 on) ----
rows = []
for y in range(2020, 2027):
    rows += csv_counts(f"https://seshat.datasd.org/police_nibrs/pd_nibrs_{y}_datasd.csv",
                       lambda r: (r["year"], r["crime_against"], r["ibr_offense"], r["ibr_offense_description"],
                                  r["violent_crime"], r["property_crime"]))
write("san_diego_sdpd_nibrs_offenses_by_year.csv",
      ["year", "crime_against", "ibr_offense", "ibr_offense_description", "fbi_violent", "fbi_property", "offenses"], rows)

# --- Dallas: DPD Police Incidents (one row per offense and victim; sex offenses withheld) ----
write("dallas_dpd_incidents_by_year_nibrs.csv",
      ["year", "nibrs_crimeagainst", "nibrs_code", "nibrs_crime", "rows"],
      socrata_table("", "www.dallasopendata.com", "qv6i-rri7",
                    [("year", "year1"), ("nibrs_crimeagainst", "nibrs_crimeagainst"), ("nibrs_code", "nibrs_code"),
                     ("nibrs_crime", "nibrs_crime")], "year1 >= '2014'"))

# --- Real-Time Crime Index: standardized monthly FBI Part I counts -----------------
keep = {"New York City,NY", "Chicago,IL", "Los Angeles,CA", "Houston,TX", "Philadelphia,PA", "San Francisco,CA",
        "Phoenix,AZ", "San Antonio,TX", "San Diego,CA", "Dallas,TX", "Full Sample,Nationwide", "Agencies of 1M+,Nationwide"}
text = get("https://raw.githubusercontent.com/AH-Datalytics/rtci/main/docs/app_data/final_sample.csv").decode()
reader = csv.DictReader(io.StringIO(text))
cols = ["Year", "Month", "Agency", "State", "Murder", "Rape", "Robbery", "Aggravated Assault", "Burglary", "Theft",
        "Motor Vehicle Theft", "Violent Crime", "Property Crime", "FBI.Population.Covered", "Source.Type", "Source.Link"]
rows = [[r[c] for c in cols] for r in reader if r["Agency_State"].replace(", ", ",") in keep]
rows.sort(key=lambda r: (r[2], int(r[0]), int(r[1])))
with open(os.path.join(OUT, "rtci_big_cities_monthly.csv"), "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(cols)
    w.writerows(rows)
print("rtci_big_cities_monthly.csv", len(rows), "rows")

# --- Census population estimates (Vintage 2025) ------------------------------------
base = "https://www2.census.gov/programs-surveys/popest/datasets/2020-2025"
years = [f"POPESTIMATE{y}" for y in range(2020, 2026)]
pop = []
places = {("36", "51000"), ("17", "14000"), ("06", "44000"), ("48", "35000"), ("42", "60000"), ("06", "67000"),
          ("04", "55000"), ("48", "65000"), ("06", "66000"), ("48", "19000")}
for r in csv.DictReader(io.StringIO(get(f"{base}/cities/totals/sub-est2025.csv").decode("latin-1"))):
    if r["SUMLEV"] == "162" and (r["STATE"], r["PLACE"]) in places:
        pop.append(["city", r["NAME"] + ", " + r["STNAME"]] + [r[y] for y in years])
boroughs = {"005": "Bronx", "047": "Brooklyn (Kings)", "061": "Manhattan (New York)", "081": "Queens", "085": "Staten Island (Richmond)"}
for r in csv.DictReader(io.StringIO(get(f"{base}/counties/totals/co-est2025-alldata.csv").decode("latin-1"))):
    if r["STATE"] == "36" and r["COUNTY"] in boroughs:
        pop.append(["nyc_borough", boroughs[r["COUNTY"]]] + [r[y] for y in years])
    if r["SUMLEV"] == "040" and r["STNAME"] in {"New York", "Illinois", "California", "Texas", "Pennsylvania", "Arizona"}:
        pop.append(["state", r["STNAME"]] + [r[y] for y in years])
metros = {"35620", "16980", "31080", "26420", "37980", "41860", "38060", "41700", "41740", "19100"}
for r in csv.DictReader(io.StringIO(get(f"{base}/metro/totals/cbsa-est2025-alldata.csv").decode("latin-1"))):
    if r["CBSA"] in metros and r["LSAD"] == "Metropolitan Statistical Area":
        pop.append(["metro_msa", r["NAME"]] + [r[y] for y in years])
write("census_population_2020_2025.csv", ["level", "name"] + [y.replace("POPESTIMATE", "pop_") for y in years], pop)
