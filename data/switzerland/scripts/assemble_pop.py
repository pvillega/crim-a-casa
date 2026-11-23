# Combine per-year BFS STATPOP extracts from /tmp/pop into the stored CSVs (run with python3 -I).
import csv, glob, os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "bfs") + "/"
for prefix, name in [
    ("permit", "statpop_population_by_canton_permit_type_2010-2025.csv"),
    ("nat", "statpop_permanent_population_switzerland_by_nationality_detail_2010-2025.csv"),
    ("age", "statpop_permanent_population_CH_ZH_swiss_vs_total_by_sex_age_2010-2025.csv"),
]:
    files = sorted(glob.glob(f"/tmp/pop/{prefix}_*.csv"))
    header, rows = None, []
    for f in files:
        r = list(csv.reader(open(f)))
        if not r or r[0][0] != "Jahr":
            continue
        if header is None:
            header = r[0]
        assert r[0] == header, f
        rows += r[1:]
    years = sorted({row[0] for row in rows})
    with open(OUT + name, "w", newline="") as o:
        w = csv.writer(o)
        w.writerow(header)
        w.writerows(sorted(rows, key=lambda x: x[0]))
    print(name, len(rows), years[0], years[-1], len(years))
