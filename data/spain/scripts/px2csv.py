"""Convert a PC-Axis file to a long ';'-separated CSV and check that the cell count is complete.

Usage: python3 -I px2csv.py in.px out.csv
"""
import csv
import itertools
import re
import sys

src, dst = sys.argv[1], sys.argv[2]
raw = open(src, "rb").read()
# MIR files declare CHARSET="ANSI" but are UTF-8; fall back to ISO-8859-15 only if UTF-8 fails.
try:
    text = raw.decode("utf-8")
except UnicodeDecodeError:
    text = raw.decode("iso-8859-15")
head, data = text.split("DATA=", 1)

def names(key):
    m = re.search(r'(?m)^' + key + r'=(.*?);\s*$', head, re.S)
    return re.findall(r'"([^"]*)"', m.group(1)) if m else []

dims = names("STUB") + names("HEADING")
levels = [re.findall(r'"((?:[^"]|"")*)"', re.search(r'VALUES\("' + re.escape(d) + r'"\)=(.*?);', head, re.S).group(1)) for d in dims]
cells = data.strip().rstrip(";").split()
expected = 1
for lv in levels:
    expected *= len(lv)
if len(cells) != expected:
    sys.exit(f"{src}: {len(cells)} cells, expected {expected}")
with open(dst, "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, delimiter=";")
    w.writerow(dims + ["Total"])
    for combo, v in zip(itertools.product(*levels), cells):
        v = v.strip('"')
        if v in ('.', '..', '...', '....', '-'):
            v = ""
        elif v.endswith(".0"):
            v = v[:-2]  # DECIMALS=0: "12.0" -> "12"
        w.writerow(list(combo) + [v])
print(f"{src}: {len(cells)} cells OK; dims {[(d, len(l)) for d, l in zip(dims, levels)]}")
