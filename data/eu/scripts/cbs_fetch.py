# Usage: python3 -I cbs_fetch.py TABLE "FILTER" OUT.csv  -- pages through CBS ODataFeed TypedDataSet and writes CSV.
import sys, json, csv, urllib.request, urllib.parse
table, flt, out = sys.argv[1], sys.argv[2], sys.argv[3]
url = f"https://opendata.cbs.nl/ODataFeed/odata/{table}/TypedDataSet?$format=json"
if flt: url += "&$filter=" + urllib.parse.quote(flt)
rows = []
while url:
    d = json.load(urllib.request.urlopen(url, timeout=120))
    rows += d["value"]; url = d.get("odata.nextLink")
keys = [k for k in rows[0] if k != "ID"]
with open(out, "w", newline="") as f:
    w = csv.writer(f); w.writerow(keys)
    for r in rows: w.writerow([str(r[k]).strip() if r[k] is not None else "" for k in keys])
print(out, len(rows))
