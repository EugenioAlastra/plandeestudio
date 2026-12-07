// Planificador de estudio (pestaña Próximos): lógica sin DOM.
// Cada materia a preparar es un "proyecto" (DOC.pp) y cada día pintado es una entrada (DOC.pd)
// con su tipo (estudio, práctica, repaso…), sus tareas y notas.

// Tipos de día: el color dice qué toca hacer.
export const DT = {
  es: { n: "Estudio", s: "Est", c: "#3b82f6", d: "Aprender la teoría de los temas: leer, hacer resúmenes y entender." },
  pr: { n: "Práctica", s: "Prác", c: "#eab308", d: "Resolver ejercicios y problemas de los temas." },
  tp: { n: "Trabajo práctico", s: "TP", c: "#14b8a6", d: "Avanzar con trabajos prácticos o entregas." },
  re: { n: "Repaso", s: "Rep", c: "#22c55e", d: "Volver sobre lo ya estudiado para afianzarlo." },
  ev: { n: "Autoevaluación", s: "Auto", c: "#a855f7", d: "Simulacro de examen con tiempo y sin apuntes, para medir cómo voy." },
  ex: { n: "Examen", s: "Examen", c: "#ef4444", d: "El día del examen." },
  de: { n: "Descanso", s: "Desc", c: "#64748b", d: "Día libre o de vacaciones: no se estudia." },
};
export const DTK = Object.keys(DT);
// Color propio de cada materia (marca sus iniciales).
export const PCOL = ["#f472b6", "#fb923c", "#facc15", "#a3e635", "#2dd4bf", "#38bdf8", "#818cf8", "#e879f9", "#f87171", "#e5e7eb"];
export const PKINDS = ["Final", "Parcial", "Recuperatorio", "Coloquio", "Otro"];
// Etapas de cada tema del temario (y el tipo de día que la trabaja).
export const STG = [
  { n: "Estudiado", l: "E", k: "es" },
  { n: "Practicado", l: "P", k: "pr" },
  { n: "Repasado", l: "R", k: "re" },
  { n: "Autoevaluado", l: "A", k: "ev" },
];
const STG_OF = { es: 0, pr: 1, re: 2, ev: 3 };

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parseD = (f) => { const [y, m, d] = f.split("-").map(Number); return new Date(y, m - 1, d); };
const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

// Iniciales: "Análisis Matemático II" → "AM2", "Termodinámica" → "TER".
const STOP = new Set(["de", "del", "la", "las", "el", "los", "y", "e", "en", "a", "para", "con", "al"]);
const ROM = { i: "1", ii: "2", iii: "3", iv: "4", v: "5", vi: "6" };
export function initials(name) {
  const w = String(name || "").normalize("NFD").replace(/[̀-ͯ]/g, "").split(/[^A-Za-z0-9]+/).filter((x) => x && !STOP.has(x.toLowerCase()));
  if (!w.length) return "";
  if (w.length === 1) return w[0].slice(0, 3).toUpperCase();
  return w.map((x) => ROM[x.toLowerCase()] || (/^\d+$/.test(x) ? x : x[0])).join("").toUpperCase().slice(0, 4);
}

// Calendario automático: reparte los días entre el inicio y el examen.
// o = { from, to, wd: [días de la semana 0-6], ratio: 0 | 1 | 2 (práctica cada 2 o 3 días), rep, sim, rest }
export function autoPaint(o) {
  const out = [];
  if (!o.from || !o.to || o.from > o.to) return out;
  const work = [], off = [], X = parseD(o.to), wd = new Set(o.wd);
  for (let d = parseD(o.from); d < X; d = addD(d, 1)) (wd.has(d.getDay()) ? work : off).push(iso(d));
  const n = work.length, K = new Array(n).fill("es");
  const rep = Math.min(Math.max(0, o.rep | 0), n);
  for (let i = n - rep; i < n; i++) K[i] = "re";
  const m = n - rep, sim = Math.min(Math.max(0, o.sim | 0), Math.max(0, m - 1));
  const step = sim ? Math.max(2, Math.floor(m / (2 * sim))) : 0;
  for (let j = 0; j < sim; j++) { const i = m - 1 - j * step; if (i >= 0) K[i] = "ev"; }
  let c = 0;
  for (let i = 0; i < m; i++) {
    if (K[i] !== "es") continue;
    if ((o.ratio === 2 && c % 3 === 2) || (o.ratio === 1 && c % 2 === 1)) K[i] = "pr";
    c++;
  }
  work.forEach((f, i) => out.push([f, K[i]]));
  if (o.rest) off.forEach((f) => out.push([f, "de"]));
  out.push([o.to, "ex"]);
  return out;
}
export const countK = (list) => { const c = {}; for (const [, k] of list) c[k] = (c[k] || 0) + 1; return c; };

// Reparte el temario en las tareas de los días que vienen (desde hoy).
// days: [{ id, e }] de una materia. Devuelve [[id, entradaNueva]] solo de los días que cambian.
// Conserva las tareas cargadas a mano y las ya hechas; reemplaza las automáticas pendientes.
export function distribute(proj, days, hoy, mkId) {
  const tm = proj.tm || [];
  const fut = days.filter((x) => x.e.f >= hoy).sort((a, b) => a.e.f.localeCompare(b.e.f));
  const add = new Map(fut.map((x) => [x.id, []]));
  const pick = (st) => { const l = tm.filter((t) => !((t.b || 0) & (1 << st))); return l.length ? l : tm; };
  const spread = (list, topics, verb, st) => {
    const n = list.length, m = topics.length;
    if (!n || !m) return;
    if (m <= n) {
      for (let d = 0; d < n; d++) {
        const j = Math.floor((d * m) / n), same = [];
        for (let q = 0; q < n; q++) if (Math.floor((q * m) / n) === j) same.push(q);
        const part = same.length > 1 ? ` (${same.indexOf(d) + 1}/${same.length})` : "";
        add.get(list[d].id).push({ x: `${verb} ${topics[j].x}${part}`, tp: topics[j].i, st });
      }
    } else {
      for (let j = 0; j < m; j++) add.get(list[Math.floor((j * n) / m)].id).push({ x: `${verb} ${topics[j].x}`, tp: topics[j].i, st });
    }
  };
  const of = (k) => fut.filter((x) => x.e.k === k);
  spread(of("es"), pick(0), "Estudiar:", 0);
  spread(of("pr"), pick(1), "Ejercicios de", 1);
  spread(of("re"), pick(2), "Repasar", 2);
  spread(of("ev"), pick(3), "Autoevaluación:", 3);
  for (const x of of("ev")) add.get(x.id).push({ x: "Simulacro con tiempo y sin apuntes; corregir y anotar lo flojo" });
  for (const x of of("tp")) add.get(x.id).push({ x: "Avanzar con el trabajo práctico" });
  for (const x of of("ex")) add.get(x.id).push({ x: "Preparar lo que hay que llevar (DNI, libreta, calculadora)" }, { x: `¡Rendir ${proj.n}!` });
  const out = [];
  for (const x of fut) {
    const keep = (x.e.ts || []).filter((t) => !t.a || t.ok);
    const nuevas = add.get(x.id).filter((t) => !keep.some((k) => k.x === t.x)).map((t) => ({ i: mkId(), ok: false, a: true, ...t }));
    const removed = (x.e.ts || []).length - keep.length;
    if (!nuevas.length && !removed) continue;
    out.push([x.id, { ...x.e, ts: keep.concat(nuevas).slice(0, 40) }]);
  }
  return out;
}
export const stageOfType = (k) => STG_OF[k];

// Niveles: cada tarea hecha y cada etapa de un tema suman experiencia.
const LV = [0, 40, 100, 180, 280, 400, 550, 730, 950, 1200];
const LVN = ["Arrancando", "Primeros pasos", "En marcha", "Ritmo constante", "Foco total", "Gran avance", "Base sólida", "Nivel experto", "Imparable", "Preparación total"];
export function xpOf(proj, days, hoy) {
  let xp = 0;
  for (const x of days) {
    const ts = x.e.ts || [], ok = ts.filter((t) => t.ok).length;
    xp += ok * 10;
    if (ts.length && ok === ts.length && x.e.f <= hoy) xp += 5;
  }
  for (const t of proj.tm || []) for (let j = 0; j < 4; j++) if ((t.b || 0) & (1 << j)) xp += 15;
  return xp;
}
export function level(xp) {
  let l = 0;
  while (l < LV.length - 1 && xp >= LV[l + 1]) l++;
  const a = LV[l], b = LV[l + 1];
  return { l: l + 1, n: LVN[l], xp, p: b ? (xp - a) / (b - a) : 1, next: b ? b - xp : 0 };
}
// Racha: días seguidos (hasta hoy o ayer) en los que hiciste al menos una tarea.
export function streak(dates, today) {
  const set = new Set(dates);
  let d = today;
  if (!set.has(iso(d))) d = addD(d, -1);
  let n = 0;
  while (set.has(iso(d))) { n++; d = addD(d, -1); }
  return n;
}
