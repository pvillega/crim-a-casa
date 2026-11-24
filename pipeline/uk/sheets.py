"""Minimal readers for .xlsx and .ods files, standard library only.

Each returns {sheet name: list of rows}, where a row is a list of cell values
(str, float, or None). Formatting, formulas and merged cells are ignored.
"""

import re
import zipfile
import xml.etree.ElementTree as ET

_X = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
_R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
_PR = "{http://schemas.openxmlformats.org/package/2006/relationships}"


def _col_index(ref):
    letters = re.match(r"[A-Z]+", ref).group(0)
    n = 0
    for ch in letters:
        n = n * 26 + ord(ch) - 64
    return n - 1


def read_xlsx(path):
    with zipfile.ZipFile(path) as z:
        shared = []
        if "xl/sharedStrings.xml" in z.namelist():
            for si in ET.fromstring(z.read("xl/sharedStrings.xml")).iter(_X + "si"):
                shared.append("".join(t.text or "" for t in si.iter(_X + "t")))
        rels = {
            r.get("Id"): r.get("Target")
            for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels")).iter(_PR + "Relationship")
        }
        sheets = {}
        for s in ET.fromstring(z.read("xl/workbook.xml")).iter(_X + "sheet"):
            target = rels[s.get(_R + "id")].lstrip("/")
            target = target if target.startswith("xl/") else "xl/" + target
            rows = []
            for row in ET.fromstring(z.read(target)).iter(_X + "row"):
                cells = []
                for c in row.iter(_X + "c"):
                    i = _col_index(c.get("r"))
                    t = c.get("t")
                    v = c.find(_X + "v")
                    if t == "s" and v is not None:
                        val = shared[int(v.text)]
                    elif t == "inlineStr":
                        val = "".join(x.text or "" for x in c.iter(_X + "t"))
                    elif t == "str" and v is not None:
                        val = v.text
                    elif v is not None and v.text is not None:
                        val = float(v.text)
                    else:
                        val = None
                    cells.extend([None] * (i + 1 - len(cells)))
                    cells[i] = val
                rows.append(cells)
            sheets[s.get("name")] = rows
    return sheets


_T = "{urn:oasis:names:tc:opendocument:xmlns:table:1.0}"
_O = "{urn:oasis:names:tc:opendocument:xmlns:office:1.0}"
_TX = "{urn:oasis:names:tc:opendocument:xmlns:text:1.0}"


def read_ods(path):
    with zipfile.ZipFile(path) as z:
        root = ET.fromstring(z.read("content.xml"))
    sheets = {}
    for table in root.iter(_T + "table"):
        rows = []
        for row in table.iter(_T + "table-row"):
            cells = []
            for c in row:
                if c.tag not in (_T + "table-cell", _T + "covered-table-cell"):
                    continue
                vt = c.get(_O + "value-type")
                if vt in ("float", "percentage", "currency"):
                    val = float(c.get(_O + "value"))
                elif vt is None:
                    val = None
                else:
                    val = "\n".join("".join(p.itertext()) for p in c.iter(_TX + "p")) or None
                cells.extend([val] * int(c.get(_T + "number-columns-repeated", "1")))
            # Trailing empty cells are often repeated thousands of times.
            while cells and cells[-1] is None:
                cells.pop()
            repeat = int(row.get(_T + "number-rows-repeated", "1"))
            rows.extend([cells] * (repeat if cells else min(repeat, 1)))
        sheets[table.get(_T + "name")] = rows
    return sheets
