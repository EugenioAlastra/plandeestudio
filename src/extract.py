"""Genera public/plan.json (plan de estudios SIN notas) a partir del Excel del SIU.

Uso: python3 src/extract.py plan_estudios.xls public/plan.json
"""
import json, re, sys
import xlrd

book = xlrd.open_workbook(sys.argv[1])
sheet = book.sheet_by_index(0)
mods, ing, opts = [], [], []
cur, mode = None, None
for r in range(sheet.nrows):
    row = [c.value for c in sheet.row(r)]
    a = str(row[0]).strip()
    if a.startswith("MóDULO"):
        name = a.split("/")[2].strip().split(" Ordenanza")[0]
        mode = "ing" if name.lower().startswith("idioma") else "mod"
        if mode == "mod":
            cur = {"name": name, "items": []}
            mods.append(cur)
        continue
    if a.startswith("MATERIA GEN"):
        mode = "opt"
        continue
    m = re.match(r"^(.*)\((\d{5})\)\s*$", a)
    if not m:
        continue
    item = {"c": m.group(2), "n": re.sub(r"\s+", " ", m.group(1)).strip()}
    if mode == "mod":
        item["y"] = int(row[2]) if row[2] != "" else None
        item["p"] = row[3] or None
        cur["items"].append(item)
    elif mode == "ing":
        item["p"] = row[3] or None
        ing.append(item)
    elif mode == "opt":
        item["t"] = row[1]
        item["pts"] = float(row[7]) if row[7] != "" else 25.0
        opts.append(item)

out = {"carrera": "Ingeniería Industrial", "plan": "Plan 110", "optPtsReq": 100,
       "mods": mods, "ing": ing, "opts": opts}
with open(sys.argv[2], "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
print(len(mods), "semestres,", sum(len(m["items"]) for m in mods), "obligatorias,", len(ing), "inglés,", len(opts), "optativas")
