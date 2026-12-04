"""Genera public/planes/2023.json: Plan 2023 de Ingeniería Industrial (SIN notas).

Fuente: Ord. 7/2023-CD de la Facultad de Ingeniería, ratificada por Ord. 96/2023-CS (UNCuyo),
Anexo I, apartado 6 "Distribución curricular" (horas totales y créditos de cada espacio).

Correlativas: src/correlativas-2023.json (Res. 404/2023-CD, Anexo I, vigente desde el 04/03/2024).

Uso: python3 src/plan2023.py public/planes/2023.json
"""
import json, os, sys

SEM = ["Primer", "Segundo", "Tercer", "Cuarto", "Quinto", "Sexto", "Séptimo", "Octavo", "Noveno", "Décimo"]

# (Nº, espacio curricular, horas totales, créditos, bloque). O/E = optativo/electivo.
PLAN = [
    [(1, "Álgebra", 90, 8, "CBI"), (2, "Análisis Matemático I", 90, 8, "CBI"), (3, "Geometría Analítica", 90, 8, "CBI"),
     (4, "Inglés I", 60, 4, "CTC"), (5, "Introducción a la Ingeniería", 60, 4, "CTC")],
    [(6, "Análisis Matemático II", 90, 8, "CBI"), (7, "Física I", 105, 9, "CBI"), (8, "Inglés II", 60, 4, "CTC"),
     (9, "Fundamentos Ambientales en Ingeniería", 45, 3, "CTC"), (10, "Sistemas de Representación Gráfica", 75, 6, "CBI")],
    [(11, "Física II", 105, 9, "CBI"), (12, "Inglés III", 90, 6, "CTC"), (13, "Métodos Numéricos y Programación", 90, 8, "CBI"),
     (14, "Química General e Inorgánica", 75, 6, "CBI")],
    [(15, "Electrotecnia y Máquinas Eléctricas", 75, 7, "TB"), (16, "Legislación y Ética Profesional", 60, 4, "CTC"),
     (17, "Probabilidad y Estadística", 90, 8, "CBI-TB"), (18, "Química Orgánica", 75, 6, "CBI"), (19, "Termodinámica General", 75, 7, "TB")],
    [(20, "Ciencia y Tecnología de Materiales", 90, 8, "TB"), (21, "Estática y Resistencia de Materiales", 75, 7, "TB"),
     (22, "Gestión y Desarrollo de las Personas", 60, 4, "CTC"), (23, "Mecánica de los Fluidos y Máquinas Hidráulicas", 75, 7, "TB"),
     (24, "Técnicas y Herramientas Modernas I", 60, 4, "CTC")],
    [(25, "Construcciones y Montajes Industriales", 60, 6, "TA"), (26, "Electrónica General y Aplicada", 90, 8, "TB"),
     (27, "Elementos de Máquinas", 60, 6, "TB"), (28, "Operaciones Unitarias", 90, 8, "TB"), (29, "Optativa / Electiva I", 45, 4, "O/E")],
    [(30, "Economía y Evaluación de Proyectos", 75, 8, "TA"), (31, "Equipos e Instalaciones Industriales", 60, 6, "TA"),
     (32, "Investigación Operativa", 90, 9, "TA"), (33, "Máquinas e Instalaciones Térmicas", 60, 6, "TA"), (34, "Optativa / Electiva II", 45, 4, "O/E")],
    [(35, "Administración de Operaciones y Mantenimiento", 90, 9, "TA"), (36, "Industrias y Servicios I", 90, 9, "TA"),
     (37, "Instrumentación y Control Automático", 90, 9, "TA"), (38, "Optativa / Electiva III", 45, 4, "O/E")],
    [(39, "Comercialización", 60, 4, "CTC"), (40, "Finanzas de Empresas", 75, 8, "TA"), (41, "Práctica Profesional Supervisada", 200, 8, "PPS"),
     (42, "Sistemas de Información", 60, 5, "TA"), (43, "Tecnología Industrial", 60, 5, "TA")],
    [(44, "Emprendedorismo e Innovación", 60, 4, "CTC"), (45, "Gestión de la Calidad", 60, 5, "TA"), (46, "Gestión Ambiental", 45, 3, "TA"),
     (47, "Higiene y Seguridad", 60, 4, "TA"), (48, "Planificación de Operaciones y Gestión de la Cadena de Suministro", 60, 4, "TA"),
     (49, "Proyecto Final de Estudios", 200, 13, "PFE")],
]
PAFS = (50, "Práctica de Actividad Física Saludable", 96, 3, "PAFs")

code = lambda n: f"23-{n:02d}"


def item(t, y):
    n, name, h, cr, b = t
    it = {"c": code(n), "k": f"Nº {n}", "n": name, "h": h, "cr": cr, "b": b}
    if y: it["y"] = y
    if name.startswith("Inglés"): it["ing"] = True
    if b == "O/E": it["op"] = True
    return it


mods = [{"name": f"{SEM[i]} Semestre", "items": [item(t, i // 2 + 1) for t in sem]} for i, sem in enumerate(PLAN)]
mods.append({"name": "Otros requisitos", "items": [item(PAFS, None)]})

hs = sum(i["h"] for m in mods for i in m["items"])
cr = sum(i["cr"] for m in mods for i in m["items"])
assert hs == 3886 and cr == 315, (hs, cr)  # Cuadro 5.6 de la ordenanza (con PAFs: 3.886 hs, 315 créditos)

cor_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "correlativas-2023.json")
cor = json.load(open(cor_path, encoding="utf-8")) if os.path.exists(cor_path) else {}

out = {
    "id": "2023", "carrera": "Ingeniería Industrial", "plan": "Plan 2023", "anio": 2023,
    "ord": "Ord. 7/2023-CD (ratificada por Ord. 96/2023-CS)", "ordCorta": "Ord. 7/23-CD",
    "optMode": "slots", "optHoras": 45, "optCred": 4, "horasTot": hs, "credTot": cr,
    "mods": mods, "ing": [], "opts": [], "cor": cor,
    # Res. 404/2023-CD, Art. 3: para cursar el semestre i hay que tener aprobado todo el semestre i-4.
    "reglaBloque": 4, "corFuente": "Res. 404/2023-CD",
}
with open(sys.argv[1], "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
n = sum(len(m["items"]) for m in mods)
print(n, "espacios,", hs, "hs,", cr, "créditos")
