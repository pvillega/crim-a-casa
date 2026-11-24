"""Fetch NYPD complaints by report year, borough, level and offence from NYC Open Data (no key).

data/usa/nyc_nypd_complaints_by_year_boro_offense.csv groups by the date the offence began
(cmplnt_fr_dt). The NYPD's own yearly figures, and the site, count by report date (rpt_dt), so
this table groups the Historic dataset (qgea-i56i) by rpt_dt. The Year-to-Date dataset
(5uac-w243) only holds the current year's reports, so complete years all come from qgea-i56i.

Run from the repository root: python3 -I pipeline/us/fetch_nypd.py
"""

import csv
import json
import pathlib
import urllib.parse
import urllib.request

FIRST, LAST = 2020, 2025
OUT = pathlib.Path(__file__).with_name("nyc_nypd_complaints_by_report_year_boro_offense.csv")

query = {
    "$select": "date_extract_y(rpt_dt) as year,boro_nm,law_cat_cd,ofns_desc,count(*) as n",
    "$where": f"rpt_dt between '{FIRST}-01-01T00:00:00' and '{LAST}-12-31T23:59:59'",
    "$group": "year,boro_nm,law_cat_cd,ofns_desc",
    "$limit": "50000",
}
url = "https://data.cityofnewyork.us/resource/qgea-i56i.json?" + urllib.parse.urlencode(query)
with urllib.request.urlopen(url, timeout=120) as response:
    rows = json.load(response)

out = sorted(
    (int(r["year"]), r.get("boro_nm", "(null)"), r.get("law_cat_cd", "(null)"), r.get("ofns_desc", "(null)"), int(r["n"]))
    for r in rows
)
with OUT.open("w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["year", "boro", "law_cat", "offense", "complaints"])
    w.writerows(out)
print(f"{OUT}: {len(out)} rows")
