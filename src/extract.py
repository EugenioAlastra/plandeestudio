"""Genera public/planes/2004.json (Plan 110, Ord. 110/2004-CS, SIN notas) a partir del Excel del SIU.

Uso: python3 src/extract.py plan_estudios.xls public/planes/2004.json
"""
import json, os, re, sys, unicodedata
import xlrd

# Horas totales según Ord. 110/2004-CS (Anexo I, distribución curricular);
# Física I y II según Res. 80/2002-CD, extendida al plan por Res. 107/2005-CD.
HORAS = {
    "algebra": 120, "analisis matematico i": 120, "geometria analitica": 60,
    "quimica general e inorganica": 90, "fisica i": 120, "introduccion a la ingenieria (regimen especial)": 60,
    "sistemas de representacion y dibujo": 90, "analisis matematico ii": 90, "fisica ii": 105,
    "calculo numerico y metodos numericos": 90, "quimica organica": 90, "estadistica tecnica": 60,
    "termodinamica y maquinas termicas": 90, "electrotecnia y maquinas electricas": 90,
    "estatica y resistencia de materiales": 90, "ciencia de los materiales": 90, "fisico quimica": 60,
    "mecanica de los fluidos y maquinas hidraulicas": 60, "mecanica y mecanismos": 90,
    "electronica general y aplicada": 90, "operaciones unitarias": 90, "investigacion operativa": 90,
    "economia": 90, "tecnicas y herramientas modernas i": 60, "equipos e instalaciones industriales": 90,
    "sistemas de informacion": 60, "industrias y servicios i": 90, "ingenieria legal": 60,
    "administracion de operaciones": 90, "instrumentacion y control automatico": 90,
    "gestion de las personas": 60, "comercializacion": 60, "finanzas de empresas": 90,
    "practica profesional supervisada": 356, "tecnologia industrial": 60, "proyecto final de estudios": 200,
    "gestion de calidad": 60, "higiene, seguridad y medio ambiente": 90, "planeamiento y control de operaciones": 60,
    "ingles tecnico": 120, "ingles coloquial": 120,  # Res. 209/2013-CD
}
norm = lambda t: unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode().lower().strip()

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
    if norm(item["n"]) in HORAS:
        item["h"] = HORAS[norm(item["n"])]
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

# Correlativas: src/correlativas-2004.json, {"codigo": {"cr": [regulares para cursar], "ca": [aprobadas para cursar], "ra": [aprobadas para rendir]}}
cor_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "correlativas-2004.json")
cor = json.load(open(cor_path, encoding="utf-8")) if os.path.exists(cor_path) else {}
out = {"id": "2004", "carrera": "Ingeniería Industrial", "plan": "Plan 110", "anio": 2004, "ord": "Ord. 110/2004-CS", "ordCorta": "Ord. 110/04",
       "optMode": "pts", "optPtsReq": 100, "optHoras": 60,
       "reglas": {"ingTecnicoAntesSem": 7, "ingColoquialAntesSem": 9},
       "mods": mods, "ing": ing, "opts": opts, "cor": cor, "corFuente": "SIU Guaraní (Propuesta 252, Plan 110)"}
with open(sys.argv[2], "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
sin_h = [i["n"] for m in mods for i in m["items"] if "h" not in i] + [i["n"] for i in ing if "h" not in i]
print("sin horas:", sin_h)
print(len(mods), "semestres,", sum(len(m["items"]) for m in mods), "obligatorias,", len(ing), "inglés,", len(opts), "optativas")
