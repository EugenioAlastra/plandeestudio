// Mi Plan de Estudios: app instalable (PWA) con cuentas de Netlify Identity
// y progreso sincronizado en /api/progreso (Netlify Functions + Blobs).
import {
  getUser, login, signup, logout, handleAuthCallback, requestPasswordRecovery,
  updateUser, refreshSession, onAuthChange,
} from "@netlify/identity";
import { pdfLines, parseHistoria, resumir, normName } from "./historia.js";
import { drawCard, FORMATOS } from "./share.js";
import { DT, DTK, PCOL, PKINDS, STG, initials, autoPaint, countK, distribute, xpOf, level, streak } from "./planner.js";

/* ---------- utilidades ---------- */
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => (n == null || Number.isNaN(n) ? "–" : (Math.round(n * 100) / 100).toLocaleString("es-AR", { maximumFractionDigits: 2 }));
const SL = { A: "Aprobada", C: "Cursando", R: "Regular", P: "Pendiente" };
const ico = {
  home: '<path d="M3 11 12 4l9 7v9h-6v-6H9v6H3z"/>',
  plan: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  lang: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
  opt: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M7.5 12h9"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M9 7h6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  warn: '<path d="M12 3 2 20h20Z"/><path d="M12 10v4M12 17h.01"/>',
  key: '<circle cx="8" cy="14" r="4"/><path d="m11 11 9-9M17 5l2 2M15 7l2 2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.4"/>',
  cap: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/>',
  arr: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  up: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 18v-6M9 14.5l3-3 3 3"/>',
  dl: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  fire: '<path d="M12 3c1 3.5 5 5.4 5 10a5 5 0 0 1-10 0c0-2.2 1-3.6 2.2-4.8.3 1.6 1.1 2.6 2.3 3C11 9 11 6 12 3Z"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  erase: '<path d="m7 20-4-4L14 5l6 6-9 9Z"/><path d="M7 20h13M9.5 9.5l5 5"/>',
  brush: '<path d="M19 3.5a2 2 0 0 1 2.8 2.8L12.5 15.6 9.4 12.5Z"/><path d="M8.6 13.4c-2.6 0-4.1 1.8-4.1 4S3 21 3 21s4 .3 6.2-1.6c1.7-1.5 1.9-3.9-.6-6Z"/>',
  wand: '<path d="m4 20 11-11 2 2L6 22Z"/><path d="M15 3v3M20.5 8.5h-3M18.8 4.7l-2 2M10 4.5l.8 1.6M20 14l-1.6-.6"/>',
  list: '<path d="M10 6h11M10 12h11M10 18h11"/><path d="m3 6 1.5 1.5L7.5 4.5M3 12l1.5 1.5 3-3M3 18l1.5 1.5 3-3"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9Z"/><path d="M10 19a2 2 0 0 0 4 0"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.6 3.6-5.5 6.5-5.5s5.5 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.8.7 3 2.4 3.5 5.2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  wa: '<path d="M4 20l1.2-3.8A8 8 0 1 1 8 19z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.3-1.4-1.8-.9-.9.8c-1-.4-2-1.4-2.4-2.4l.8-.9-.9-1.8L9 9.5Z"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
};
const I = (n, s = 24, w = 1.8) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ico[n]}</svg>`;

/* ---------- estado ---------- */
// PLAN: plan elegido por el usuario. OB: obligatorias (incluye Inglés I-III en el Plan 2023).
// ING: inglés (en el Plan 110 son competencias aparte). OPT: catálogo de optativas (Plan 110).
// SLOTS: espacios Optativa/Electiva I-III (Plan 2023). SEMI: todo lo que va en algún semestre.
let PLAN = null, OB = [], ING = [], OPT = [], SLOTS = [], SEMI = [], REQ = [], BY = {};
const PLANES = [
  { id: "2004", nombre: "Plan 110", anio: "2004", ord: "Ord. 110/2004-CS",
    desc: "39 materias obligatorias, Inglés Técnico y Coloquial aparte, y 100 puntos de optativas (25 por optativa)." },
  { id: "2023", nombre: "Plan 2023", anio: "2023", ord: "Ord. 7/2023-CD · Ord. 96/2023-CS",
    desc: "47 espacios obligatorios con Inglés I, II y III, 3 optativas/electivas de 45 hs y Práctica de Actividad Física." },
];
const SLOT = () => PLAN && PLAN.optMode === "slots";
// Plan 2023: materias aprobadas como optativas por la Res. 81/2024-CD (sin correlativas propias).
const OPT23 = ["Industrias y Servicios II", "Investigación en Ingeniería", "Técnicas y Herramientas Modernas II", "Biotecnología", "Técnicas y Sistemas Constructivos", "Gestión de Proyectos", "Planificación Territorial y de Recursos Hídricos", "Informática y Programación", "Sistemas Neumáticos e Hidráulicos", "Concepción y Fabricación Asistida por Computadora", "Ingeniería de Software I"];
const slotRule = (i) => {
  if (i.extra || !PLAN.reglaBloque || i.mod == null) return "Las optativas no tienen correlativas propias (Res. 404/2023-CD).";
  const m = PLAN.mods[i.mod - PLAN.reglaBloque];
  return m ? `No tiene correlativas propias: para cursarla tenés que tener aprobado todo el ${m.name.toLowerCase()} (Res. 404/2023-CD, Art. 3).` : "";
};
let USER = null;
// Colecciones con id propio que se sincronizan entrada por entrada: agenda (ev), materias del planificador (pp) y días pintados (pd).
const COLLS = ["ev", "pp", "pd"];
const emptyDoc = () => ({ items: {}, perfil: {}, ev: {}, pp: {}, pd: {} });
const emptyPend = () => ({ items: {}, perfil: null, ev: {}, pp: {}, pd: {} });
let DOC = emptyDoc();
let PENDING = emptyPend();
let view = "inicio";
const F = { s: "all", q: "" }, OQ = { q: "", t: "all" };
const AUTH = { mode: "login", err: "", msg: "" };
let E = null, EV = null, LAST = null, installEvt = null;
const IOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

const lsKey = () => "miplan:" + USER.id;
function loadLocal() {
  DOC = emptyDoc(); PENDING = emptyPend();
  try {
    const o = JSON.parse(localStorage.getItem(lsKey()));
    if (o && o.doc) { DOC = o.doc; PENDING = o.pending || PENDING; }
  } catch { /* sin almacenamiento local */ }
  for (const c of COLLS) { DOC[c] = DOC[c] || {}; PENDING[c] = PENDING[c] || {}; }
}
function saveLocal() { try { localStorage.setItem(lsKey(), JSON.stringify({ doc: DOC, pending: PENDING })); } catch { /* lleno o bloqueado */ } }
const hasPending = () => Object.keys(PENDING.items).length > 0 || COLLS.some((c) => Object.keys(PENDING[c]).length > 0) || !!PENDING.perfil;
function applyPending() {
  DOC.items = DOC.items || {}; DOC.perfil = DOC.perfil || {};
  for (const [c, e] of Object.entries(PENDING.items)) { const cur = DOC.items[c]; if (!cur || e.t >= cur.t) DOC.items[c] = e; }
  for (const k of COLLS) {
    DOC[k] = DOC[k] || {};
    for (const [id, e] of Object.entries(PENDING[k])) { const cur = DOC[k][id]; if (!cur || e.t >= cur.t) DOC[k][id] = e; }
  }
  if (PENDING.perfil && PENDING.perfil.t >= (DOC.perfil.t || 0)) DOC.perfil = { ...PENDING.perfil, plan: DOC.perfil.plan || PENDING.perfil.plan };
  else if (PENDING.perfil && !DOC.perfil.plan && PENDING.perfil.plan) DOC.perfil = { ...DOC.perfil, plan: PENDING.perfil.plan };
}

const stOf = (c) => { const e = DOC.items[c]; return e && !e.del ? e : { s: "P" }; };
const isMine = (c) => { const e = DOC.items[c]; return !!(e && !e.del); };
const mineItems = () => OPT.filter((i) => isMine(i.c));
// Optativas que cuentan para el usuario: los 3 espacios del Plan 2023 o las elegidas del catálogo (Plan 110).
// Plan 2023: optativas/electivas extra (más allá de las 3 del plan), códigos 23-51 a 23-69.
const EXTRA = /^23-(5[1-9]|6\d)$/;
function extras() {
  if (!SLOT()) return [];
  return Object.keys(DOC.items).filter((c) => EXTRA.test(c) && isMine(c)).sort().map((c, n) => {
    const it = { c, k: "Extra " + (n + 1), n: DOC.items[c].on || "Optativa / Electiva extra", h: PLAN.optHoras, cr: PLAN.optCred, kind: "sl", extra: true };
    BY[c] = it; return it;
  });
}
const optList = () => (SLOT() ? SLOTS.concat(extras()) : mineItems());
const allItems = () => REQ.concat(optList());
const unid = () => (SLOT() ? "espacios" : "materias");
const optUnits = () => (SLOT() ? SLOTS.length : Math.round(PLAN.optPtsReq / 25));

async function loadPlan(id) {
  if (PLAN && PLAN.id === id) return;
  const r = await fetch(`/planes/${id}.json`);
  if (!r.ok) throw new Error("plan");
  const P = await r.json();
  const all = P.mods.flatMap((m, mi) => m.items.map((i) => ({ ...i, mod: mi, kind: i.op ? "sl" : "ob" })));
  OB = all.filter((i) => i.kind === "ob");
  SLOTS = all.filter((i) => i.kind === "sl");
  SEMI = all;
  ING = P.ing.length ? P.ing.map((i) => ({ ...i, kind: "in" })) : OB.filter((i) => i.ing);
  REQ = OB.concat(P.ing.length ? ING : []);
  OPT = P.opts.map((i) => ({ ...i, kind: "op" }));
  BY = {};
  for (const i of SEMI.concat(ING, OPT)) BY[i.c] = i;
  PLAN = P;
}
const nombre = () => (DOC.perfil && DOC.perfil.nombre) || (USER && USER.name) || "";

/* ---------- sincronización ---------- */
const SYNC_TXT = { ok: "Sincronizado", sync: "Guardando…", pend: "Sin enviar", off: "Sin conexión", err: "Error al sincronizar" };
function setSync(s) { const el = $("#sync"); if (!el) return; el.dataset.s = s; el.querySelector("span").textContent = SYNC_TXT[s]; }

async function api(method, body) {
  try { await refreshSession(); } catch { /* sigue con el token actual */ }
  const r = await fetch("/api/progreso", {
    method, credentials: "same-origin", cache: "no-store",
    headers: body ? { "content-type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 401) throw Object.assign(new Error("auth"), { auth: true });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || "Error " + r.status);
  return data;
}
function syncErr(e) {
  if (e && e.auth) { USER = null; AUTH.mode = "login"; AUTH.err = "Tu sesión venció. Volvé a ingresar."; renderAuth(); return; }
  setSync(navigator.onLine ? "err" : "off");
}
async function pull() {
  if (!USER || !navigator.onLine) { if (USER) setSync("off"); return; }
  try {
    const d = await api("GET");
    if (!USER) return;
    DOC = d; applyPending(); saveLocal();
    setSync(hasPending() ? "pend" : "ok");
    await afterDoc();
    if (hasPending()) flush();
  } catch (e) { syncErr(e); }
}
let flushing = false, retry = null;
async function flush() {
  if (!USER || flushing || !hasPending()) return;
  if (!navigator.onLine) { setSync("off"); return; }
  flushing = true; setSync("sync");
  let ok = false;
  const sent = { items: { ...PENDING.items }, perfil: PENDING.perfil };
  for (const k of COLLS) sent[k] = { ...PENDING[k] };
  try {
    const d = await api("POST", sent);
    for (const [c, e] of Object.entries(sent.items)) if (PENDING.items[c] === e) delete PENDING.items[c];
    for (const k of COLLS) for (const [id, e] of Object.entries(sent[k])) if (PENDING[k][id] === e) delete PENDING[k][id];
    if (PENDING.perfil === sent.perfil) PENDING.perfil = null;
    DOC = d; applyPending(); saveLocal();
    setSync(hasPending() ? "pend" : "ok");
    ok = true;
    await afterDoc();
  } catch (e) { syncErr(e); }
  finally {
    flushing = false;
    clearTimeout(retry);
    // Si llegaron cambios mientras se enviaba, se mandan enseguida; si falló, se reintenta más tarde.
    if (USER && hasPending()) retry = setTimeout(flush, ok ? 300 : 15000);
  }
}
// Después de recibir datos del servidor: si el plan guardado no es el que está cargado, se carga.
async function afterDoc() {
  if (!USER) return;
  migratePx();
  const id = DOC.perfil && DOC.perfil.plan;
  if (id && (!PLAN || PLAN.id !== id)) {
    try { await loadPlan(id); } catch { return; }
    if (location.hash === "" || location.hash === "#plan-elegir") history.replaceState(null, "", "#inicio");
    route(); return;
  }
  if (PLAN && !$("#ov").classList.contains("open")) render(true);
}
function setItem(code, entry, msg, undoable = true) {
  LAST = undoable ? { code, prev: DOC.items[code] || null } : null;
  const e = { ...entry, t: Date.now() };
  DOC.items[code] = e; PENDING.items[code] = e;
  saveLocal(); render(true); toast(msg, undoable); flush();
}
function applyBatch(list, msg, undoable = true) {
  const now = Date.now();
  LAST = undoable ? { batch: list.map(([code]) => ({ code, prev: DOC.items[code] || null })) } : null;
  for (const [code, entry] of list) { const e = { ...entry, t: now }; DOC.items[code] = e; PENDING.items[code] = e; }
  saveLocal(); render(true); toast(msg, undoable); flush();
}
function setEv(id, entry, msg, undoable = true) {
  LAST = undoable ? { ev: id, prev: DOC.ev[id] || null } : null;
  const e = { ...entry, t: Date.now() };
  DOC.ev[id] = e; PENDING.ev[id] = e;
  saveLocal(); render(true); if (msg) toast(msg, undoable); flush();
}
// Cambios en varias entradas de las colecciones a la vez (un solo "Deshacer"). list: [[colección, id, entrada]]
function setColl(list, msg, undoable = true) {
  const now = Date.now();
  LAST = undoable ? { coll: list.map(([c, id]) => [c, id, DOC[c][id] || null]) } : null;
  for (const [c, id, entry] of list) { const e = { ...entry, t: now }; DOC[c][id] = e; PENDING[c][id] = e; }
  saveLocal(); render(true); if (msg) toast(msg, undoable); flush();
  if (DY && ov.classList.contains("open")) drawDay();
}
// Las fechas de examen que antes se guardaban dentro de cada materia pasan a la agenda (una sola vez:
// el id es fijo, así que si el estudiante la borra no vuelve a aparecer).
function migratePx() {
  const t0 = today0(), now = Date.now();
  let n = 0;
  for (const [c, it] of Object.entries(DOC.items || {})) {
    if (!it || it.del || it.s === "A" || !it.px || !/^\d{4}-\d{2}-\d{2}$/.test(it.px.f || "") || parseD(it.px.f) < t0) continue;
    const id = ("px-" + c + "-" + it.px.f).toLowerCase();
    if (DOC.ev[id]) continue;
    const k = EV_KINDS.includes(it.px.k) ? it.px.k : "Otro";
    const e = { c, k, f: it.px.f, t: now };
    DOC.ev[id] = e; PENDING.ev[id] = e; n++;
  }
  if (n) saveLocal();
}
function setPerfil(p, msg) {
  const e = { nombre: p.nombre || "", legajo: p.legajo || "", plan: DOC.perfil.plan, t: Date.now() };
  DOC.perfil = e; PENDING.perfil = e; saveLocal(); render(true); toast(msg); flush(); socPerfil();
}

/* ---------- cálculos ---------- */
function stats() {
  const slot = SLOT(), per = 25, req = slot ? SLOTS.length : PLAN.optPtsReq;
  const list = allItems();
  const cnt = { A: 0, C: 0, R: 0, P: 0 };
  for (const i of list) cnt[stOf(i.c).s]++;
  const A = (arr) => arr.filter((i) => stOf(i.c).s === "A");
  const oblA = A(OB).length, ingA = A(ING).length, optA = A(optList());
  // Plan 110: puntos de optativas (25 c/u). Plan 2023: cantidad de espacios optativos aprobados.
  const pts = slot ? optA.length : optA.reduce((s, i) => s + (i.pts || per), 0);
  const total = REQ.length + optUnits();
  const done = A(REQ).length + (slot ? Math.min(optA.length, req) : Math.min(pts, req) / per);
  const gr = list.filter((i) => stOf(i.c).s === "A" && stOf(i.c).nota != null).map((i) => ({ i, n: +stOf(i.c).nota, o: stOf(i.c).o }));
  const avg = gr.length ? gr.reduce((a, g) => a + g.n, 0) / gr.length : null;
  const enCurso = cnt.C + cnt.R;
  return {
    req, pts, oblA, ingA, optA: optA.length, total, done, pct: total ? done / total : 0, gr, avg, enCurso,
    aprob: A(REQ).length + optA.length, pend: Math.max(0, Math.ceil(total - done) - enCurso),
    best: gr.length ? Math.max(...gr.map((g) => g.n)) : null, prom: gr.filter((g) => g.o === "Promoción").length,
  };
}

/* ---------- correlativas (régimen de la Facultad en planes/<id>.json "cor"; si falta, plazos de inglés de la Ord. 110/04) ---------- */
const hasCor = () => !!PLAN.cor && Object.keys(PLAN.cor).length > 0;
const ingBy = (w) => ING.find((i) => i.n.toLowerCase().includes(w));
const inSem = (i) => (i.kind === "ob" || i.kind === "sl") && !i.extra;
// Optativas del catálogo (Plan 110) con correlativas cargadas en el SIU.
const optCor = (i) => i.kind === "op" && !!(PLAN.cor || {})[i.c];
const hasReqs = (i) => inSem(i) || optCor(i);
function reqsOf(i) {
  if (!hasReqs(i)) return [];
  const out = [], cor = (PLAN.cor || {})[i.c] || {};
  const add = (c, need, ord) => {
    const t = BY[c]; if (!t || out.some((r) => r.c === c)) return;
    const s = stOf(c).s;
    out.push({ c, n: t.n, need, ord, ok: need === "A" ? s === "A" : s === "A" || s === "R" });
  };
  (cor.cr || []).forEach((c) => add(c, "R"));
  (cor.ca || []).forEach((c) => add(c, "A"));
  // Regla por bloque (Plan 2023): para cursar el semestre i, todo el semestre i-N aprobado.
  const B = PLAN.reglaBloque, bm = i.mod - (B || 0);
  if (B && inSem(i) && bm >= 0 && PLAN.mods[bm] && /semestre/i.test(PLAN.mods[i.mod].name)) {
    const all = SEMI.filter((x) => x.mod === bm), a = all.filter((x) => stOf(x.c).s === "A").length;
    out.push({ c: null, n: "Todo el " + PLAN.mods[bm].name, need: "A", blk: `${a} de ${all.length} aprobadas`, ok: a === all.length });
  }
  // Sin el régimen de correlativas cargado, al menos se aplican los plazos de inglés de la ordenanza.
  if (hasCor() || !inSem(i)) return out;
  const sem = i.mod + 1, R = PLAN.reglas || {}, it = ingBy("técnico"), ic = ingBy("coloquial");
  if (it && R.ingTecnicoAntesSem && sem >= R.ingTecnicoAntesSem) add(it.c, "A", true);
  if (ic && R.ingColoquialAntesSem && sem >= R.ingColoquialAntesSem) add(ic.c, "A", true);
  return out;
}
// Para aprobar: solo las que no se piden ya aprobadas para cursar.
const rendirOf = (i) => { const k = (PLAN.cor || {})[i.c] || {}; return (k.ra || []).filter((c) => BY[c] && !(k.ca || []).includes(c)).map((c) => ({ c, n: BY[c].n, need: "A", ok: stOf(c).s === "A" })); };
const canCursar = (i) => reqsOf(i).every((r) => r.ok);
const unlocks = (c) => OB.filter((i) => { const k = (PLAN.cor || {})[i.c]; return k && ((k.cr || []).includes(c) || (k.ca || []).includes(c)); });

/* ---------- agenda de exámenes ---------- */
const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const parseD = (f) => { const [y, m, d] = f.split("-").map(Number); return new Date(y, m - 1, d); };
const fdate = (f) => parseD(f).toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short" });
const enDias = (d) => (d === 0 ? "Hoy" : d === 1 ? "Mañana" : `En ${d} días`);
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const dias = (f) => Math.round((parseD(f) - today0()) / 864e5);
const fcorta = (f) => parseD(f).toLocaleDateString("es-AR", { day: "numeric", month: "short" });
const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const EV_KINDS = ["Parcial", "Recuperatorio", "Final", "Entrega", "TP", "Coloquio", "Otro"];
const isEntrega = (k) => k === "Entrega" || k === "TP";
const evMat = (e) => (e.c && BY[e.c] ? (stOf(e.c).on && BY[e.c].kind === "sl" ? stOf(e.c).on : BY[e.c].n) : e.on || "Sin materia");
const evTitle = (e) => e.k + (e.n ? " · " + e.n : "");
// Todas las fechas agendadas (sin las borradas), con los días que faltan.
const evAll = () => Object.entries(DOC.ev || {}).filter(([, e]) => e && !e.del && e.f).map(([id, e]) => ({ id, e, d: dias(e.f) }));
const byWhen = (a, b) => (a.e.f + (a.e.h || "99")).localeCompare(b.e.f + (b.e.h || "99"));
const evUpcoming = () => evAll().filter((x) => x.d >= 0 && !x.e.ok).sort(byWhen);
const evOfMat = (c) => evUpcoming().filter((x) => x.e.c === c);
// Tareas del plan de estudio para hoy: las de hoy (hechas o no) y las atrasadas sin hacer.
function todayTasks() {
  const hoy = iso(today0()), out = [];
  for (const x of evUpcoming()) for (const t of x.e.ts || []) if (t.d && (t.d === hoy || (t.d < hoy && !t.ok))) out.push({ ...t, ev: x.id, late: t.d < hoy, e: x.e });
  return out.sort((a, b) => (a.ok === b.ok ? a.d.localeCompare(b.d) : a.ok ? 1 : -1));
}
const tsDone = (e) => (e.ts || []).filter((t) => t.ok).length;

// Plan automático: reparte los temas entre los días que quedan hasta el examen (o la entrega).
function genPlan(temas, desde, f, k, repaso) {
  const S = parseD(desde), X = parseD(f), out = [];
  if (isEntrega(k)) {
    const last = addD(X, -1);
    const D = last >= S ? Math.round((last - S) / 864e5) + 1 : 0;
    temas.forEach((t, j) => out.push({ x: "Avanzar: " + t, d: iso(D ? addD(S, Math.floor((j * D) / temas.length)) : S) }));
    out.push({ x: "Revisar todo y entregar", d: iso(X) });
    return out;
  }
  let last = addD(X, -1);
  if (repaso && last >= S) { out.push({ x: "Repaso general y ejercicios de exámenes anteriores", d: iso(last) }); last = addD(last, -1); }
  const D = last >= S ? Math.round((last - S) / 864e5) + 1 : 0, N = temas.length;
  if (!D) temas.forEach((t) => out.push({ x: "Estudiar " + t, d: iso(S < X ? S : addD(X, -1)) }));
  else if (N * 2 <= D) temas.forEach((t, j) => out.push({ x: "Teoría: " + t, d: iso(addD(S, Math.floor((2 * j * D) / (2 * N)))) }, { x: "Práctica: " + t, d: iso(addD(S, Math.floor(((2 * j + 1) * D) / (2 * N)))) }));
  else temas.forEach((t, j) => out.push({ x: "Estudiar " + t, d: iso(addD(S, Math.floor((j * D) / N))) }));
  return out.sort((a, b) => a.d.localeCompare(b.d));
}

// Archivo .ics para sumar la fecha al calendario del celular (con aviso el día anterior).
function icsFile(e) {
  const q = (t) => String(t).replace(/\\/g, "\\\\").replace(/[;,]/g, (m) => "\\" + m).replace(/\n/g, "\\n");
  const d = e.f.replace(/-/g, ""), stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const when = e.h ? `DTSTART:${d}T${e.h.replace(":", "")}00\r\nDURATION:PT2H` : `DTSTART;VALUE=DATE:${d}\r\nDTEND;VALUE=DATE:${iso(addD(parseD(e.f), 1)).replace(/-/g, "")}`;
  const desc = [e.nt, (e.ts || []).length ? "Plan: " + e.ts.map((t) => (t.ok ? "✓ " : "· ") + t.x).join(" / ") : ""].filter(Boolean).join("\n");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Mi Plan//Agenda//ES", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
    `UID:${uid("mp")}@mi-plan`, `DTSTAMP:${stamp}`, when, `SUMMARY:${q(evTitle(e) + " – " + evMat(e))}`, desc ? `DESCRIPTION:${q(desc)}` : "",
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${q(evTitle(e) + " – " + evMat(e))}`, "TRIGGER:-P1D", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].filter(Boolean).join("\r\n");
}
function downloadIcs(e) {
  const url = URL.createObjectURL(new Blob([icsFile(e)], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url; a.download = (evTitle(e) + " " + evMat(e)).normalize("NFD").replace(/[^\w ]+/g, "").trim().replace(/\s+/g, "-").slice(0, 60) + ".ics";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast("Abrí el archivo para agregarlo a tu calendario");
}

/* ---------- horas y simulador ---------- */
function horas() {
  const sum = (arr, f) => arr.reduce((s, i) => s + (i[f] || 0), 0), ok = (arr) => arr.filter((i) => stOf(i.c).s === "A");
  if (SLOT()) return { tot: sum(SEMI, "h"), apr: sum(ok(SEMI), "h"), crTot: sum(SEMI, "cr"), crApr: sum(ok(SEMI), "cr") };
  const oh = PLAN.optHoras || 60, req = optUnits();
  return { tot: sum(REQ, "h") + req * oh, apr: sum(ok(REQ), "h") + Math.min(req, ok(mineItems()).length) * oh };
}
const remaining = (k) => REQ.filter((i) => stOf(i.c).s !== "A").length + Math.max(0, optUnits() - k.optA);
let SIM = 8;
function simText() {
  const k = stats(), sum = k.gr.reduce((a, g) => a + g.n, 0), n = k.gr.length;
  const rem = remaining(k);
  if (!rem) return `Ya aprobaste todo: tu promedio final es ${fmt(k.avg)}.`;
  const t = +SIM;
  if (!(t >= 1 && t <= 10)) return "Ingresá un promedio entre 1 y 10.";
  const need = (t * (n + rem) - sum) / rem;
  const max = (sum + 10 * rem) / (n + rem);
  if (need > 10) return `No alcanza ni con 10 en todo: el promedio máximo al que podés llegar es ${fmt(max)}.`;
  if (need <= 4) return `Lo tenés asegurado: aunque apruebes con 4 las ${rem} que faltan, terminás con ${fmt((sum + 4 * rem) / (n + rem))} o más.`;
  return `Para recibirte con ${fmt(t)} necesitás promediar ${fmt(need)} en las ${rem} materias que te faltan.`;
}

/* ---------- piezas visuales ---------- */
// Engranaje industrial: el aro rojo marca el avance y el piñón rojo indica dónde vas.
function gearPath(cx, cy, n, ro, ri) {
  const step = (2 * Math.PI) / n, pts = [];
  for (let i = 0; i < n; i++) {
    const a = i * step;
    for (const [r, d] of [[ri, -0.27], [ro, -0.17], [ro, 0.17], [ri, 0.27]]) pts.push([cx + r * Math.cos(a + d * step), cy + r * Math.sin(a + d * step)]);
  }
  return "M" + pts.map((q) => q[0].toFixed(1) + " " + q[1].toFixed(1)).join("L") + "Z";
}
// Engranaje de dientes rectos y casi cuadrados, centrado en (0,0). Las medidas (flancos de 6°, cabeza 0,8 m,
// pie 1,25 m y dientes al 82 % del paso) se verificaron simulando el giro: los dos engranajes nunca se pisan.
// N dientes, módulo m; o = giro inicial en radianes (para que los dientes de dos engranajes encajen).
// Engranaje de dientes trapezoidales (flancos rectos). Medidas verificadas para que dos ruedas acopladas no se pisen.
function gearSq(N, m, o = 0) {
  const Rp = (N * m) / 2, Ra = Rp + 0.5 * m, Rf = Rp - 0.8 * m, t = Math.tan((20 * Math.PI) / 180);
  const half = (r) => ((0.88 * Math.PI * m) / 4 + (Rp - r) * t) / r;
  const P = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
  const pts = [], step = (2 * Math.PI) / N;
  for (let i = 0; i < N; i++) {
    const c = o + i * step;
    pts.push(P(Rf, c - half(Rf)), P(Ra, c - half(Ra)), P(Ra, c + half(Ra)), P(Rf, c + half(Rf)));
    const g0 = c + half(Rf), g1 = c + step - half(Rf);
    for (let k = 1; k < 4; k++) pts.push(P(Rf, g0 + ((g1 - g0) * k) / 4));
  }
  return "M" + pts.map((q) => q[0].toFixed(2) + " " + q[1].toFixed(2)).join("L") + "Z";
}
// Avance de carrera: anillo de progreso y dos engranajes cromados acoplados, con una fábrica en el centro.
// El relieve sale de copias desplazadas (luz arriba a la izquierda, espesor abajo a la derecha) que giran juntas.
function rotor(p) {
  const N1 = 14, N2 = 7, m = 192 / 21, R1 = (N1 * m) / 2, R2 = (N2 * m) / 2, phi = (145 * Math.PI) / 180;
  const sx = +(100 + (R1 + R2) * Math.cos(phi)).toFixed(2), sy = +(100 + (R1 + R2) * Math.sin(phi)).toFixed(2);
  const RR = 82, C = 2 * Math.PI * RR, end = -Math.PI / 2 + p * 2 * Math.PI;
  const g1 = gearSq(N1, m, phi), g2 = gearSq(N2, m, phi + Math.PI + Math.PI / N2);
  const o2 = `style="transform-origin:${sx}px ${sy}px"`;
  const layer = (cls, org, cx, cy, dx, dy, inner) => `<g transform="translate(${dx} ${dy})"><g class="${cls}" ${org}><g transform="translate(${cx} ${cy})">${inner}</g></g></g>`;
  const gear = (cls, org, cx, cy, d, face, extra) =>
    layer(cls, org, cx, cy, 2.4, 3.4, `<path d="${d}" fill="#0b0c0f"/>`) +
    layer(cls, org, cx, cy, -1.3, -1.5, `<path d="${d}" fill="#fbfcfd"/>`) +
    layer(cls, org, cx, cy, 0, 0, `<path d="${d}" fill="url(#${face})" stroke="rgba(40,44,50,.55)" stroke-width=".8" stroke-linejoin="round"/>${extra || ""}`);
  const bolts = (n, r, rad) => Array.from({ length: n }, (_, k) => { const a = (k * 2 * Math.PI) / n + Math.PI / n; return `<circle cx="${(r * Math.cos(a)).toFixed(1)}" cy="${(r * Math.sin(a)).toFixed(1)}" r="${rad}" fill="url(#bolt)" stroke="#3a3f46" stroke-width=".7"/>`; }).join("");
  const at = (cx, cy, r, attrs) => `<circle cx="${cx}" cy="${cy}" r="${r}" ${attrs}/>`;
  return `<svg class="rotor" viewBox="-20 -14 234 234" role="img" aria-label="Avance de carrera ${Math.round(p * 100)}%">
  <defs>
    <radialGradient id="chr1" cx="0" cy="0" r="${(R1 + 0.5 * m).toFixed(1)}" gradientUnits="userSpaceOnUse"><stop offset=".55" stop-color="#aeb4bc"/><stop offset=".72" stop-color="#d6dade"/><stop offset=".79" stop-color="#f4f6f8"/><stop offset=".86" stop-color="#c4c9d0"/><stop offset=".95" stop-color="#9ba2ab"/><stop offset="1" stop-color="#7d848d"/></radialGradient>
    <radialGradient id="chr2" cx="0" cy="0" r="${(R2 + 0.5 * m).toFixed(1)}" gradientUnits="userSpaceOnUse"><stop offset=".45" stop-color="#a7adb5"/><stop offset=".6" stop-color="#e9ecef"/><stop offset=".72" stop-color="#c0c6cd"/><stop offset=".9" stop-color="#959ca5"/><stop offset="1" stop-color="#767d86"/></radialGradient>
    <radialGradient id="ringc" cx="100" cy="100" r="47" gradientUnits="userSpaceOnUse"><stop offset=".76" stop-color="#8d949d"/><stop offset=".83" stop-color="#eef1f4"/><stop offset=".9" stop-color="#bcc2c9"/><stop offset="1" stop-color="#8a919a"/></radialGradient>
    <linearGradient id="shine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient>
    <linearGradient id="lip" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#a3a9b1"/><stop offset="1" stop-color="#2f3339"/></linearGradient>
    <linearGradient id="lipi" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f3339"/><stop offset=".5" stop-color="#8b929a"/><stop offset="1" stop-color="#f4f6f8"/></linearGradient>
    <radialGradient id="bolt" cx=".35" cy=".35" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#b4bac1"/><stop offset="1" stop-color="#5d636b"/></radialGradient>
    <linearGradient id="hubg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c3037"/><stop offset="1" stop-color="#121418"/></linearGradient>
    <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f5f7"/><stop offset="1" stop-color="#aab0b8"/></linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fdcff"/><stop offset="1" stop-color="#1b84b0"/></linearGradient>
    <clipPath id="hubc"><circle cx="100" cy="100" r="31"/></clipPath>
  </defs>
  <circle cx="100" cy="100" r="${RR}" fill="none" stroke="#24272c" stroke-width="8"/>
  ${p > 0 ? `<circle cx="100" cy="100" r="${RR}" fill="none" stroke="#1b84b0" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(p * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 100 100)"/>
  <circle cx="${(100 + RR * Math.cos(end)).toFixed(1)}" cy="${(100 + RR * Math.sin(end)).toFixed(1)}" r="5" fill="#dff4fd" stroke="#1b84b0" stroke-width="3"/>` : ""}
  ${gear("spin2", o2, sx, sy, g2, "chr2")}
  ${at(sx, sy, 21.5, 'fill="url(#shine)"')}${at(sx, sy, 18.5, 'fill="none" stroke="url(#lipi)" stroke-width="1.6"')}
  ${layer("spin2", o2, sx, sy, 0, 0, bolts(4, 14.5, 1.9))}
  ${at(sx, sy, 10, 'fill="#121418" stroke="url(#lip)" stroke-width="2.6"')}${at(sx, sy, 5, 'fill="url(#bolt)" stroke="#2f3339" stroke-width=".8"')}
  ${gear("spin", "", 100, 100, g1, "chr1")}
  ${at(100, 100, 54, 'fill="url(#shine)"')}${at(100, 100, 51.5, 'fill="none" stroke="url(#lipi)" stroke-width="2"')}
  ${at(100, 100, 42, 'fill="none" stroke="url(#ringc)" stroke-width="10"')}${at(100, 100, 47, 'fill="none" stroke="url(#lip)" stroke-width="1.3"')}
  ${layer("spin", "", 100, 100, 0, 0, bolts(7, 42, 2.3))}
  <circle cx="100" cy="100" r="35.2" fill="url(#hubg)" stroke="url(#lipi)" stroke-width="3"/>
  <circle cx="100" cy="100" r="33" fill="url(#hubg)"/>
  <g clip-path="url(#hubc)">
    <g class="smoke" fill="#c9ccd1"><circle cx="86" cy="80" r="2.4"/><circle cx="89" cy="75.5" r="3.1"/><circle cx="93.5" cy="72" r="2.4"/></g>
    <path d="M83 113V83.5h5.5V113Z" fill="url(#wall)"/><rect x="82.2" y="81.6" width="7.1" height="2.4" rx=".8" fill="#e6e8eb"/><rect x="83" y="88.5" width="5.5" height="1.9" fill="#1b84b0"/>
    <path d="M88.5 113V97.5L94.5 91.5v6L100.5 91.5v6L106.5 91.5v6h4.5V113Z" fill="url(#wall)"/>
    <path d="M94.5 91.5v6h-4.4ZM100.5 91.5v6h-4.4ZM106.5 91.5v6h-4.4Z" fill="url(#glass)"/>
    <g fill="#1d3f50"><rect x="90.4" y="101" width="3.8" height="4.4" rx=".5"/><rect x="96" y="101" width="3.8" height="4.4" rx=".5"/><rect x="101.6" y="101" width="3.8" height="4.4" rx=".5"/></g>
    <path d="M111 113v-11.5h7.5V113Z" fill="#c9ced5"/><path d="M110.3 101.8l4.45-3 4.45 3Z" fill="#e6e8eb"/><rect x="113" y="106.5" width="3.5" height="6.5" rx=".5" fill="#1b84b0"/>
    <rect x="79" y="113" width="42" height="2.2" rx="1.1" fill="#6b717a"/>
  </g>
</svg>`;
}
const wm = () => `<svg class="wm" viewBox="0 0 100 100" aria-hidden="true"><path d="${gearPath(50, 50, 12, 48, 40)}"/><circle cx="50" cy="50" r="16" fill="#121418"/></svg>`;
function scene() {
  let teeth = "";
  for (let i = 0; i < 5; i++) teeth += `l30 -18v18`;
  const win = [];
  for (let i = 0; i < 9; i++) win.push(`<rect x="${30 + i * 17}" y="88" width="9" height="11" rx="1.5" fill="${i % 3 === 1 ? "#4cb8e8" : "#f4f5f7"}" opacity="${i % 3 === 1 ? 0.8 : 0.18}"/>`);
  const boxes = [];
  for (let i = -6; i < 6; i++) boxes.push(`<g transform="translate(${i * 60 + 22} 112)"><rect width="18" height="14" rx="2" fill="${i % 2 ? "#1b84b0" : "#8d929a"}"/><path d="M9 0v14" stroke="rgba(0,0,0,.3)" stroke-width="2"/></g>`);
  const rollers = [];
  for (let x = 8; x < 360; x += 22) rollers.push(`<circle cx="${x}" cy="131" r="3"/>`);
  return `<svg class="scene" viewBox="0 0 360 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <g fill="#2a2d33" opacity=".7"><circle cx="218" cy="24" r="9"/><circle cx="230" cy="14" r="7"/><circle cx="244" cy="8" r="5"/></g>
  <path d="M20 112V80${teeth}V80h30v32Z" fill="#1d2026" stroke="#33373f" stroke-width="1.5" stroke-linejoin="round"/>${win.join("")}
  <rect x="210" y="34" width="16" height="78" fill="#1d2026" stroke="#33373f" stroke-width="1.5"/><rect x="210" y="42" width="16" height="6" fill="#1b84b0"/>
  <rect x="234" y="78" width="30" height="34" rx="6" fill="#23262c" stroke="#33373f" stroke-width="1.5"/><path d="M234 90h30M234 100h30" stroke="#33373f"/>
  <g class="rot"><path d="${gearPath(318, 82, 12, 30, 24)}" fill="#8d929a"/><circle cx="318" cy="82" r="9" fill="#121418"/></g>
  <g class="rotr"><path d="${gearPath(284, 50, 8, 16, 12)}" fill="#1b84b0"/><circle cx="284" cy="50" r="5" fill="#121418"/></g>
  <g class="belt">${boxes.join("")}</g>
  <rect x="0" y="126" width="360" height="10" rx="5" fill="#15171b" stroke="#3a3e46" stroke-width="1.5"/><g fill="#5c6068">${rollers.join("")}</g>
  </svg>`;
}
function lots(pts, req) {
  const base = Math.round(req / 25), n = Math.max(base, Math.ceil(pts / 25));
  return `<div class="lots">${Array.from({ length: n }, (_, i) => {
    const f = Math.max(0, Math.min(1, (pts - i * 25) / 25)), x = i >= base;
    return `<div class="lot${f >= 1 ? " full" : ""}${x ? " xtra" : ""}" data-tip="${x ? "Extra" : "Lote " + (i + 1)}: ${fmt(f * 25)} de 25 pts"><i style="height:${f * 100}%"></i><b class="${f ? "" : "mt"}">${f >= 1 ? "✓" : f ? fmt(f * 25) : "+25"}</b><small>${x ? "Extra" : "Lote " + (i + 1)}</small></div>`;
  }).join("")}</div>`;
}
const row = (i) => {
  // "A": aprobada sin nota (equivalencia); no entra en el promedio.
  const t = stOf(i.c), b = t.s === "A" ? (t.nota != null ? fmt(t.nota) : "A") : SL[t.s];
  const meta = [t.on && !i.extra ? "Cursaste: " + t.on : null, i.k || i.c, i.t || null, i.h ? i.h + " hs" : null, i.cr ? i.cr + " cr" : null, i.pts ? fmt(i.pts) + " pts" : null].filter(Boolean).join(" · ");
  const lock = t.s === "P" && hasReqs(i) && !canCursar(i);
  const nx = t.s !== "A" ? evOfMat(i.c)[0] : null;
  const ex = nx ? ` · <span class="exd">${esc(nx.e.k)} ${esc(fdate(nx.e.f))}</span>` : "";
  return `<button class="row" data-act="edit" data-c="${esc(i.c)}"><span class="dot ${t.s}"></span><span class="nm">${esc(i.n)}<small>${esc(meta)}${t.s === "A" && t.o ? " · " + esc(t.o) : ""}${ex}</small></span>${lock ? `<span class="lk" title="Te faltan correlativas">${I("lock", 16, 2)}</span>` : ""}<span class="badge ${t.s}">${b}</span></button>`;
};
const bar = (p) => `<div class="bar"><i style="width:${Math.max(0, Math.min(1, p)) * 100}%"></i></div>`;

/* ---------- vistas ---------- */
function vInicio() {
  const k = stats();
  const pend = PLAN.mods.map((m, mi) => ({ m, items: SEMI.filter((i) => i.mod === mi && stOf(i.c).s !== "A") })).find((x) => x.items.length);
  const first = nombre().split(" ")[0];
  const semAct = pend ? PLAN.mods.indexOf(pend.m) + 1 : 11;
  const it = ingBy("técnico"), ic = ingBy("coloquial"), R = PLAN.reglas || {};
  const alerts = [];
  if (it && R.ingTecnicoAntesSem && stOf(it.c).s !== "A" && semAct >= R.ingTecnicoAntesSem - 1) alerts.push(`Acreditá <b>Inglés Técnico</b> antes de empezar el ${R.ingTecnicoAntesSem}º semestre.`);
  if (ic && R.ingColoquialAntesSem && stOf(ic.c).s !== "A" && semAct >= R.ingColoquialAntesSem - 1) alerts.push(`Acreditá <b>Inglés Coloquial</b> antes de empezar el ${R.ingColoquialAntesSem}º semestre.`);
  const cor = hasCor();
  const disp = cor ? SEMI.filter((i) => i.kind === "ob" && stOf(i.c).s === "P" && canCursar(i)) : [];
  const bloq = cor ? SEMI.filter((i) => inSem(i) && stOf(i.c).s === "P" && !canCursar(i)).length : 0;
  // Optativas que se pueden cursar: primero las que tus correlativas habilitan, después las que no piden nada.
  const optOk = !cor ? [] : SLOT() ? SLOTS.filter((i) => stOf(i.c).s === "P" && canCursar(i))
    : OPT.filter((i) => stOf(i.c).s === "P" && canCursar(i)).sort((x, y) => (optCor(y) - optCor(x)) || (isMine(y.c) - isMine(x.c)));
  const optHab = SLOT() ? optOk : optOk.filter((i) => optCor(i) || isMine(i.c)), optLibres = optOk.length - optHab.length;
  const showInstall = !standalone() && (installEvt || IOS) && !localStorage.getItem("miplan:noinstall");
  const pct = Math.round(k.pct * 100);
  const hb = (v, label, a, b2, unit) => `<a class="hb" href="#${v}"><span>${label}</span><b>${a}<small>/${b2}${unit || ""}</small></b>${bar(b2 ? a / b2 : 0)}</a>`;
  const panel = `<section class="card hero">
    <div class="htop"><div><h1>Avance de carrera</h1><div class="big"><span data-count="${pct}">${pct}</span><small>%</small></div><p>${k.done ? `${fmt(k.done)} de ${k.total} ${unid()}` : "Cargá tus notas para ver tu avance"}</p><div class="hbtns"><button class="btn" data-act="go" data-v="plan">Ver plan ${I("arr", 18, 2)}</button>${k.aprob ? `<a class="shb" href="#compartir" aria-label="Compartir mi avance" title="Compartir mi avance">${I("share", 20, 2)}</a>` : ""}</div></div>${rotor(k.pct)}</div>
    <div class="hbody">
      <div class="hst">
        <button class="on" data-act="go" data-v="plan" data-f="A"><b data-count="${k.aprob}">${k.aprob}</b><small>Aprobadas</small></button>
        <button data-act="go" data-v="plan" data-f="C"><b data-count="${k.enCurso}">${k.enCurso}</b><small>En curso</small></button>
        <button data-act="go" data-v="plan" data-f="P"><b data-count="${k.pend}">${k.pend}</b><small>Pendientes</small></button>
        <a href="#estadisticas"><b>${fmt(k.avg)}</b><small>Promedio</small></a>
      </div>
      <div class="hbars">${hb("plan", "Obligatorias", k.oblA, OB.length)}${hb("ingles", "Inglés", k.ingA, ING.length)}${hb("optativas", "Optativas", fmt(k.pts), k.req, SLOT() ? "" : " pts")}</div>
      <div class="hfoot">${pend ? `<button data-act="go" data-v="plan" data-f="all">${I("pin", 16, 2)}<span><b>${esc(pend.m.name)}</b> · te falta${pend.items.length > 1 ? "n" : ""} ${pend.items.length}</span></button>` : `<span>${I("check", 16, 2)} <b>Obligatorias completas</b></span>`}
        ${bloq ? `<button data-act="go" data-v="plan" data-f="P">${I("lock", 15, 2)}<span>${bloq} bloqueada${bloq > 1 ? "s" : ""} por correlativas</span></button>` : ""}
        <a href="#estadisticas" class="more">Estadísticas ${I("chev", 14, 2)}</a></div>
    </div></section>`;
  const optRows = (l) => l.map((i) => row(i).replace('<span class="nm">', '<span class="nm"><span class="kt kop">Optativa</span> ')).join("");
  const puedes = disp.length || optOk.length ? `<div class="sec"><h2>Podés cursar</h2><small class="mute">según correlativas</small></div>
    <section class="card mod pc"><div class="pcl">${disp.slice(0, 6).map(row).join("")}</div>${disp.length > 6 ? `<a class="note lnk" href="#plan" data-act="go" data-v="plan" data-f="P">Y ${disp.length - 6} obligatoria${disp.length - 6 > 1 ? "s" : ""} más en el plan</a>` : ""}
    ${optOk.length ? `<details class="optd"${disp.length ? "" : " open"}><summary><span class="kt kop">Optativas</span><span class="st">${optHab.length ? `${optHab.length} habilitada${optHab.length > 1 ? "s" : ""} por tus correlativas` : `${optOk.length} disponible${optOk.length > 1 ? "s" : ""}`}${optLibres && optHab.length ? ` · ${optLibres} sin correlativas` : ""}</span>${I("chev", 16, 2)}</summary>
      <div class="optl">${optRows(optHab.length ? optHab : optOk.slice(0, 12))}</div>
      ${!SLOT() && optLibres ? `<a class="note lnk" href="#optativas">${optHab.length ? `Ver las ${optLibres} optativas sin correlativas` : `Ver las ${optOk.length} en el catálogo`} ${I("chev", 14, 2)}</a>` : ""}</details>` : ""}</section>` : "";
  return `${showInstall ? `<div class="card banner"><img src="/icons/logo-96.png" alt=""><p><b>Instalá la app</b>Tenela en tu pantalla de inicio como cualquier app.</p><button class="btn" data-act="install" style="min-height:40px;padding:0 14px">Instalar</button><button class="x" data-act="noinstall" aria-label="Cerrar">×</button></div>` : ""}
  <div class="dash"><div class="dcol ca">
  <button class="chip o1" data-act="go" data-v="perfil">${I("cap", 26, 1.6)}<span><small>${first ? "Hola, " + esc(first) : "Mi carrera"}</small><strong>${esc(PLAN.carrera)} · ${esc(PLAN.plan)}</strong></span></button>
  ${Object.values(DOC.items).filter((e) => !e.del).length < 3 ? `<a class="card imp o2" href="#importar">${I("up", 26, 1.8)}<span><b>¿Ya venís cursando?</b>Cargá el PDF de tu historia académica de SIU Guaraní y tu avance se completa solo.</span>${I("chev", 18, 2)}</a>` : ""}
  <div class="o3">${panel}</div>
  <div class="o6">${puedes}</div>
  </div><div class="dcol cb">
  <div class="o4">${agWidget()}${plWidget()}</div>
  ${alerts.length ? `<div class="o5">${alerts.map((a) => `<button class="card alert" data-act="go" data-v="ingles">${I("warn", 22, 2)}<span>${a} <small>${esc(PLAN.ordCorta)}</small></span></button>`).join("")}</div>` : ""}
  <div class="o7 acc"><button class="btn wide" data-act="pick">Registrar nota ${I("arr", 22, 2)}</button>
    <div class="qa">${k.aprob ? `<a class="card" href="#compartir">${I("share", 20, 2)}<span>Compartir mi avance</span></a>` : ""}<a class="card" href="#estadisticas">${I("gear", 20, 2)}<span>Estadísticas</span></a><button class="card" data-act="evnew">${I("cal", 20, 2)}<span>Agendar fecha</span></button><a class="card" href="#importar">${I("up", 20, 2)}<span>Importar historia</span></a></div></div>
  </div></div>`;
}

/* ---------- agenda: parciales, finales y entregas ---------- */
const cdBox = (d, sm) => `<span class="cd${d <= 3 ? " hot" : ""}${sm ? " sm" : ""}">${d === 0 ? "<b>Hoy</b>" : `<b>${d}</b><small>${d === 1 ? "día" : "días"}</small>`}</span>`;
const ktag = (k) => `<span class="kt k${EV_KINDS.indexOf(k)}">${esc(k)}</span>`;
const pbar = (e) => (e.ts && e.ts.length ? `<span class="pb"><span><i style="width:${(tsDone(e) / e.ts.length) * 100}%"></i></span><em>${isEntrega(e.k) ? "Plan de trabajo" : "Plan de estudio"} ${tsDone(e)}/${e.ts.length}</em></span>` : "");
const cuando = (e) => fdate(e.f) + (e.h ? " · " + e.h + " hs" : "");
// Próximos 14 días, con un punto en los días que tienen algo (se ve en la computadora).
function weekStrip(L) {
  const t0 = today0(), cells = [];
  for (let n = 0; n < 14; n++) {
    const d = addD(t0, n), f = iso(d), evs = L.filter((x) => x.e.f === f);
    const tip = evs.map((x) => `${x.e.k} · ${evMat(x.e)}`).join(" / ");
    cells.push(`<span class="wd${n === 0 ? " hoy" : ""}${evs.length ? " ev" : ""}${d.getDay() === 0 || d.getDay() === 6 ? " fin" : ""}"${tip ? ` title="${esc(tip)}"` : ""}><small>${"DLMMJVS"[d.getDay()]}</small><b>${d.getDate()}</b><i></i></span>`);
  }
  return `<div class="wk" aria-hidden="true">${cells.join("")}</div>`;
}
// Inicio: lo próximo en poco espacio. Tocándolo se abre la agenda completa.
function agWidget() {
  const L = evUpcoming(), td = todayTasks().filter((t) => !t.ok);
  if (!L.length && projs().length) return "";
  if (!L.length) return `<button class="card agw0" data-act="evnew">${I("cal", 22, 1.8)}<span><b>Agendá parciales, finales y entregas</b>Y armá un plan para llegar bien</span><span class="add">+</span></button>`;
  const [a, ...rest] = L;
  return `<div class="sec"><h2>Próximos</h2><button data-act="evnew">+ Agregar</button></div>
  <a class="card agw" href="#agenda">
    <div class="agn">${cdBox(a.d)}<span class="nm">${esc(evMat(a.e))}<small>${ktag(a.e.k)} ${a.e.n ? esc(a.e.n) + " · " : ""}${esc(cuando(a.e))}</small>${pbar(a.e)}</span></div>
    ${rest.slice(0, 2).map((x) => `<div class="agm"><span class="dd${x.d <= 3 ? " hot" : ""}">${x.d === 0 ? "Hoy" : x.d === 1 ? "Mañana" : x.d + " días"}</span><span class="mn">${esc(evMat(x.e))}</span><small>${esc(x.e.k)} · ${esc(fcorta(x.e.f))}</small></div>`).join("")}
    ${td.length ? `<div class="agtd">${I("check", 16, 2)}<span><b>Para hoy:</b> ${esc(td[0].x)}${td.length > 1 ? ` <em>y ${td.length - 1} más</em>` : ""}</span></div>` : ""}
    ${weekStrip(L)}
    <div class="agft">${L.length > 3 ? `${L.length - 3} más · ` : ""}Ver todo ${I("chev", 14, 2)}</div>
  </a>`;
}
const tkRow = (t, evId, sub) => `<button class="tk${t.ok ? " ok" : ""}" data-act="tktog" data-e="${esc(evId)}" data-i="${esc(t.i)}" aria-pressed="${!!t.ok}"><span class="bx">${I("check", 14, 2.6).replace(/<circle[^>]*>/, "")}</span><span class="nm">${esc(t.x)}<small>${sub}</small></span></button>`;
const evRow = (x) => `<button class="evr${x.e.ok || x.d < 0 ? " past" : ""}" data-act="evopen" data-e="${esc(x.id)}">${x.d >= 0 && !x.e.ok ? cdBox(x.d) : `<span class="cd">${x.e.ok ? I("check", 20, 2) : `<b>${esc(fcorta(x.e.f).split(" ")[0])}</b><small>${esc(fcorta(x.e.f).split(" ").slice(1).join(" "))}</small>`}</span>`}<span class="nm">${esc(evMat(x.e))}<small>${ktag(x.e.k)} ${x.e.n ? esc(x.e.n) + " · " : ""}${esc(cuando(x.e))}</small>${pbar(x.e)}</span>${I("chev", 16, 2)}</button>`;
function vFechas() {
  const up = evUpcoming(), td = todayTasks();
  const past = evAll().filter((x) => x.d < 0 || x.e.ok).sort((a, b) => byWhen(b, a)).slice(0, 40);
  const groups = [["Esta semana", (d) => d <= 6], ["Próximas semanas", (d) => d > 6 && d <= 30], ["Más adelante", (d) => d > 30]]
    .map(([t, fn]) => [t, up.filter((x) => fn(x.d))]).filter(([, l]) => l.length);
  return `<p class="lead">Parciales, finales y entregas. Tocá uno para ver el detalle, armar tu plan de estudio o sumarlo al calendario del celular.</p>
  ${td.length ? `<div class="sec"><h2>Para hoy</h2><small class="mute">${td.filter((t) => t.ok).length} de ${td.length} hechas</small></div><section class="card tks">${td.map((t) => tkRow(t, t.ev, `${esc(evMat(t.e))} · ${esc(t.e.k)} ${esc(fcorta(t.e.f))}${t.late ? ' · <span class="late">atrasada</span>' : ""}`)).join("")}</section>` : ""}
  ${groups.map(([t, l]) => `<div class="sec"><h2>${t}</h2></div><section class="card evs">${l.map(evRow).join("")}</section>`).join("")}
  ${!up.length ? `<section class="card agempty">${I("cal", 34, 1.5)}<b>No tenés nada agendado</b><span>Cargá tus parciales, finales, recuperatorios y entregas de TP. Te mostramos cuántos días faltan y te ayudamos a repartir el estudio.</span><button class="btn" data-act="evnew">Agendar la primera fecha</button></section>` : ""}
  ${past.length ? `<details class="pastd"><summary>Pasados y hechos (${past.length})</summary><section class="card evs">${past.map(evRow).join("")}</section></details>` : ""}`;
}

/* hoja de una fecha agendada */
function openEv(id, c) {
  const e = id ? DOC.ev[id] : null;
  const def = c || "";
  EV = e ? { id, isNew: false, c: e.c || (e.on ? "__otra" : ""), on: e.on || "", k: e.k, n: e.n || "", f: e.f, h: e.h || "", nt: e.nt || "", ok: !!e.ok, ts: (e.ts || []).map((t) => ({ ...t })), gen: null }
    : { id: uid("e"), isNew: true, c: def, on: "", k: "Parcial", n: "", f: "", h: "", nt: "", ok: false, ts: [], gen: null };
  drawEv(true);
}
function matOptions(sel) {
  const list = allItems().filter((i) => stOf(i.c).s !== "A" || i.c === sel);
  const nm = (i) => (stOf(i.c).on && i.kind === "sl" ? stOf(i.c).on : i.n);
  const grp = (t, l) => (l.length ? `<optgroup label="${t}">${l.map((i) => `<option value="${esc(i.c)}" ${i.c === sel ? "selected" : ""}>${esc(nm(i))}</option>`).join("")}</optgroup>` : "");
  const cur = list.filter((i) => ["C", "R"].includes(stOf(i.c).s)), rest = list.filter((i) => !["C", "R"].includes(stOf(i.c).s));
  return `<option value="" ${!sel ? "selected" : ""} disabled>Elegí la materia</option>${grp("Cursando y regulares", cur)}${grp("Otras del plan", rest)}<option value="__otra" ${sel === "__otra" ? "selected" : ""}>Otra (escribir el nombre)</option>`;
}
function drawEv(first) {
  const st = sh.scrollTop, ent = isEntrega(EV.k), past = EV.f && dias(EV.f) < 0;
  const ts = EV.ts.map((t, n) => ({ t, n })).sort((a, b) => (a.t.d || "9").localeCompare(b.t.d || "9") || a.n - b.n);
  const hoy = iso(today0());
  const gen = EV.gen ? `<div class="genp"><b>${ent ? "Plan de trabajo automático" : "Plan de estudio automático"}</b>
    <label class="lbl" for="gtem">${ent ? "Partes del trabajo" : "Temas o unidades que entran"} <small class="src">uno por renglón</small></label>
    <textarea class="inp ta" id="gtem" rows="4" placeholder="${ent ? "Investigación\nCálculos\nInforme" : "Unidad 1\nUnidad 2\nUnidad 3"}">${esc(EV.gen.tem)}</textarea>
    <label class="lbl" for="gini">Empiezo el</label><input class="inp" id="gini" type="date" value="${esc(EV.gen.ini)}">
    ${ent ? "" : `<label class="tgl"><input type="checkbox" id="grep" ${EV.gen.rep ? "checked" : ""}><span>Dejar el día anterior para repaso general</span></label>`}
    <p class="hint">Repartimos los temas entre los días que quedan${ent ? " hasta la entrega" : " hasta el examen"}. Después podés editar, tachar o borrar cada tarea.${EV.ts.some((t) => !t.ok) ? " Reemplaza las tareas sin hacer." : ""}</p>
    <div class="sbtn"><button class="btn ghost" data-act="evgenx">Cancelar</button><button class="btn" data-act="evgen">Armar plan</button></div></div>`
    : `<button class="btn ghost full gbtn" data-act="evgenopen">${I("gear", 18, 2)} ${EV.ts.length ? "Rearmar" : "Armar"} ${ent ? "plan de trabajo" : "plan de estudio"} automático</button>`;
  openSheet(`<h3>${EV.isNew ? "Agendar fecha" : esc(evTitle(EV))}</h3><div class="code">${EV.isNew ? "Parcial, final, recuperatorio o entrega" : esc(EV.c === "__otra" ? EV.on : EV.c && BY[EV.c] ? evMat(EV) : "") + (EV.f ? " · " + esc(cuando(EV)) + " · " + (past ? "ya pasó" : enDias(dias(EV.f))) : "")}</div>
  <label class="lbl" for="evc">Materia</label><select class="inp" id="evc">${matOptions(EV.c)}</select>
  ${EV.c === "__otra" ? `<input class="inp" id="evon" maxlength="80" placeholder="Nombre de la materia o actividad" value="${esc(EV.on)}" style="margin-top:8px">` : ""}
  <span class="lbl">Tipo</span><div class="kchips">${EV_KINDS.map((k) => `<button data-act="evk" data-k="${k}" class="${EV.k === k ? "on" : ""}">${k}</button>`).join("")}</div>
  <div class="two"><div><label class="lbl" for="evf">Fecha</label><input class="inp" id="evf" type="date" value="${esc(EV.f)}"></div><div><label class="lbl" for="evh">Hora <small class="src">opcional</small></label><input class="inp" id="evh" type="time" value="${esc(EV.h)}"></div></div>
  <label class="lbl" for="evn">Detalle <small class="src">opcional</small></label><input class="inp" id="evn" maxlength="60" placeholder="${ent ? "Ej.: TP 2 – Balance de masa" : "Ej.: 1er parcial – Unidades 1 a 3"}" value="${esc(EV.n)}">
  <label class="lbl" for="evnt">Notas <small class="src">opcional</small></label><textarea class="inp ta" id="evnt" maxlength="400" rows="2" placeholder="Aula, qué entra, qué llevar…">${esc(EV.nt)}</textarea>
  <div class="plh"><span>${ent ? "Plan de trabajo" : "Plan de estudio"}</span>${EV.ts.length ? `<small>${EV.ts.filter((t) => t.ok).length} de ${EV.ts.length} hechas</small>` : ""}</div>
  ${ts.length ? `<div class="tklist">${ts.map(({ t, n }) => `<div class="tkr${t.ok ? " ok" : ""}"><button class="bx" data-act="evtk" data-n="${n}" aria-label="${t.ok ? "Desmarcar" : "Marcar como hecha"}" aria-pressed="${!!t.ok}">${I("check", 14, 2.6).replace(/<circle[^>]*>/, "")}</button><span class="nm">${esc(t.x)}${t.d ? `<small class="${t.d < hoy && !t.ok ? "late" : ""}">${t.d === hoy ? "Hoy" : esc(fdate(t.d))}</small>` : ""}</span><button class="x" data-act="evtkdel" data-n="${n}" aria-label="Borrar tarea">×</button></div>`).join("")}</div>` : `<p class="hint">Sumá tareas para organizarte (leer apuntes, resolver la guía, hacer el TP…) o armá un plan automático.</p>`}
  <div class="tkadd"><input class="inp" id="tkx" maxlength="120" placeholder="Nueva tarea"><input class="inp" id="tkd" type="date" aria-label="Día de la tarea" value="${esc(EV.tkd || "")}"><button class="add" data-act="evtkadd" aria-label="Agregar tarea">+</button></div>
  ${gen}
  ${!EV.isNew ? `<label class="tgl"><input type="checkbox" id="evok" ${EV.ok ? "checked" : ""}><span>${ent ? "Ya lo entregué" : "Ya lo rendí"}</span></label>` : ""}
  <div class="err" id="everr"></div>
  <div class="sbtn"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="evsave">Guardar</button></div>
  ${!EV.isNew ? `<button class="presume" data-act="evics">${I("cal", 18, 2)} Agregar al calendario del celular</button>
  ${past && EV.c && BY[EV.c] && stOf(EV.c).s !== "A" ? `<button class="presume" data-act="edit" data-c="${esc(EV.c)}">${I("check", 18, 2)} ¿Cómo te fue? Cargá el resultado</button>` : ""}
  <button class="danger" data-act="evdel">Eliminar esta fecha</button>` : ""}`);
  if (!first) sh.scrollTop = st;
}
function readEv() {
  const v = (id) => { const el = document.getElementById(id); return el ? el.value : null; };
  const c = v("evc"); if (c != null) EV.c = c;
  const on = v("evon"); if (on != null) EV.on = on;
  for (const [id, k] of [["evf", "f"], ["evh", "h"], ["evn", "n"], ["evnt", "nt"]]) { const x = v(id); if (x != null) EV[k] = x; }
  const ok = $("#evok"); if (ok) EV.ok = ok.checked;
  const tkd = v("tkd"); if (tkd != null) EV.tkd = tkd;
  if (EV.gen) { const t = v("gtem"), i = v("gini"), r = $("#grep"); if (t != null) EV.gen.tem = t; if (i != null) EV.gen.ini = i; if (r) EV.gen.rep = r.checked; }
}
function saveEv() {
  readEv();
  const err = $("#everr");
  if (!EV.c) { err.textContent = "Elegí la materia."; return; }
  if (EV.c === "__otra" && !EV.on.trim()) { err.textContent = "Escribí el nombre de la materia o actividad."; return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(EV.f)) { err.textContent = "Elegí la fecha."; return; }
  const pend = ($("#tkx") || {}).value;
  if (pend && pend.trim()) EV.ts.push({ i: uid("t").slice(-10), x: pend.trim().slice(0, 120), d: EV.tkd || "", ok: false });
  const e = { k: EV.k, f: EV.f };
  if (EV.c === "__otra") e.on = EV.on.trim().slice(0, 80); else e.c = EV.c;
  if (EV.n.trim()) e.n = EV.n.trim().slice(0, 60);
  if (EV.h) e.h = EV.h;
  if (EV.nt.trim()) e.nt = EV.nt.trim().slice(0, 400);
  if (EV.ok) e.ok = true;
  if (EV.ts.length) e.ts = EV.ts.slice(0, 60);
  const id = EV.id, isNew = EV.isNew;
  closeSheet();
  setEv(id, e, `${isNew ? "Agendado" : "Guardado"}: ${e.k} de ${evMat(e)} · ${fdate(e.f)}`, true);
}
function toggleTask(evId, ti) {
  const e = DOC.ev[evId]; if (!e || e.del) return;
  const ts = (e.ts || []).map((t) => (t.i === ti ? { ...t, ok: !t.ok } : t));
  const t = ts.find((x) => x.i === ti);
  setEv(evId, { ...e, ts }, t && t.ok ? "¡Bien! Tarea hecha" : "", !!(t && t.ok));
}

/* ---------- planificador: calendario pintado por tipo de día, tareas y niveles por materia ---------- */
const PL = { p: "all", bp: "", tab: "plan", m: "", brush: null };
try { Object.assign(PL, JSON.parse(localStorage.getItem("miplan:pl") || "{}"), { brush: null, m: "" }); } catch { /* sin almacenamiento */ }
const savePL = () => { try { localStorage.setItem("miplan:pl", JSON.stringify({ p: PL.p, bp: PL.bp, tab: PL.tab })); } catch { /* sin almacenamiento */ } };
let DY = null, PE = null, AU = null, RG = null, DRAG = null;
const MES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const CK = I("check", 14, 2.6).replace(/<circle[^>]*>/, "");
const tid = () => (Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 8)).slice(0, 10);
const projOf = (pid) => (pid && DOC.pp && DOC.pp[pid] && !DOC.pp[pid].del ? { id: pid, ...DOC.pp[pid] } : null);
const projs = () => Object.entries(DOC.pp || {}).filter(([, p]) => p && !p.del).map(([id, p]) => ({ id, ...p })).sort((a, b) => (a.cr || a.t) - (b.cr || b.t));
const pdAll = () => Object.entries(DOC.pd || {}).filter(([, e]) => e && !e.del && e.f && DT[e.k] && (!e.p || projOf(e.p))).map(([id, e]) => ({ id, e }));
const pdOf = (pid) => pdAll().filter((x) => (x.e.p || "") === pid);
const dayId = (pid, f) => "d-" + (pid || "g") + "-" + f.replace(/-/g, "");
const pcol = (p) => (p ? PCOL[p.col || 0] : "#c9ccd1");
const pAb = (p) => (p ? p.ab : "Gral");
const pNm = (p) => (p ? p.n : "General");
const kl = (p) => (p.k === "Otro" ? "examen" : p.k.toLowerCase());
const hoyS = () => iso(today0());
const flarga = (f) => { const s = parseD(f).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }); return s[0].toUpperCase() + s.slice(1); };
const rel = (f) => { const d = dias(f); return d === 0 ? "Hoy" : d === 1 ? "Mañana" : d === -1 ? "Ayer" : d > 0 ? `En ${d} días` : `Hace ${-d} días`; };
const pOrder = () => { const m = new Map(projs().map((p, i) => [p.id, i])); return (x) => (x.e.p ? (m.get(x.e.p) ?? 98) + 1 : 0); };
const pbadge = (p, cls = "") => `<span class="pab${cls}" style="--pc:${pcol(p)}">${esc(pAb(p))}</span>`;
const dpill = (k, txt) => `<span class="dpill" style="--c:${DT[k].c}">${txt || DT[k].n}</span>`;
const nmOf = (i) => (stOf(i.c).on && i.kind === "sl" ? stOf(i.c).on : i.n);
const tkDates = () => { const out = []; for (const x of pdAll()) for (const t of x.e.ts || []) if (t.ok && t.dn) out.push(t.dn); return out; };
function examOf(pid) {
  const L = pdOf(pid).filter((x) => x.e.k === "ex").sort((a, b) => a.e.f.localeCompare(b.e.f)), h = hoyS();
  return L.find((x) => x.e.f >= h) || L[L.length - 1] || null;
}
function pStats(p) {
  const h = hoyS(), days = pdOf(p.id), ex = examOf(p.id), lim = ex && ex.e.f >= h ? ex.e.f : "9999";
  const tot = {}, rem = {};
  let td = 0, tt = 0, sb = 0;
  for (const x of days) {
    tot[x.e.k] = (tot[x.e.k] || 0) + 1;
    if (x.e.f >= h && x.e.f <= lim) rem[x.e.k] = (rem[x.e.k] || 0) + 1;
    for (const t of x.e.ts || []) { tt++; if (t.ok) td++; }
  }
  const tm = p.tm || [];
  for (const t of tm) for (let j = 0; j < 4; j++) if ((t.b || 0) & (1 << j)) sb++;
  return { days, ex, tot, rem, td, tt, sb, tm, lv: level(xpOf(p, days, h)), prep: tm.length ? sb / (tm.length * 4) : tt ? td / tt : 0 };
}
// A quién se le pinta: en una materia, a ella; en la vista general, a la elegida en "Pintar para".
function brushTarget() {
  if (PL.p !== "all" && projOf(PL.p)) return PL.p;
  if (PL.bp === "g") return "";
  if (projOf(PL.bp)) return PL.bp;
  const P = projs();
  return P.length ? P[0].id : "";
}

function vAgenda() {
  const n = evUpcoming().length, P = projs();
  const tabs = [["plan", "Planificador", P.length ? `${P.length} materia${P.length > 1 ? "s" : ""}` : "Calendario"], ["fechas", "Fechas", n ? `${n} próxima${n > 1 ? "s" : ""}` : "Agenda"]];
  return `<div class="ttlrow"><h1 class="ttl">Próximos</h1>${PL.tab === "fechas" ? `<button class="btn sm" data-act="evnew">+ Agregar</button>` : `<button class="btn sm" data-act="pnew">+ Materia</button>`}</div>
  <div class="ctabs two" role="tablist">${tabs.map(([v, l, s]) => `<a href="#agenda" data-act="agtab" data-t="${v}" role="tab" class="${PL.tab === v ? "on" : ""}"${PL.tab === v ? ' aria-selected="true"' : ""}><b>${l}</b><small>${s}</small></a>`).join("")}</div>
  ${PL.tab === "fechas" ? `<div class="narrow">${vFechas()}</div>` : vPlanner()}`;
}
function vPlanner() {
  const P = projs();
  if (PL.p !== "all" && !projOf(PL.p)) PL.p = "all";
  const pr = projOf(PL.p);
  const chips = `<div class="pchips">${[`<button class="pch${pr ? "" : " on"}" data-act="psel" data-p="all">${I("cal", 16, 2)} Todas</button>`]
    .concat(P.map((p) => `<button class="pch${pr && pr.id === p.id ? " on" : ""}" data-act="psel" data-p="${p.id}">${pbadge(p, " sm")}${esc(p.n)}</button>`)).join("")}<button class="pch add" data-act="pnew">+ Nueva</button></div>`;
  return chips + (pr ? vProj(pr) : vAll(P));
}
function vAll(P) {
  const intro = `<section class="card pintro">${I("brush", 30, 1.6)}<b>Planificá tus exámenes a tu manera</b>
    <ol><li><b>Creá la materia</b> que vas a preparar, con la fecha del examen.</li><li><b>Pintá los días</b> del calendario: estudio, práctica, repaso, autoevaluación, descanso…</li><li><b>Cargá el temario</b> y la app reparte las tareas en cada día. Tachalas y subí de nivel.</li></ol>
    <button class="btn" data-act="pnew">Crear mi primera planificación</button></section>`;
  return `<div class="plg"><div class="a-hoy">${P.length ? hoyCard(null) : intro}</div>
  ${P.length ? `<div class="a-cards"><div class="sec"><h2>Tus materias</h2><button data-act="pdf" data-p="all">${I("dl", 14, 2)} Exportar PDF</button></div><div class="pcards">${P.map(projCard).join("")}</div></div>` : ""}
  <div class="a-cal">${calCard(null)}</div><div class="a-next">${nextDays(null)}</div></div>`;
}
function projCard(p) {
  const s = pStats(p), ex = s.ex, d = ex ? dias(ex.e.f) : null;
  return `<button class="card pcard" data-act="psel" data-p="${p.id}" style="--pc:${pcol(p)}">${pbadge(p)}
  <span class="pci"><b>${esc(p.n)}</b><small>${esc(p.k)}${ex ? " · " + esc(fdate(ex.e.f)) : " · sin fecha de examen"}</small>
  <span class="plvl">Nivel ${s.lv.l} · ${esc(s.lv.n)} · ${Math.round(s.prep * 100)}% preparado</span>${bar(s.prep)}
  <span class="pmini">${["es", "pr", "tp", "re", "ev"].filter((k) => s.rem[k]).map((k) => `<i style="--c:${DT[k].c}">${s.rem[k]} ${DT[k].s.toLowerCase()}</i>`).join("") || "<i>Sin días pintados por delante</i>"}</span></span>
  ${ex && d >= 0 ? cdBox(d, true) : ""}</button>`;
}
const ptk = (id, t, sub) => `<button class="tk${t.ok ? " ok" : ""}" data-act="pdtk" data-id="${esc(id)}" data-i="${esc(t.i)}" aria-pressed="${!!t.ok}"><span class="bx">${CK}</span><span class="nm">${esc(t.x)}${sub ? `<small>${sub}</small>` : ""}</span></button>`;
// Checklist de hoy (y lo atrasado de las últimas dos semanas). pid null = todas las materias.
function hoyCard(pid) {
  const h = hoyS(), lim = iso(addD(today0(), -14)), o = pOrder(), showP = pid == null;
  const L = pdAll().filter((x) => pid == null || (x.e.p || "") === pid);
  const today = L.filter((x) => x.e.f === h).sort((a, b) => o(a) - o(b));
  const late = [];
  for (const x of L) if (x.e.f < h && x.e.f >= lim) for (const t of x.e.ts || []) if (!t.ok) late.push({ x, t });
  late.sort((a, b) => a.x.e.f.localeCompare(b.x.e.f));
  const r = streak(tkDates(), today0());
  let ok = 0, tot = 0;
  for (const x of today) for (const t of x.e.ts || []) { tot++; if (t.ok) ok++; }
  const blocks = today.map((x) => {
    const p = projOf(x.e.p), ts = x.e.ts || [];
    return `<div class="phd"><button class="phdh" data-act="pday" data-day="${h}">${showP ? pbadge(p, " sm") : ""}${dpill(x.e.k)}<span class="phn">${showP ? esc(pNm(p)) : ""}</span>${I("chev", 14, 2)}</button>
    ${ts.length ? ts.map((t) => ptk(x.id, t, "")).join("") : x.e.k === "de" ? `<p class="hint">Día de descanso: recargá energía.</p>` : `<button class="phadd" data-act="pday" data-day="${h}">+ Agregar tareas para hoy</button>`}</div>`;
  }).join("");
  return `<section class="card phoy"><div class="phh"><b>Hoy</b><small>${esc(flarga(h))}</small>${r ? `<span class="streak" title="Días seguidos con tareas hechas">${I("fire", 14, 2)} ${r} día${r > 1 ? "s" : ""}</span>` : ""}${tot ? `<span class="mute">${ok}/${tot}</span>` : ""}</div>
  ${blocks || `<p class="phempty">Hoy no tenés nada planificado${showP ? "" : " para esta materia"}. <button class="lnk2" data-act="pday" data-day="${h}">Planificar hoy</button></p>`}
  ${late.length ? `<div class="phlate"><div class="phh sm"><b class="late">Atrasadas (${late.length})</b><button class="lnk2" data-act="plate" data-p="${showP ? "all" : esc(pid)}">Pasarlas a hoy</button></div>${late.slice(0, 6).map(({ x, t }) => ptk(x.id, t, `${showP ? esc(pAb(projOf(x.e.p))) + " · " : ""}${esc(fdate(x.e.f))}`)).join("")}${late.length > 6 ? `<p class="hint">Y ${late.length - 6} más</p>` : ""}</div>` : ""}</section>`;
}
function calCard(pr) {
  const h = hoyS();
  if (!/^\d{4}-\d{2}$/.test(PL.m)) PL.m = h.slice(0, 7);
  const [y, m] = PL.m.split("-").map(Number), off = (new Date(y, m - 1, 1).getDay() + 6) % 7, nd = new Date(y, m, 0).getDate();
  const o = pOrder(), byD = {}, evD = {}, cnt = {};
  for (const x of pdAll()) {
    if (pr && x.e.p && x.e.p !== pr.id) continue;
    (byD[x.e.f] ||= []).push(x);
    if (x.e.f >= h && (!pr || x.e.p === pr.id)) cnt[x.e.k] = (cnt[x.e.k] || 0) + 1;
  }
  for (const x of evAll()) if (!pr || (pr.c && x.e.c === pr.c)) (evD[x.e.f] ||= []).push(x.e);
  const cells = [];
  for (let i = 0; i < off; i++) cells.push(`<span class="pc emp"></span>`);
  for (let d = 1; d <= nd; d++) {
    const f = `${PL.m}-${String(d).padStart(2, "0")}`, L = (byD[f] || []).sort((a, b) => o(a) - o(b));
    const rest = L.some((x) => !x.e.p && x.e.k === "de"), shown = L.filter((x) => x.e.p || x.e.k !== "de");
    let cls = "pc", style = "", inner = "";
    if (pr) {
      const me = shown.find((x) => x.e.p === pr.id);
      if (me) {
        const ts = me.e.ts || [], ok = ts.filter((t) => t.ok).length;
        cls += " pt"; style = `--c:${DT[me.e.k].c}`;
        inner = `<small class="pcl">${DT[me.e.k].s}</small>${ts.length ? `<small class="pck${ok === ts.length ? " done" : ""}">${ok === ts.length ? "✓" : ok + "/" + ts.length}</small>` : ""}${cellTasks([me], false)}`;
      }
    } else if (shown.length) {
      cls += " tint"; style = `--c:${DT[shown[0].e.k].c}`;
      inner = `<span class="pps">${shown.slice(0, 3).map((x) => { const p = projOf(x.e.p), ts = x.e.ts || [], dn = ts.length && ts.every((t) => t.ok); return `<i class="${dn ? "dn" : ""}" style="--c:${DT[x.e.k].c};--pc:${pcol(p)}">${dn ? "✓" : ""}${esc(pAb(p))}</i>`; }).join("")}${shown.length > 3 ? `<i class="more">+${shown.length - 3}</i>` : ""}</span>${cellTasks(shown, true)}`;
    }
    if (rest) cls += " rest";
    if (f === h) cls += " hoy"; else if (f < h) cls += " past";
    const wd = new Date(y, m - 1, d).getDay();
    if (wd === 0 || wd === 6) cls += " fin";
    const evs = evD[f] || [];
    const tip = [flarga(f)].concat(L.map((x) => `${DT[x.e.k].n}${x.e.p || !pr ? " · " + pNm(projOf(x.e.p)) : ""}`), evs.map((e) => `${e.k} de ${evMat(e)}`)).join("\n");
    cells.push(`<button class="${cls}" data-act="pday" data-day="${f}"${style ? ` style="${style}"` : ""} title="${esc(tip)}"><b>${d}</b>${evs.length ? `<em class="pevd"></em>` : ""}${inner}</button>`);
  }
  const tgt = brushTarget(), P = projs();
  const brushes = RO ? "" : `<div class="brushes" role="toolbar" aria-label="Colores para pintar"><button class="br${PL.brush ? "" : " on"}" data-act="pbrush" data-k="">${I("eye", 16, 2)}Ver</button>
    ${DTK.map((k) => `<button class="br${PL.brush === k ? " on" : ""}" data-act="pbrush" data-k="${k}" style="--c:${DT[k].c}"><i></i>${DT[k].n}${cnt[k] ? `<small title="Días que vienen">${cnt[k]}</small>` : ""}</button>`).join("")}
    <button class="br${PL.brush === "x" ? " on" : ""}" data-act="pbrush" data-k="x">${I("erase", 16, 2)}Borrar</button></div>`;
  const forRow = !RO && !pr && PL.brush ? `<div class="bfor"><span>Pintar para:</span>${P.map((p) => `<button class="pch sm${tgt === p.id ? " on" : ""}" data-act="pbp" data-p="${p.id}">${pbadge(p, " sm")}${esc(p.n.length > 18 ? p.ab : p.n)}</button>`).join("")}<button class="pch sm${tgt === "" ? " on" : ""}" data-act="pbp" data-p="g">General</button></div>` : "";
  const hint = RO ? "Tocá un día para ver sus tareas y notas." : PL.brush ? (PL.brush === "x" ? `Tocá o arrastrá sobre los días para despintarlos${pr ? "" : ` de <b>${esc(pNm(projOf(tgt)))}</b>`}.` : `Tocá o arrastrá sobre los días para pintarlos de <b style="color:${DT[PL.brush].c}">${DT[PL.brush].n.toLowerCase()}</b>${pr ? "" : ` para <b>${esc(pNm(projOf(tgt)))}</b>`}. Tocá un día ya pintado para despintarlo. Elegí <b>Ver</b> para cargar tareas.`)
    : `Elegí un color y pintá los días (podés arrastrar). Tocá un día para ver y cargar sus tareas. Para pasar una tarea a otro día, ${matchMedia("(pointer: coarse)").matches ? "mantenela apretada un momento y arrastrala" : "arrastrala"}.`;
  return `<section class="card pcal">
  <div class="pcalh"><button class="pnav" data-act="pmon" data-d="-1" aria-label="Mes anterior">${I("left", 18, 2)}</button><b>${MES[m - 1]} ${y}</b><button class="pnav" data-act="pmon" data-d="1" aria-label="Mes siguiente">${I("chev", 18, 2)}</button>
  <span class="sp"></span>${PL.m !== h.slice(0, 7) ? `<button class="hoyb" data-act="pmon" data-d="0">Hoy</button>` : ""}${RO ? "" : `<button class="hoyb" data-act="prange">${I("brush", 14, 2)} Rango</button>`}</div>
  ${brushes}${forRow}<p class="phint">${hint}</p>
  <div class="pwk">${"LMMJVSD".split("").map((c) => `<span>${c}</span>`).join("")}</div>
  <div class="pgrid${PL.brush && !RO ? " paint" : ""}">${cells.join("")}</div></section>`;
}
function nextDays(pid) {
  const h = hoyS(), o = pOrder(), by = {};
  for (const x of pdAll()) if (x.e.f > h && (pid == null || (x.e.p || "") === pid)) (by[x.e.f] ||= []).push(x);
  const ds = Object.keys(by).sort().slice(0, 7);
  if (!ds.length) return "";
  return `<div class="sec"><h2>Lo que viene</h2></div><section class="card pnext">${ds.map((f) => `<button class="pnd" data-act="pday" data-day="${f}"><span class="pndd"><b>${parseD(f).getDate()}</b><small>${esc(parseD(f).toLocaleDateString("es-AR", { weekday: "short" }).replace(".", ""))}</small></span><span class="pndl">${by[f].sort((a, b) => o(a) - o(b)).map((x) => { const p = projOf(x.e.p), ts = x.e.ts || []; return `<span>${pid == null ? pbadge(p, " sm") : ""}${dpill(x.e.k)}${ts.length ? `<small>${ts.length} tarea${ts.length > 1 ? "s" : ""}</small>` : ""}</span>`; }).join("")}</span><small class="mute">${esc(rel(f))}</small></button>`).join("")}</section>`;
}
function vProj(p) {
  const s = pStats(p), ex = s.ex, d = ex ? dias(ex.e.f) : null, h = hoyS();
  const tday = s.days.find((x) => x.e.f === h);
  const cd = !ex ? `<button class="bigcd none" data-act="pauto"><b>?</b><span>Sin fecha de examen</span><small>Pintá el día del examen o armá el calendario</small></button>`
    : d < 0 ? `<div class="bigcd"><b>${I("check", 40, 2)}</b><span>El ${esc(kl(p))} fue el ${esc(fdate(ex.e.f))}</span></div>`
      : `<div class="bigcd${d <= 3 ? " hot" : ""}"><b data-count="${d}">${d}</b><span>${d === 0 ? `¡Hoy es el ${esc(kl(p))}!` : `día${d === 1 ? "" : "s"} para el ${esc(kl(p))}`}</span><small>${esc(flarga(ex.e.f))}</small></div>`;
  const lv = s.lv;
  const tiles = ["es", "pr", "tp", "re", "ev", "de"].map((k) => `<div class="ptile" style="--c:${DT[k].c}"><b>${s.rem[k] || 0}</b><span>${DT[k].n}</span><small>${s.tot[k] ? `de ${s.tot[k]} en total` : "sin pintar"}</small></div>`).join("");
  const hero = `<section class="card phero" style="--pc:${pcol(p)}"><div class="phtop">${pbadge(p, " lg")}<div class="pht"><h2>${esc(p.n)}</h2><small>${esc(p.k)}${tday ? ` · Hoy toca: <b style="color:${DT[tday.e.k].c}">${DT[tday.e.k].n.toLowerCase()}</b>` : " · Hoy: libre"}</small></div></div>
  <div class="phgrid">${cd}<div class="phr">
    <div class="plv"><span class="lvb"><small>Nivel</small><b>${lv.l}</b></span><span class="lvt"><b>${esc(lv.n)}</b>${bar(lv.p)}<small>${lv.next ? `${lv.xp} XP · faltan ${lv.next} para el nivel ${lv.l + 1}` : `${lv.xp} XP · ¡nivel máximo!`}</small></span></div>
    <div class="pprog"><div class="pph"><span>Preparación</span><b>${Math.round(s.prep * 100)}%</b></div>${bar(s.prep)}<small>${s.tm.length ? `${s.sb} de ${s.tm.length * 4} etapas del temario` : "Cargá el temario para medirla mejor"}</small></div>
    <div class="pprog"><div class="pph"><span>Tareas hechas</span><b>${s.td}/${s.tt}</b></div>${bar(s.tt ? s.td / s.tt : 0)}</div></div></div>
  <div class="ptl">Días que te quedan${ex && d >= 0 ? " hasta el " + esc(kl(p)) : ""}</div><div class="ptiles">${tiles}</div>
  <div class="pacts"><button class="btn sm" data-act="pauto">${I("wand", 16, 2)} Armar calendario</button><button class="btn sm ghost" data-act="pdist">${I("list", 16, 2)} Repartir temario</button><button class="btn sm ghost" data-act="prange">${I("brush", 16, 2)} Pintar rango</button><button class="btn sm ghost" data-act="pdf" data-p="${p.id}">${I("dl", 16, 2)} Exportar PDF</button><button class="btn sm ghost" data-act="pedit" data-p="${p.id}">${I("gear", 16, 2)} Editar</button></div></section>`;
  return `${hero}<div class="plg"><div class="a-hoy">${hoyCard(p.id)}</div><div class="a-cal">${calCard(p)}</div><div class="a-cards">${temario(p)}</div><div class="a-next">${nextDays(p.id)}</div></div>`;
}
// Días en que aparece cada tema (por las tareas ligadas a él), ordenados por fecha.
function topicDays(pid) {
  const m = {};
  for (const x of pdOf(pid)) for (const t of x.e.ts || []) if (t.tp) (m[t.tp] ||= []).push({ f: x.e.f, k: x.e.k, ok: t.ok });
  for (const l of Object.values(m)) l.sort((a, b) => a.f.localeCompare(b.f));
  return m;
}
function temario(p) {
  const tm = p.tm || [], td = topicDays(p.id), h = hoyS();
  return `<div class="sec"><h2>Temario</h2><small class="mute">${tm.length ? `${tm.length} tema${tm.length > 1 ? "s" : ""}` : ""}</small></div><section class="card ptm">
  ${tm.length ? tm.map((t) => `<div class="tmr"><span class="nm">${esc(t.x)}<span class="tmd">${(td[t.i] || []).map((d) => `<button class="tmdc${d.ok ? " ok" : ""}${d.f < h && !d.ok ? " late" : ""}" style="--c:${DT[d.k].c}" data-act="pday" data-day="${d.f}" title="${DT[d.k].n} · ${esc(flarga(d.f))}${d.ok ? " · hecha" : ""}">${d.ok ? "✓ " : ""}${DT[d.k].s} ${esc(fcorta(d.f))}</button>`).join("") || `<small>Sin día asignado</small>`}</span></span><span class="stg">${STG.map((g, j) => { const on = !!((t.b || 0) & (1 << j)); return `<button class="sg${on ? " on" : ""}" style="--c:${DT[g.k].c}" data-act="ptmb" data-t="${esc(t.i)}" data-j="${j}" title="${g.n}" aria-label="${g.n}: ${esc(t.x)}" aria-pressed="${on}">${g.l}</button>`; }).join("")}</span>${RO ? "" : `<button class="x sm" data-act="ptmdel" data-t="${esc(t.i)}" aria-label="Quitar tema">×</button>`}</div>`).join("")
    : RO ? `<p class="hint">Sin temario cargado.</p>` : `<p class="hint">Cargá las unidades o temas que entran. Después tocá <b>Repartir temario</b> y la app arma las tareas de cada día pintado.</p>`}
  ${RO ? "" : `<div class="tmadd"><input class="inp" id="tmx" maxlength="600" placeholder="Nuevo tema (varios: separalos con ;)" autocomplete="off"><button class="add" data-act="ptmadd" aria-label="Agregar tema">+</button></div>`}
  ${tm.length ? `<p class="hint">${STG.map((g) => `<b style="color:${DT[g.k].c}">${g.l}</b> ${g.n.toLowerCase()}`).join(" · ")}. ${RO ? "" : " Se marcan solas al tachar las tareas de cada tema, o tocalas vos."}</p>` : ""}</section>`;
}
// Inicio: resumen del planificador.
function plWidget() {
  const P = projs();
  if (!P.length) return "";
  const h = hoyS(), o = pOrder();
  const td = pdAll().filter((x) => x.e.f === h).sort((a, b) => o(a) - o(b));
  const nx = P.map((p) => ({ p, ex: examOf(p.id) })).filter((x) => x.ex && x.ex.e.f >= h).sort((a, b) => a.ex.e.f.localeCompare(b.ex.e.f))[0];
  let ok = 0, tot = 0;
  for (const x of td) for (const t of x.e.ts || []) { tot++; if (t.ok) ok++; }
  const r = streak(tkDates(), today0());
  return `<div class="sec"><h2>Planificador</h2>${r ? `<span class="streak">${I("fire", 14, 2)} ${r} día${r > 1 ? "s" : ""}</span>` : ""}</div>
  <button class="card plw" data-act="goplan">${nx ? `<div class="agn">${cdBox(dias(nx.ex.e.f))}<span class="nm">${esc(nx.p.k)} de ${esc(nx.p.n)}<small>${esc(flarga(nx.ex.e.f))} · Nivel ${pStats(nx.p).lv.l}</small></span></div>` : ""}
  <div class="plwd"><b>Hoy:</b> ${td.length ? td.map((x) => `<span>${pbadge(projOf(x.e.p), " sm")}${dpill(x.e.k)}</span>`).join("") + (tot ? ` <small class="mute">${ok}/${tot} tareas</small>` : "") : `<span class="mute">nada planificado</span>`}</div>
  <div class="agft">Abrir planificador ${I("chev", 14, 2)}</div></button>`;
}

/* acciones del planificador */
function paintDays(dates, erase) {
  const pid = brushTarget(), k = PL.brush, list = [];
  for (const f of dates) {
    const id = dayId(pid, f), cur = DOC.pd[id], live = cur && !cur.del;
    if (erase) { if (live) list.push(["pd", id, { del: true }]); }
    else if (!live || cur.k !== k) list.push(["pd", id, { ...(live ? cur : {}), p: pid, f, k }]);
  }
  if (!list.length) return;
  const n = list.length, p = projOf(pid);
  setColl(list, erase ? `${n} día${n > 1 ? "s" : ""} despintado${n > 1 ? "s" : ""}` : `${n} día${n > 1 ? "s" : ""} de ${DT[k].n.toLowerCase()} · ${pNm(p)}`);
}
const eraseMode = (f) => { const cur = DOC.pd[dayId(brushTarget(), f)]; return PL.brush === "x" || !!(cur && !cur.del && cur.k === PL.brush); };
function lvToast(pid, before, msg) {
  const p = projOf(pid);
  const after = p ? level(xpOf(p, pdOf(pid), hoyS())) : null;
  toast(after && after.l > before ? `¡Subiste a nivel ${after.l}: ${after.n}!` : msg);
}
const lvNow = (pid) => { const p = projOf(pid); return p ? level(xpOf(p, pdOf(pid), hoyS())).l : 0; };
function pdToggle(id, ti) {
  const e = DOC.pd[id];
  if (!e || e.del) return;
  const pid = e.p || "", p = projOf(pid), h = hoyS(), before = lvNow(pid);
  const ts = (e.ts || []).map((t) => { if (t.i !== ti) return t; if (t.ok) { const { dn, ...r } = t; return { ...r, ok: false }; } return { ...t, ok: true, dn: h }; });
  const t = ts.find((x) => x.i === ti);
  if (!t) return;
  const list = [["pd", id, { ...e, ts }]];
  // Al tachar todas las tareas de un tema en una etapa (estudiar, practicar…), esa etapa queda marcada.
  if (p && t.tp && p.tm) {
    const all = pdOf(pid).flatMap((x) => (x.id === id ? ts : x.e.ts || [])).filter((x) => x.tp === t.tp && (x.st || 0) === (t.st || 0));
    const on = all.every((x) => x.ok), bit = 1 << (t.st || 0);
    const tm = p.tm.map((m) => (m.i === t.tp ? { ...m, b: on ? (m.b || 0) | bit : (m.b || 0) & ~bit } : m));
    if (JSON.stringify(tm) !== JSON.stringify(p.tm)) list.push(["pp", pid, { ...DOC.pp[pid], tm }]);
  }
  setColl(list, "", false);
  if (t.ok) lvToast(pid, before, p ? "¡Bien! Tarea hecha · +10 XP" : "¡Bien! Tarea hecha");
}
function moveLate(sel) {
  const h = hoyS(), lim = iso(addD(today0(), -14)), ch = new Map();
  let n = 0;
  for (const x of pdAll()) {
    if (x.e.f >= h || x.e.f < lim || (sel !== "all" && (x.e.p || "") !== sel)) continue;
    const late = (x.e.ts || []).filter((t) => !t.ok);
    if (!late.length) continue;
    n += late.length;
    ch.set(x.id, { ...(ch.get(x.id) || x.e), ts: x.e.ts.filter((t) => t.ok) });
    const to = dayId(x.e.p, h), cur = ch.get(to) || DOC.pd[to], base = cur && !cur.del ? cur : { p: x.e.p || "", f: h, k: x.e.k };
    ch.set(to, { ...base, ts: (base.ts || []).concat(late).slice(0, 40) });
  }
  if (n) setColl([...ch].map(([id, e]) => ["pd", id, e]), `${n} tarea${n > 1 ? "s" : ""} pasada${n > 1 ? "s" : ""} a hoy`);
}
function doDist(pid) {
  const p = projOf(pid);
  if (!p) return;
  if (!(p.tm || []).length) { toast("Primero cargá el temario de la materia"); const i = $("#tmx"); if (i) { i.scrollIntoView({ block: "center" }); i.focus(); } return; }
  const days = pdOf(pid);
  if (!days.some((x) => x.e.f >= hoyS() && x.e.k !== "de")) { toast("Primero pintá los días que vienen (o armá el calendario)"); return; }
  const ch = distribute(p, days, hoyS(), tid);
  if (!ch.length) { toast("Las tareas ya estaban repartidas"); return; }
  setColl(ch.map(([id, e]) => ["pd", id, e]), `Temario repartido en ${ch.length} día${ch.length > 1 ? "s" : ""}`);
}
function addTopics(pid, txt) {
  const p = projOf(pid);
  if (!p) return;
  const nuevos = txt.split(/[;\n]+/).map((x) => x.trim()).filter(Boolean).map((x) => ({ i: tid(), x: x.slice(0, 80), b: 0 }));
  if (!nuevos.length) return false;
  const tm = (p.tm || []).concat(nuevos).slice(0, 80);
  setColl([["pp", pid, { ...DOC.pp[pid], tm }]], `${nuevos.length > 1 ? nuevos.length + " temas agregados" : "Tema agregado"}`, false);
  return true;
}

/* hoja de un día */
function openDay(f) { DY = { f, p: PL.p !== "all" ? PL.p : brushTarget() }; drawDay(true); }
function dayBlock(x) {
  const p = projOf(x.e.p), ts = x.e.ts || [], id = esc(x.id);
  return `<div class="dblk" style="--c:${DT[x.e.k].c}">
  <div class="dbh">${pbadge(p, " sm")}<b>${esc(pNm(p))}</b><button class="x sm" data-act="ddel" data-id="${id}" aria-label="Despintar este día">×</button></div>
  <div class="kchips dk">${DTK.map((k) => `<button data-act="dk" data-id="${id}" data-k="${k}" class="${x.e.k === k ? "on" : ""}" style="--c:${DT[k].c}"><i class="kdot"></i>${DT[k].n}</button>`).join("")}</div>
  ${p && (p.tm || []).length ? `<span class="lbl dtl">Temas para este día <small class="src">tocá para sumarlos o quitarlos</small></span><div class="tpch">${p.tm.map((t) => { const on = ts.some((x) => x.tp === t.i); return `<button class="${on ? "on" : ""}" data-act="dtp" data-id="${id}" data-t="${esc(t.i)}" aria-pressed="${on}">${on ? "✓ " : "+ "}${esc(t.x)}</button>`; }).join("")}</div>` : ""}
  ${ts.length ? `<div class="tklist">${ts.map((t) => `<div class="tkr${t.ok ? " ok" : ""}"><button class="bx" data-act="pdtk" data-id="${id}" data-i="${esc(t.i)}" aria-pressed="${!!t.ok}" aria-label="${t.ok ? "Desmarcar" : "Marcar como hecha"}">${CK}</button><span class="nm">${esc(t.x)}</span><button class="x sm" data-act="dtkdel" data-id="${id}" data-i="${esc(t.i)}" aria-label="Borrar tarea">×</button></div>`).join("")}</div>` : ""}
  <div class="tmadd"><input class="inp" data-dtx="${id}" maxlength="120" placeholder="${p && (p.tm || []).length ? "Otra tarea (escribila)" : "Nueva tarea para este día"}" autocomplete="off"><button class="add" data-act="dtkadd" data-id="${id}" aria-label="Agregar tarea">+</button></div>
  <textarea class="inp ta dnote" data-note="${id}" rows="1" maxlength="400" placeholder="Notas (qué llevar, dudas, aula…)">${esc(x.e.nt || "")}</textarea></div>`;
}
function drawDay(first) {
  if (!DY) return;
  const f = DY.f, o = pOrder(), L = pdAll().filter((x) => x.e.f === f).sort((a, b) => o(a) - o(b));
  const evs = evAll().filter((x) => x.e.f === f), P = projs(), used = new Set(L.map((x) => x.e.p || ""));
  const avail = P.filter((p) => !used.has(p.id)).map((p) => [p.id, p.n]).concat(used.has("") ? [] : [["", "General (todas las materias)"]]);
  if (!avail.some(([id]) => id === DY.p) && avail.length) DY.p = avail[0][0];
  const st = sh.scrollTop, typed = {};
  sh.querySelectorAll("[data-dtx]").forEach((i) => { if (i.value) typed[i.dataset.dtx] = i.value; });
  const fid = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.dtx;
  openSheet(`<h3>${esc(flarga(f))}</h3><div class="code">${esc(rel(f))}${L.length ? "" : " · sin planificar"}</div>
  ${L.map(dayBlock).join("")}
  ${avail.length ? `<div class="dadd"><span class="lbl">${L.length ? "Sumar otra materia a este día" : "¿Qué toca este día?"}</span>${P.length ? `<select class="inp" id="dap" style="margin-bottom:8px">${avail.map(([id, n]) => `<option value="${esc(id)}" ${DY.p === id ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>` : `<p class="hint">Todavía no creaste materias: lo que pintes va a <b>General</b>. <button class="lnk2" data-act="pnew">Crear una materia</button></p>`}
    <div class="kchips dk">${DTK.map((k) => `<button data-act="dadd" data-k="${k}" style="--c:${DT[k].c}"><i class="kdot"></i>${DT[k].n}</button>`).join("")}</div></div>` : ""}
  ${evs.length ? `<span class="lbl">En tu agenda</span>${evs.map((x) => `<button class="evm" data-act="evopen" data-e="${esc(x.id)}">${x.d >= 0 ? cdBox(x.d, true) : ""}<span>${esc(evTitle(x.e))}<small>${esc(evMat(x.e))}</small></span>${I("chev", 16, 2)}</button>`).join("")}` : ""}
  <button class="btn full" data-act="close" style="margin-top:16px">Listo</button>`);
  for (const [k, v] of Object.entries(typed)) { const i = sh.querySelector(`[data-dtx="${k}"]`); if (i) i.value = v; }
  if (!first) { sh.scrollTop = st; if (fid) { const i = sh.querySelector(`[data-dtx="${fid}"]`); if (i) i.focus(); } }
}
// Elegir un tema del temario para un día: la tarea queda ligada al tema y a la etapa que trabaja ese tipo de día.
const TPV = { es: ["Estudiar:", 0], pr: ["Ejercicios de", 1], tp: ["TP:", 1], re: ["Repasar", 2], ev: ["Autoevaluación:", 3], ex: ["Repasar", 2], de: ["Repasar", 2] };
function dayTopic(id, ti) {
  const e = DOC.pd[id], p = e && !e.del ? projOf(e.p) : null, t = p && (p.tm || []).find((x) => x.i === ti);
  if (!t) return;
  const ts = e.ts || [];
  if (ts.some((x) => x.tp === ti)) { setColl([["pd", id, { ...e, ts: ts.filter((x) => x.tp !== ti) }]], `Quitaste ${t.x}`); return; }
  if (ts.length >= 40) { toast("Máximo 40 tareas por día"); return; }
  const [verb, st] = TPV[e.k] || TPV.es;
  setColl([["pd", id, { ...e, ts: ts.concat({ i: tid(), x: `${verb} ${t.x}`.slice(0, 120), ok: false, tp: ti, st }) }]], "", false);
}
function dayAddTask(id) {
  const inp = sh.querySelector(`[data-dtx="${id}"]`), x = inp ? inp.value.trim() : "", e = DOC.pd[id];
  if (!x || !e || e.del) { if (inp) inp.focus(); return; }
  if ((e.ts || []).length >= 40) { toast("Máximo 40 tareas por día"); return; }
  inp.value = "";
  setColl([["pd", id, { ...e, ts: (e.ts || []).concat({ i: tid(), x: x.slice(0, 120), ok: false }) }]], "", false);
}

/* hoja de materia (crear / editar) */
function openProj(pid) {
  const p = pid ? projOf(pid) : null, used = new Set(projs().map((x) => x.col));
  PE = p ? { id: pid, isNew: false, n: p.n, ab: p.ab, abT: true, col: p.col || 0, k: p.k }
    : { id: "p" + tid(), isNew: true, n: "", ab: "", abT: false, col: [...PCOL.keys()].find((i) => !used.has(i)) ?? 0, k: "Final", f: "", tem: "", auto: true };
  drawProj(true);
}
function drawProj(first) {
  const st = sh.scrollTop;
  const names = [...new Set(allItems().filter((i) => stOf(i.c).s !== "A").map(nmOf))];
  openSheet(`<h3>${PE.isNew ? "Nueva planificación" : "Editar materia"}</h3><div class="code">${PE.isNew ? "La materia que vas a preparar y cuándo rendís" : esc(PE.n)}</div>
  <label class="lbl" for="pen">Materia</label><input class="inp" id="pen" maxlength="60" list="penl" placeholder="Ej.: Análisis Matemático II" value="${esc(PE.n)}" autocomplete="off"><datalist id="penl">${names.map((n) => `<option value="${esc(n)}">`).join("")}</datalist>
  <div class="two"><div><label class="lbl" for="pea">Iniciales <small class="src">en el calendario</small></label><input class="inp" id="pea" maxlength="4" value="${esc(PE.ab)}" placeholder="AM2" style="text-transform:uppercase;font-weight:700" autocomplete="off"></div>
  <div><span class="lbl">Color</span><div class="pcols">${PCOL.map((c, i) => `<button class="${PE.col === i ? "on" : ""}" data-act="pecol" data-i="${i}" style="--pc:${c}" aria-label="Color ${i + 1}" aria-pressed="${PE.col === i}"></button>`).join("")}</div></div></div>
  <span class="lbl">Qué preparás</span><div class="kchips">${PKINDS.map((k) => `<button data-act="pek" data-k="${k}" class="${PE.k === k ? "on" : ""}">${k}</button>`).join("")}</div>
  ${PE.isNew ? `<label class="lbl" for="pef">Fecha del examen <small class="src">opcional</small></label><input class="inp" id="pef" type="date" value="${esc(PE.f)}">
  <label class="lbl" for="pet">Temario <small class="src">un tema o unidad por renglón · opcional</small></label><textarea class="inp ta" id="pet" rows="4" placeholder="Unidad 1: Límites\nUnidad 2: Derivadas\nUnidad 3: Integrales">${esc(PE.tem)}</textarea>
  <label class="tgl"><input type="checkbox" id="peauto" ${PE.auto ? "checked" : ""}><span>Después, armar el calendario automáticamente</span></label>` : ""}
  <div class="err" id="peerr"></div>
  <div class="sbtn"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="pesave">${PE.isNew ? "Crear" : "Guardar"}</button></div>
  ${PE.isNew ? "" : `<button class="danger" data-act="pedel">Eliminar esta materia y toda su planificación</button>`}`);
  if (!first) sh.scrollTop = st;
}
function readProj() {
  const v = (id) => { const el = document.getElementById(id); return el ? el.value : null; };
  for (const [id, k] of [["pen", "n"], ["pea", "ab"], ["pef", "f"], ["pet", "tem"]]) { const x = v(id); if (x != null) PE[k] = x; }
  const a = $("#peauto"); if (a) PE.auto = a.checked;
}
function saveProj() {
  readProj();
  const n = PE.n.trim(), err = $("#peerr");
  if (!n) { err.textContent = "Escribí el nombre de la materia."; return; }
  const ab = (PE.ab.trim() || initials(n) || n.slice(0, 3)).toUpperCase().slice(0, 4);
  const it = allItems().find((i) => nmOf(i).toLowerCase() === n.toLowerCase());
  const e = { ...(PE.isNew ? { cr: Date.now() } : DOC.pp[PE.id]), n: n.slice(0, 60), ab, col: PE.col, k: PE.k };
  delete e.c; delete e.t;
  if (it) e.c = it.c;
  const list = [["pp", PE.id, e]], f = PE.isNew && /^\d{4}-\d{2}-\d{2}$/.test(PE.f) ? PE.f : "";
  if (PE.isNew) {
    const tm = PE.tem.split(/\n+/).map((x) => x.trim()).filter(Boolean).slice(0, 80).map((x) => ({ i: tid(), x: x.slice(0, 80), b: 0 }));
    if (tm.length) e.tm = tm;
    if (f) list.push(["pd", dayId(PE.id, f), { p: PE.id, f, k: "ex" }]);
  }
  const id = PE.id, isNew = PE.isNew, auto = isNew && PE.auto;
  closeSheet();
  PL.p = id; PL.tab = "plan"; savePL();
  if (location.hash !== "#agenda") location.hash = "#agenda";
  SHOWN = null;
  setColl(list, isNew ? `Listo: creaste la planificación de ${n}` : "Materia guardada", !isNew);
  window.scrollTo(0, 0);
  if (auto) openAuto(id);
}

/* hoja: armar calendario automático */
function openAuto(pid) {
  const p = projOf(pid);
  if (!p) return;
  const ex = examOf(pid), h = hoyS();
  AU = { pid, from: h, to: ex && ex.e.f >= h ? ex.e.f : "", wd: [1, 2, 3, 4, 5], ratio: 2, rep: 3, sim: 2, rest: true, over: false, dist: !!(p.tm || []).length };
  drawAuto(true);
}
const stepper = (k, v) => `<div class="simrow sm"><button class="stp" data-act="austep" data-k="${k}" data-d="-1" aria-label="Menos">−</button><input class="inp" id="au${k}" type="number" min="0" max="30" value="${v}" inputmode="numeric"><button class="stp" data-act="austep" data-k="${k}" data-d="1" aria-label="Más">+</button></div>`;
function autoPrev() {
  if (!AU.to) return "Elegí la fecha del examen.";
  if (!AU.from || AU.from > AU.to) return "El día en que empezás tiene que ser antes del examen.";
  if (!AU.wd.length) return "Elegí al menos un día de la semana para estudiar.";
  const c = countK(autoPaint(AU));
  return `<b>Va a quedar así:</b> ${DTK.filter((k) => c[k]).map((k) => dpill(k, `${DT[k].n}: ${c[k]}`)).join(" ")}`;
}
function drawAuto(first) {
  const p = projOf(AU.pid), st = sh.scrollTop;
  openSheet(`<h3>Armar calendario</h3><div class="code">${esc(p.n)} · pintamos los días por vos</div>
  <div class="two"><div><label class="lbl" for="aufrom">Empiezo el</label><input class="inp" id="aufrom" type="date" value="${esc(AU.from)}"></div><div><label class="lbl" for="auto">Examen</label><input class="inp" id="auto" type="date" value="${esc(AU.to)}"></div></div>
  <span class="lbl">Días de la semana que estudio</span><div class="wdch">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<button data-act="auwd" data-d="${d}" class="${AU.wd.includes(d) ? "on" : ""}" aria-pressed="${AU.wd.includes(d)}">${"DLMMJVS"[d]}</button>`).join("")}</div>
  <span class="lbl">Días de práctica (ejercicios)</span><div class="kchips">${[[0, "Solo estudio"], [2, "1 de cada 3"], [1, "Día por medio"]].map(([v, l]) => `<button data-act="aurat" data-v="${v}" class="${AU.ratio === v ? "on" : ""}">${l}</button>`).join("")}</div>
  <div class="two"><div><span class="lbl">Repaso al final</span>${stepper("rep", AU.rep)}</div><div><span class="lbl">Autoevaluaciones</span>${stepper("sim", AU.sim)}</div></div>
  <label class="tgl"><input type="checkbox" id="aurest" ${AU.rest ? "checked" : ""}><span>Los demás días, descanso</span></label>
  <label class="tgl"><input type="checkbox" id="auover" ${AU.over ? "checked" : ""}><span>Reemplazar los días que ya pinté</span></label>
  ${(p.tm || []).length ? `<label class="tgl"><input type="checkbox" id="audist" ${AU.dist ? "checked" : ""}><span>Repartir el temario (${p.tm.length} tema${p.tm.length > 1 ? "s" : ""}) en tareas de cada día</span></label>` : `<p class="hint">Tip: cargá el temario de la materia y la app también te arma las tareas de cada día.</p>`}
  <div class="aprev" id="aprev">${autoPrev()}</div>
  <div class="err" id="auerr"></div>
  <div class="sbtn"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="auok">Pintar calendario</button></div>`);
  if (!first) sh.scrollTop = st;
}
function readAuto() {
  if (!AU) return;
  const v = (id) => { const el = document.getElementById(id); return el ? el.value : null; };
  const f = v("aufrom"), t = v("auto"); if (f != null) AU.from = f; if (t != null) AU.to = t;
  for (const k of ["rep", "sim"]) { const x = v("au" + k); if (x != null) AU[k] = Math.max(0, Math.min(30, parseInt(x, 10) || 0)); }
  for (const [id, k] of [["aurest", "rest"], ["auover", "over"], ["audist", "dist"]]) { const el = document.getElementById(id); if (el) AU[k] = el.checked; }
}
function applyAuto() {
  readAuto();
  const err = $("#auerr"), msg = autoPrev();
  if (!AU.to || !AU.from || AU.from > AU.to || !AU.wd.length) { err.textContent = msg.replace(/<[^>]+>/g, ""); return; }
  const pid = AU.pid, p = projOf(pid), h = hoyS(), cur = new Map(pdOf(pid).map((x) => [x.e.f, x])), ch = new Map();
  // Si cambió la fecha del examen, el examen anterior (todavía no rendido) se despinta.
  for (const x of pdOf(pid)) if (x.e.k === "ex" && x.e.f >= h && x.e.f !== AU.to) ch.set(x.id, { del: true });
  for (const [f, k] of autoPaint(AU)) {
    const x = cur.get(f);
    if (x && !AU.over && k !== "ex") continue;
    if (x && x.e.k === k) continue;
    ch.set(dayId(pid, f), { ...(x ? x.e : {}), p: pid, f, k });
  }
  if (AU.dist && (p.tm || []).length) {
    const merged = pdOf(pid).filter((x) => !(ch.get(x.id) || {}).del).map((x) => (ch.has(x.id) ? { id: x.id, e: ch.get(x.id) } : x));
    for (const [id, e] of ch) if (!e.del && !merged.some((x) => x.id === id)) merged.push({ id, e });
    for (const [id, e] of distribute(p, merged, h, tid)) ch.set(id, e);
  }
  const from = AU.from, dist = AU.dist && (p.tm || []).length;
  closeSheet();
  if (!ch.size) { toast("Tu calendario ya estaba así"); return; }
  PL.m = from.slice(0, 7);
  setColl([...ch].map(([id, e]) => ["pd", id, e]), `Calendario armado${dist ? " con tareas" : ""}: ${[...ch.values()].filter((e) => !e.del).length} días`);
}

/* tareas dentro de cada día del calendario, que se pueden arrastrar a otro día */
const tkShort = (t) => t.x.replace(/^(Estudiar:|Ejercicios de|Repasar|Autoevaluación:|TP:)\s+/i, "").replace(/^Unidad\s*/i, "U");
function cellTasks(list, gen) {
  const all = [];
  for (const x of list) for (const t of x.e.ts || []) all.push({ x, t });
  if (!all.length) return "";
  const max = 3, p0 = (x) => pcol(projOf(x.e.p));
  return `<span class="ptks">${all.slice(0, max).map(({ x, t }) => `<span class="ptk${t.ok ? " ok" : ""}${gen ? " g" : ""}" data-tk="${esc(x.id)}" data-ti="${esc(t.i)}" style="--c:${DT[x.e.k].c};--pc:${p0(x)}" title="${esc(t.x)}">${esc(tkShort(t))}</span>`).join("")}${all.length > max ? `<span class="ptk more">+${all.length - max} más</span>` : ""}</span>`;
}
function moveTask(fromId, ti, f) {
  const e = DOC.pd[fromId];
  if (!e || e.del || e.f === f) return;
  const t = (e.ts || []).find((x) => x.i === ti);
  if (!t) return;
  const to = dayId(e.p, f), cur = DOC.pd[to], live = cur && !cur.del, base = live ? cur : { p: e.p || "", f, k: e.k };
  if ((base.ts || []).length >= 40) { toast("Ese día ya tiene 40 tareas"); return; }
  const nt = { ...t };
  delete nt.a; // movida a mano: "Repartir temario" ya no la reemplaza
  if (t.tp && base.k !== e.k && base.k !== "de" && base.k !== "ex") {
    const p = projOf(e.p), top = p && (p.tm || []).find((m) => m.i === t.tp);
    if (top) { const [v, st] = TPV[base.k] || TPV.es; nt.x = `${v} ${top.x}`.slice(0, 120); nt.st = st; }
  }
  setColl([["pd", fromId, { ...e, ts: e.ts.filter((x) => x.i !== ti) }], ["pd", to, { ...base, ts: (base.ts || []).concat(nt) }]],
    `Tarea pasada al ${fdate(f)}${live ? "" : ` (día de ${DT[base.k].n.toLowerCase()})`}`);
}
let TD = null, TDSKIP = false;
function tdStart() {
  if (!TD || TD.on) return;
  TD.on = true;
  clearTimeout(TD.timer);
  TD.chip.classList.add("drag");
  const g = document.createElement("div");
  g.id = "tkghost"; g.textContent = TD.chip.title;
  document.body.appendChild(g); TD.g = g;
  tdMove(TD.x, TD.y);
  if (navigator.vibrate) try { navigator.vibrate(12); } catch { /* sin vibración */ }
}
function tdMove(x, y) {
  TD.x = x; TD.y = y;
  if (!TD.on) return;
  TD.g.style.left = x + "px"; TD.g.style.top = y + "px";
  const el = document.elementFromPoint(x, y), c = el && el.closest(".pgrid [data-day]");
  if (TD.over && TD.over !== c) TD.over.classList.remove("drop");
  if (c) c.classList.add("drop");
  TD.over = c;
}
function tdEnd(drop) {
  if (!TD) return;
  const d = TD; TD = null;
  clearTimeout(d.timer);
  if (!d.on) return;
  TDSKIP = true; setTimeout(() => { TDSKIP = false; }, 350);
  if (d.g) d.g.remove();
  d.chip.classList.remove("drag");
  if (d.over) d.over.classList.remove("drop");
  if (drop && d.over) moveTask(d.id, d.ti, d.over.dataset.day);
}

/* hoja: pintar un rango */
function openRange() {
  const pr = projOf(PL.p);
  RG = { p: pr ? pr.id : brushTarget(), k: PL.brush || "es", from: hoyS(), to: iso(addD(today0(), 6)), wd: [0, 1, 2, 3, 4, 5, 6], over: true };
  drawRange(true);
}
function drawRange(first) {
  const P = projs(), st = sh.scrollTop;
  openSheet(`<h3>Pintar un rango</h3><div class="code">Vacaciones, una semana de estudio, de repaso…</div>
  <label class="lbl" for="rgp">Para</label><select class="inp" id="rgp">${P.map((p) => `<option value="${p.id}" ${RG.p === p.id ? "selected" : ""}>${esc(p.n)}</option>`).join("")}<option value="" ${RG.p === "" ? "selected" : ""}>General (todas las materias)</option></select>
  <span class="lbl">Tipo de día</span><div class="kchips dk">${DTK.map((k) => `<button data-act="rgk" data-k="${k}" class="${RG.k === k ? "on" : ""}" style="--c:${DT[k].c}"><i class="kdot"></i>${DT[k].n}</button>`).join("")}<button data-act="rgk" data-k="x" class="${RG.k === "x" ? "on" : ""}">${I("erase", 14, 2)} Despintar</button></div>
  <div class="two"><div><label class="lbl" for="rgf">Desde</label><input class="inp" id="rgf" type="date" value="${esc(RG.from)}"></div><div><label class="lbl" for="rgt">Hasta</label><input class="inp" id="rgt" type="date" value="${esc(RG.to)}"></div></div>
  <span class="lbl">Qué días de la semana</span><div class="wdch">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<button data-act="rgwd" data-d="${d}" class="${RG.wd.includes(d) ? "on" : ""}" aria-pressed="${RG.wd.includes(d)}">${"DLMMJVS"[d]}</button>`).join("")}</div>
  ${RG.k === "x" ? "" : `<label class="tgl"><input type="checkbox" id="rgover" ${RG.over ? "checked" : ""}><span>Reemplazar los días que ya estaban pintados</span></label>`}
  <div class="err" id="rgerr"></div>
  <div class="sbtn"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="rgok">Aplicar</button></div>`);
  if (!first) sh.scrollTop = st;
}
function readRange() {
  const v = (id) => { const el = document.getElementById(id); return el ? el.value : null; };
  for (const [id, k] of [["rgp", "p"], ["rgf", "from"], ["rgt", "to"]]) { const x = v(id); if (x != null) RG[k] = x; }
  const o = $("#rgover"); if (o) RG.over = o.checked;
}
function applyRange() {
  readRange();
  const err = $("#rgerr");
  if (!RG.from || !RG.to || RG.from > RG.to) { err.textContent = "Revisá las fechas: «desde» tiene que ser antes de «hasta»."; return; }
  if (!RG.wd.length) { err.textContent = "Elegí al menos un día de la semana."; return; }
  const list = [], wd = new Set(RG.wd), X = parseD(RG.to);
  let guard = 0;
  for (let d = parseD(RG.from); d <= X && guard < 400; d = addD(d, 1), guard++) {
    if (!wd.has(d.getDay())) continue;
    const f = iso(d), id = dayId(RG.p, f), cur = DOC.pd[id], live = cur && !cur.del;
    if (RG.k === "x") { if (live) list.push(["pd", id, { del: true }]); continue; }
    if (live && (!RG.over || cur.k === RG.k)) continue;
    list.push(["pd", id, { ...(live ? cur : {}), p: RG.p, f, k: RG.k }]);
  }
  const k = RG.k, from = RG.from;
  closeSheet();
  if (!list.length) { toast("No había días para cambiar"); return; }
  PL.m = from.slice(0, 7);
  setColl(list, k === "x" ? `${list.length} días despintados` : `${list.length} días de ${DT[k].n.toLowerCase()}`);
}


/* exportar la planificación (vista para imprimir o guardar como PDF) */
const dtx = (k) => (k === "pr" || k === "re" ? "#111" : "#fff");
// Tareas dentro de un día del calendario del PDF (hasta "cap"; el resto se resume en "+N más").
function pdfTks(x, cap) {
  const ts = x.e.ts || [];
  if (!ts.length || cap <= 0) return ts.length ? `<ul class="pdct"><li class="more">+${ts.length} tarea${ts.length > 1 ? "s" : ""}</li></ul>` : "";
  const n = ts.length > cap ? cap - 1 : cap;
  return `<ul class="pdct">${ts.slice(0, n).map((t) => `<li class="${t.ok ? "ok" : ""}">${t.ok ? "✓ " : ""}${esc(tkShort(t))}</li>`).join("")}${ts.length > n ? `<li class="more">+${ts.length - n} más</li>` : ""}</ul>`;
}
// Un mes completo (nunca se corta entre hojas). gridMm: alto disponible si hay que recortar tareas; sin él se muestran todas.
function pdfMonth(ym, byD, p, used, gridMm) {
  const [y, m] = ym.split("-").map(Number), off = (new Date(y, m - 1, 1).getDay() + 6) % 7, nd = new Date(y, m, 0).getDate(), h = hoyS(), o = pOrder();
  const weeks = Math.ceil((off + nd) / 7), rowMm = gridMm ? (gridMm - 7) / weeks - 1 : 1e4;
  const cells = "LMMJVSD".split("").map((c, i) => `<span class="pdwk">${["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"][i]}</span>`);
  for (let i = 0; i < off; i++) cells.push(`<div class="pdc e"></div>`);
  let n = 0;
  for (let d = 1; d <= nd; d++) {
    const f = `${ym}-${String(d).padStart(2, "0")}`, L = (byD[f] || []).sort((a, b) => o(a) - o(b));
    const rest = L.some((x) => !x.e.p && x.e.k === "de"), shown = L.filter((x) => x.e.p || x.e.k !== "de");
    const hoy = f === h ? " hoy" : "";
    if (shown.length) n++;
    if (p) {
      const me = shown.find((x) => x.e.p === p.id), cap = Math.max(1, Math.floor((rowMm - 10) / 6.4));
      cells.push(me ? `<div class="pdc t${hoy}" style="background:${DT[me.e.k].c};color:${dtx(me.e.k)}"><div class="pdch"><b>${d}</b><span>${DT[me.e.k].n}</span></div>${pdfTks(me, cap)}</div>`
        : `<div class="pdc${rest ? " r" : ""}${hoy}"><div class="pdch"><b>${d}</b>${rest ? "<span>Descanso</span>" : ""}</div></div>`);
    } else {
      let cap = Math.floor((rowMm - 7 - shown.length * 4.6) / 6.4);
      cells.push(`<div class="pdc${rest ? " r" : ""}${hoy}"><div class="pdch"><b>${d}</b>${rest ? "<span>Descanso</span>" : ""}</div>${shown.map((x) => {
        const q = projOf(x.e.p), c = Math.max(0, Math.min((x.e.ts || []).length, cap));
        const html = `<i style="background:${DT[x.e.k].c};color:${dtx(x.e.k)};border-left:3px solid ${pcol(q)}">${esc(pAb(q))} · ${DT[x.e.k].s}</i>${pdfTks(x, c)}`;
        cap -= Math.max(1, c); return html;
      }).join("")}</div>`);
    }
  }
  return `<div class="pdmon"><div class="pdmh"><h2 class="pdmt">${MES[m - 1]} <span>${y}</span></h2><div class="pdml">${DTK.filter((k) => used.has(k)).map((k) => `<span><i style="background:${DT[k].c}"></i>${DT[k].n}</span>`).join("")}</div></div>
  <div class="pdgrid" style="grid-template-rows:7mm repeat(${weeks},minmax(${gridMm ? 0 : 17}mm,auto))">${cells.join("")}</div></div>`;
}
async function printPlan(pid) {
  const p = pid && pid !== "all" ? projOf(pid) : null, P = p ? [p] : projs(), o = pOrder(), h = hoyS();
  const L = pdAll().filter((x) => !p || x.e.p === p.id || (!x.e.p && x.e.k === "de")).sort((a, b) => a.e.f.localeCompare(b.e.f) || o(a) - o(b));
  if (!L.some((x) => x.e.p || x.e.k !== "de")) { toast("Todavía no pintaste días para exportar"); return; }
  const byD = {};
  for (const x of L) (byD[x.e.f] ||= []).push(x);
  const months = [];
  for (let d = parseD(L[0].e.f.slice(0, 7) + "-01"); iso(d).slice(0, 7) <= L[L.length - 1].e.f.slice(0, 7); d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) months.push(iso(d).slice(0, 7));
  const used = new Set(L.map((x) => x.e.k)), cnt = {};
  for (const x of L) if (!p || x.e.p === p.id) cnt[x.e.k] = (cnt[x.e.k] || 0) + 1;
  const who = nombre(), title = p ? p.n : "Todas mis materias";
  const head = p ? (() => {
    const s = pStats(p), ex = s.ex, d = ex ? dias(ex.e.f) : null;
    return `<div class="pdh" style="--pc:${pcol(p)}"><div><small>Planificación de estudio${who ? " de " + esc(who) : ""}</small><h1>${esc(p.n)}</h1><p><span class="pdab" style="background:${pcol(p)}">${esc(p.ab)}</span> ${esc(p.k)}${ex ? ` · <b>${esc(flarga(ex.e.f))}</b>` : ""}</p><p class="pdrg">Del ${esc(fdate(L[0].e.f))} al ${esc(fdate(L[L.length - 1].e.f))}</p></div>
    ${ex && d >= 0 ? `<div class="pdcd"><b>${d}</b><span>${d === 1 ? "día" : "días"} para el ${esc(kl(p))}</span></div>` : ""}</div>`;
  })() : `<div class="pdh" style="--pc:#1b84b0"><div><small>Planificación de estudio${who ? " de " + esc(who) : ""}</small><h1>Todas mis materias</h1><p>Desde el ${esc(fdate(L[0].e.f))} hasta el ${esc(fdate(L[L.length - 1].e.f))}</p></div></div>
    <div class="pdtb"><div class="pdtr4 pdth"><span>Materia</span><span>Qué rindo</span><span>Fecha</span><span>Faltan</span></div>${P.map((q) => { const ex = examOf(q.id), d = ex ? dias(ex.e.f) : null; return `<div class="pdtr4"><span><span class="pdab" style="background:${pcol(q)}">${esc(q.ab)}</span> ${esc(q.n)}</span><span>${esc(q.k)}</span><span>${ex ? esc(fdate(ex.e.f)) : "–"}</span><span>${ex && d >= 0 ? d + (d === 1 ? " día" : " días") : "–"}</span></div>`; }).join("")}</div>`;
  const legend = `<div class="pdleg">${DTK.filter((k) => used.has(k)).map((k) => `<div style="--c:${DT[k].c}"><i></i><span><b>${DT[k].n}</b>${cnt[k] ? ` <em>${cnt[k]} día${cnt[k] > 1 ? "s" : ""}</em>` : ""}<br>${DT[k].d}</span></div>`).join("")}</div>
    ${p ? "" : `<p class="pdnote">En cada día figuran las iniciales de la materia (con su color al costado) y el tipo de día.</p>`}`;
  const dayItems = Object.keys(byD).sort().map((f) => {
    const items = byD[f].filter((x) => !p || x.e.p === p.id || x.e.k === "de");
    return `<div class="pdday"><div class="pddh"><b>${esc(flarga(f))}</b>${f === h ? " <em>hoy</em>" : ""}</div>${items.map((x) => {
      const q = projOf(x.e.p), ts = x.e.ts || [];
      return `<div class="pde" style="--c:${DT[x.e.k].c}"><span class="pdtag" style="background:${DT[x.e.k].c};color:${dtx(x.e.k)}">${DT[x.e.k].n}</span>${!p || !x.e.p ? ` <b>${esc(pNm(q))}</b>` : ""}
      ${ts.length ? `<ul>${ts.map((t) => `<li class="${t.ok ? "ok" : ""}"><span>${t.ok ? "✓" : ""}</span>${esc(t.x)}</li>`).join("")}</ul>` : `<p class="pdmut">${x.e.k === "de" ? "Día libre." : x.e.k === "ex" ? "¡Día del examen!" : DT[x.e.k].d}</p>`}
      ${x.e.nt ? `<p class="pdnt">Nota: ${esc(x.e.nt)}</p>` : ""}</div>`;
    }).join("")}</div>`;
  });
  document.title = "Planificación – " + title;
  closeSheet();
  $("#pdoc").innerHTML = `<div class="pdbar"><button class="btn ghost sm" data-act="pdfx">${I("left", 16, 2)} Volver</button><p>Elegí cómo lo querés, tocá <b>Guardar PDF</b> y en la ventana de impresión elegí <b>Guardar como PDF</b>.</p><div class="seg two pdmode">${[["d", "Oscuro"], ["l", "Claro"]].map(([v, n]) => `<button data-act="pdth" data-v="${v}" class="${pdTheme() === v ? "on" : ""}">${n}</button>`).join("")}</div><button class="btn sm" data-act="pdfgo">${I("dl", 16, 2)} Guardar PDF</button></div>
  <div class="pdpages" id="pdpages"><p class="pdload">Armando el PDF…</p></div><section class="pdpg pdmeasure" aria-hidden="true"><div class="pdin"><div id="pdm"></div></div></section>`;
  document.body.classList.add("pdfv");
  document.body.classList.toggle("pdl", pdTheme() === "l");
  window.scrollTo(0, 0);
  try { await document.fonts.ready; } catch { /* sigue con la fuente que haya */ }
  // Paginado: se mide cada bloque y se arman las hojas A4 una por una.
  const M = $("#pdm"), H = M.parentElement.clientHeight - 2;
  const hOf = (html) => { M.innerHTML = html; return M.getBoundingClientRect().height; };
  const pages = [];
  let cur = [], usedH = 0;
  const flush = () => { if (cur.length) pages.push({ html: cur.join("") }); cur = []; usedH = 0; };
  const flow = (title, contTitle, headRow, items) => {
    items.forEach((it, i) => {
      const lead = i === 0 ? title + (headRow || "") : usedH === 0 ? contTitle + (headRow || "") : "";
      let need = hOf(lead + it);
      if (usedH && usedH + need > H) { flush(); const l2 = contTitle + (headRow || ""); need = hOf(l2 + it); cur.push(l2); }
      else if (lead) cur.push(lead);
      cur.push(it); usedH += need;
    });
  };
  // La primera hoja lleva el encabezado y qué significa cada color; el mes ocupa el resto.
  // Los meses se acomodan enteros: entran varios en una hoja si hay lugar, nunca uno partido en dos.
  const intro = `<div class="pdintro">${head}${legend}</div>`, GAP = 22;
  let grp = [intro], gh = hOf(intro);
  for (const ym of months) {
    let html = pdfMonth(ym, byD, p, used), need = hOf(html);
    if (grp.length && gh + GAP + need > H) {
      if (grp.length > 1 || grp[0] !== intro) { pages.push({ html: grp.join(""), cls: " mon" }); grp = []; gh = 0; }
    }
    const room = H - (grp.length ? gh + GAP : 0);
    if (need > room) { html = pdfMonth(ym, byD, p, used, (room - 46) / 3.7795); need = room; }
    grp.push(html); gh += (grp.length > 1 ? GAP : 0) + need;
  }
  pages.push({ html: grp.join(""), cls: " mon" });
  flow(`<h2>Qué hago cada día</h2>`, `<h2>Qué hago cada día <small>continuación</small></h2>`, "", dayItems);
  flush();
  const N = pages.length, pad = (n) => String(n).padStart(2, "0");
  const box = $("#pdpages");
  if (!box) return;
  box.innerHTML = pages.map((pg, i) => `<section class="pdpg${pg.cls || ""}"><div class="pdin">${pg.html}</div>
    <footer class="pdft"><span class="pdfl"><i></i>${esc(title)}</span><span class="pdpn"><span class="pdpb"><i style="width:${((i + 1) / N) * 100}%"></i></span><b>${pad(i + 1)}</b><em>/ ${pad(N)}</em></span></footer></section>`).join("");
  document.querySelector(".pdmeasure").remove();
  fitPdf();
}
// Vista previa: las hojas A4 se achican para entrar en la pantalla.
function fitPdf() { const b = $("#pdpages"); if (b) b.style.setProperty("--z", Math.min(1, (innerWidth - 20) / 794).toFixed(3)); }
addEventListener("resize", () => { if (document.body.classList.contains("pdfv")) fitPdf(); });
// Modo del PDF (oscuro o claro): se recuerda para la próxima vez.
function pdTheme() { try { return localStorage.getItem("miplan:pdth") === "l" ? "l" : "d"; } catch { return "d"; } }
function setPdTheme(v) {
  try { localStorage.setItem("miplan:pdth", v); } catch { /* sin almacenamiento */ }
  document.body.classList.toggle("pdl", v === "l");
  document.querySelectorAll('[data-act="pdth"]').forEach((b) => b.classList.toggle("on", b.dataset.v === v));
}
function closePdf() { document.body.classList.remove("pdfv", "pdl"); $("#pdoc").innerHTML = ""; document.title = "Mi Plan de Estudios"; }

// Un solo lugar para todo el plan: obligatorias, inglés y optativas, con su avance en cada pestaña.
function carreraTabs(on) {
  const k = stats();
  const t = [["plan", SLOT() ? "Espacios" : "Materias", `${k.oblA}/${OB.length}`], ["ingles", "Inglés", `${k.ingA}/${ING.length}`], ["optativas", "Optativas", `${fmt(k.pts)}/${k.req}${SLOT() ? "" : " pts"}`]];
  return `<div class="ttlrow"><h1 class="ttl">Mi carrera</h1><span class="pctb">${Math.round(k.pct * 100)}%</span></div>
  <div class="ctabs" role="tablist">${t.map(([v, l, n]) => `<a href="#${v}" role="tab" class="${on === v ? "on" : ""}" ${on === v ? 'aria-selected="true"' : ""}><b>${l}</b><small>${n}</small></a>`).join("")}</div>`;
}
function vPlan() {
  const q = F.q.trim().toLowerCase();
  const fl = [["all", "Todas"], ["A", "Aprobadas"], ["C", "Cursando"], ["R", "Regulares"], ["P", "Pendientes"]];
  const ok = (i) => (F.s === "all" || stOf(i.c).s === F.s) && (!q || (i.n + " " + i.c + " " + (i.k || "") + " " + (stOf(i.c).on || "")).toLowerCase().includes(q));
  const blocks = PLAN.mods.map((m, mi) => {
    const all = SEMI.filter((i) => i.mod === mi), items = all.filter(ok);
    if (!items.length) return "";
    const a = all.filter((i) => stOf(i.c).s === "A").length, y = (all.find((i) => i.y) || {}).y;
    return `<section class="card mod"><div class="mh"><h3>${esc(m.name)}</h3><small>${y ? y + "º año · " : ""}${a}/${all.length}</small></div>${bar(a / all.length)}${items.map(row).join("")}</section>`;
  }).join("");
  return `${carreraTabs("plan")}<p class="lead">${esc(PLAN.plan)} (${esc(PLAN.ordCorta)}). Tocá una materia para cargar su estado y tu nota. ${hasCor() ? `El ${I("lock", 13, 2)} marca las que todavía no podés cursar por correlativas.` : ""}</p>
  <input class="search" id="q" type="search" placeholder="Buscar materia o código" value="${esc(F.q)}" autocomplete="off">
  <div class="filters">${fl.map(([k, l]) => `<button class="f${F.s === k ? " on" : ""}" data-act="filter" data-f="${k}">${l}</button>`).join("")}</div>
  ${blocks ? `<div class="cols2">${blocks}</div>` : `<div class="card empty">No hay materias con ese filtro.</div>`}`;
}

function vIngles() {
  const k = stats();
  const R = PLAN.reglas || {};
  if (SLOT()) return `${carreraTabs("ingles")}<p class="lead">Llevás ${k.ingA} de ${ING.length} aprobados. Inglés I, II y III son espacios obligatorios del 1º, 2º y 3º semestre.</p>
  <section class="card rules"><div>${I("key", 20, 2)}<span>Se cursan en el semestre que les corresponde y se acreditan con sus evaluaciones.</span></div><div>${I("key", 20, 2)}<span>Si ya sabés inglés, hay un <b>diagnóstico</b>: si te eximís del cursado, solo rendís las evaluaciones para acreditar el nivel.</span></div><small>${esc(PLAN.ord)}, apartado 5.7</small></section>
  ${bar(k.ingA / ING.length)}
  <section class="card mod" style="margin-top:14px">${ING.map(row).join("")}</section>`;
  return `${carreraTabs("ingles")}<p class="lead">Llevás ${k.ingA} de ${ING.length} aprobados. Son competencias a acreditar, de 120 hs cada una.</p>
  <section class="card rules"><div>${I("key", 20, 2)}<span><b>Inglés Técnico</b>: acreditarlo antes de comenzar el ${R.ingTecnicoAntesSem}º semestre.</span></div><div>${I("key", 20, 2)}<span><b>Inglés Coloquial</b>: acreditarlo antes de comenzar el ${R.ingColoquialAntesSem}º semestre.</span></div><small>Ord. 110/2004-CS y Res. 209/2013-CD</small></section>
  ${bar(k.ingA / ING.length)}
  <section class="card mod" style="margin-top:14px">${ING.map(row).join("")}</section>`;
}

function vOpt() {
  if (SLOT()) return vOptSlots();
  const k = stats(), q = OQ.q.trim().toLowerCase();
  const tf = [["all", "Todas"], ["cor", "Con correlativas"], ["Materia", "Materias"], ["Taller", "Talleres"], ["Actividad Extracurricular", "Extracurriculares"]];
  const res = OPT.filter((i) => !isMine(i.c) && (OQ.t === "all" || (OQ.t === "cor" ? optCor(i) : i.t === OQ.t)) && (!q || (i.n + " " + i.c).toLowerCase().includes(q)))
    .sort((x, y) => (optCor(y) && canCursar(y)) - (optCor(x) && canCursar(x)));
  const mine = mineItems(), falta = Math.max(0, k.req - k.pts);
  return `${carreraTabs("optativas")}<p class="lead">Cada optativa aprobada suma puntos. Necesitás ${k.req} pts para recibirte${falta ? `: te faltan ${fmt(falta)} pts (unas ${Math.ceil(falta / 25)} optativas).` : k.pts > k.req ? `. ¡Ya los superaste! Llevás ${fmt(k.pts - k.req)} pts extra: también suman a tu promedio.` : ". ¡Ya los tenés! Si querés, podés seguir sumando optativas: cuentan para tu promedio."}</p>
  <div class="mh"><b style="font-size:22px">${fmt(k.pts)} <small style="font-size:14px;color:var(--mute)">de ${k.req} pts</small></b><small>Cada lote = 1 optativa</small></div>
  ${lots(k.pts, k.req)}
  <section class="card mod"><div class="mh"><h3>Mis optativas</h3><small>${mine.length} elegida${mine.length === 1 ? "" : "s"}</small></div>${mine.length ? mine.map(row).join("") : `<div class="empty">Todavía no elegiste optativas. Buscalas en el catálogo y tocá +.</div>`}</section>
  <div class="sec"><h2>Catálogo</h2><small style="color:var(--mute)">${res.length} disponibles</small></div>
  <input class="search" id="oq" type="search" placeholder="Buscar en ${OPT.length} optativas" value="${esc(OQ.q)}" autocomplete="off">
  <div class="filters">${tf.map(([v, l]) => `<button class="f${OQ.t === v ? " on" : ""}" data-act="otype" data-t="${esc(v)}">${l}</button>`).join("")}</div>
  <section class="card mod">${res.slice(0, 40).map((i) => { const cc = optCor(i), ok = !cc || canCursar(i); return `<div class="row"><span class="nm" data-act="edit" data-c="${esc(i.c)}" role="button" tabindex="0">${esc(i.n)}<small>${esc(i.c)} · ${esc(i.t)} · ${fmt(i.pts)} pts${cc ? ` · <span class="${ok ? "okc" : "noc"}">${ok ? "correlativas cumplidas" : "te faltan correlativas"}</span>` : ""}</small></span>${!ok ? `<span class="lk" title="Te faltan correlativas">${I("lock", 16, 2)}</span>` : ""}<button class="add" data-act="addopt" data-c="${esc(i.c)}" aria-label="Agregar ${esc(i.n)}">+</button></div>`; }).join("") || `<div class="empty">Sin resultados.</div>`}
  ${res.length > 40 ? `<p class="note">Mostrando 40 de ${res.length}. Buscá por nombre para encontrar el resto.</p>` : ""}</section>`;
}

function vOptSlots() {
  const k = stats(), falta = Math.max(0, k.req - k.pts), ex = extras();
  const lots3 = `<div class="lots">${SLOTS.concat(ex).map((i, n) => { const ok = stOf(i.c).s === "A", x = !!i.extra; return `<div class="lot${ok ? " full" : ""}${x ? " xtra" : ""}" data-tip="${esc(i.n)}: ${ok ? "aprobada" : "pendiente"}"><i style="height:${ok ? 100 : 0}%"></i><b class="${ok ? "" : "mt"}">${ok ? "✓" : "+4 cr"}</b><small>${x ? "Extra" : ["I", "II", "III"][n] || n + 1}</small></div>`; }).join("")}</div>`;
  const extraTxt = k.pts > k.req ? ` ¡Ya los superaste! Llevás ${k.pts - k.req} extra: también ${k.pts - k.req > 1 ? "suman" : "suma"} a tu promedio.` : ". ¡Ya los tenés! Si querés, podés sumar más: cuentan para tu promedio.";
  return `${carreraTabs("optativas")}<p class="lead">El plan tiene ${k.req} espacios optativos o electivos de ${PLAN.optHoras} hs (${PLAN.optCred} créditos) cada uno${falta ? `: te falta${falta > 1 ? "n" : ""} ${falta}.` : "." + extraTxt}</p>
  <div class="mh"><b style="font-size:22px">${k.pts} <small style="font-size:14px;color:var(--mute)">de ${k.req}</small></b><small>${k.pts * PLAN.optCred} de ${k.req * PLAN.optCred} créditos</small></div>
  ${lots3}
  <section class="card mod"><div class="mh"><h3>Mis optativas</h3><small>Tocá para cargarlas</small></div>${SLOTS.concat(ex).map(row).join("")}
  <button class="addx" data-act="addextra">+ Agregar otra optativa / electiva</button></section>
  <section class="card rules" style="margin-top:14px"><div>${I("key", 20, 2)}<span><b>Optativas</b>: las ofrece la Facultad.</span></div><div>${I("key", 20, 2)}<span><b>Electivas</b>: las elegís entre propuestas de la UNCuyo u otras universidades, acordes al perfil de la carrera.</span></div><div>${I("key", 20, 2)}<span>Vale una de más horas o créditos, pero el excedente <b>no se acumula</b> para otra.</span></div><div>${I("lock", 20, 2)}<span><b>Correlativas</b>: no tienen propias. Para cursar la Optativa I (6º sem.) necesitás todo el 2º semestre aprobado; la II (7º), todo el 3º; la III (8º), todo el 4º.</span></div><small>${esc(PLAN.ord)}, apartado 5.9 · Res. 404/2023-CD, Art. 3</small></section>`;
}

function vStats() {
  const k = stats();
  const buck = [4, 5, 6, 7, 8, 9, 10].map((n) => ({ n, l: k.gr.filter((g) => Math.floor(g.n) === n || (n === 4 && g.n < 4)) }));
  const mx = Math.max(1, ...buck.map((b) => b.l.length));
  const mode = buck.reduce((a, b) => (b.l.length > a.l.length ? b : a));
  const years = [1, 2, 3, 4, 5].map((y) => {
    const all = OB.filter((i) => i.y === y), a = all.filter((i) => stOf(i.c).s === "A"), g = k.gr.filter((x) => x.i.y === y && OB.includes(x.i));
    return { y, p: all.length ? a.length / all.length : 0, a: a.length, t: all.length, avg: g.length ? g.reduce((s, x) => s + x.n, 0) / g.length : null };
  });
  const ex = k.gr.filter((g) => g.o === "Examen").length, pr = k.prom, ot = k.gr.length - ex - pr, tt = Math.max(1, k.gr.length);
  const hs = horas();
  const remN = remaining(k);
  const maxAvg = k.gr.length + remN ? (k.gr.reduce((a, g) => a + g.n, 0) + 10 * remN) / (k.gr.length + remN) : null;
  const lead = k.gr.length ? `Tu promedio es ${fmt(k.avg)} y la nota más frecuente es ${mode.n}.` : "Cuando cargues notas vas a ver acá tu rendimiento.";
  return `<a class="back" href="#inicio">${I("left", 18)} Inicio</a><h1 class="ttl">Estadísticas</h1><p class="lead">${lead}</p>
  <div class="kpis"><div class="card kpi"><small>Promedio general</small><b>${fmt(k.avg)}</b><span>${k.gr.length} notas</span></div>
  <div class="card kpi"><small>Avance</small><b>${Math.round(k.pct * 100)}%</b><span>${fmt(k.done)} de ${k.total} ${unid()}</span></div>
  <div class="card kpi"><small>Te faltan</small><b>${fmt(k.total - k.done)}</b><span>${unid()} para recibirte</span></div>
  <div class="card kpi"><small>Promocionadas</small><b>${pr}</b><span>${Math.round((pr / tt) * 100)}% de las aprobadas</span></div>
  <div class="card kpi"><small>Horas aprobadas</small><b>${hs.apr.toLocaleString("es-AR")}</b><span>de ${hs.tot.toLocaleString("es-AR")} hs del plan${hs.crTot ? ` · ${hs.crApr} de ${hs.crTot} créditos` : ""}</span></div>
  <div class="card kpi"><small>Promedio máximo posible</small><b>${fmt(maxAvg)}</b><span>si sacás 10 en lo que falta</span></div></div>
  <section class="card chart sim"><h3>Simulador de promedio</h3><p>¿Con qué promedio querés recibirte?</p>
  <div class="simrow"><button class="stp" data-act="sim" data-d="-0.5" aria-label="Bajar">−</button><input class="inp" id="tgt" type="number" min="1" max="10" step="0.1" inputmode="decimal" value="${SIM}"><button class="stp" data-act="sim" data-d="0.5" aria-label="Subir">+</button></div>
  <p id="simr" class="simr">${esc(simText())}</p></section>
  <section class="card chart"><h3>Distribución de notas</h3><p>Cantidad de materias aprobadas con cada nota</p>
  <div class="cols">${buck.map((b) => `<div class="col" data-tip="${b.l.length ? esc(b.l.map((g) => g.i.n).join(", ")) : "Ninguna"}">${b.l.length || ""}<i class="${b.l.length ? "" : "z"}" style="height:${(b.l.length / mx) * 130}px"></i></div>`).join("")}</div>
  <div class="xl">${buck.map((b) => `<span>${b.n === 4 ? "≤4" : b.n}</span>`).join("")}</div></section>
  <section class="card chart"><h3>Avance por año</h3><p>Obligatorias aprobadas y promedio de cada año</p>
  <div class="yr" style="color:var(--mute);font-size:12px;padding-top:0"><span></span><span></span><em style="color:inherit">Avance</em><em style="color:inherit">Prom.</em></div>
  ${years.map((r) => `<div class="yr" data-tip="${r.a} de ${r.t} materias aprobadas"><span>${r.y}º año</span>${bar(r.p)}<b>${Math.round(r.p * 100)}%</b><em>${fmt(r.avg)}</em></div>`).join("")}</section>
  <section class="card chart"><h3>Cómo aprobaste</h3><p>Promoción frente a examen final</p>
  <div class="split">${pr ? `<div style="flex:${pr};background:#1b84b0" data-tip="${pr} por promoción">${pr}</div>` : ""}${ex ? `<div style="flex:${ex};background:#5b6069" data-tip="${ex} por examen">${ex}</div>` : ""}${ot ? `<div style="flex:${ot};background:#34373e" data-tip="${ot} sin forma cargada">${ot}</div>` : ""}</div>
  <div class="legend"><span><i style="background:#1b84b0"></i>Promoción</span><span><i style="background:#5b6069"></i>Examen</span><span><i style="background:#34373e"></i>Otra / sin dato</span></div></section>`;
}

/* ---------- importar historia académica (PDF de SIU Guaraní) ---------- */
let IMP = null; // { st: "idle"|"busy"|"prev"|"err", msg, alumno, cambios, iguales, noRec, fname }
const RANK = { P: 0, C: 1, R: 2, A: 3 };
const fdmy = (f) => (f ? f.split("-").reverse().join("/") : "");
const descE = (e) => e.s === "A" ? `Aprobada ${e.nota == null ? "(A)" : fmt(e.nota)}${e.o ? " · " + e.o : ""}${e.f ? " · " + fdmy(e.f) : ""}` : SL[e.s] + (e.f ? " · " + fdmy(e.f) : "");
let pdfjsP = null;
function loadPdfjs() {
  const u = "/vendor/pdf.min.mjs";
  return (pdfjsP ||= import(u).then((m) => { m.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs"; return m; }));
}
function planMatch(res) {
  const pool = SLOT() ? SEMI.filter((i) => i.kind === "ob") : OB.concat(ING, OPT);
  const byName = new Map(pool.map((i) => [normName(i.n), i]));
  // Plan 2023: optativas ya cargadas con ese nombre (para no duplicarlas si se importa otra vez).
  const optByName = new Map(SLOT() ? SLOTS.concat(extras()).filter((i) => stOf(i.c).on).map((i) => [normName(stOf(i.c).on), i]) : []);
  const used = new Set(), cambios = [], noRec = [];
  let iguales = 0;
  const freeOpt = () => {
    const s = SLOTS.find((i) => !used.has(i.c) && !isMine(i.c));
    if (s) return s;
    let n = 51; while (n < 70 && (isMine("23-" + n) || used.has("23-" + n))) n++;
    return n < 70 ? { c: "23-" + n, n: "Optativa / Electiva extra", kind: "sl", extra: true } : null;
  };
  for (const r of res) {
    const nn = normName(r.nombre);
    let it = SLOT() ? byName.get(nn) : BY[r.code] || byName.get(nn);
    let asOpt = false;
    if (!it && SLOT()) { it = optByName.get(nn) || freeOpt(); asOpt = !!it; }
    if (!it || used.has(it.c)) { noRec.push(r); continue; }
    used.add(it.c);
    const prev = isMine(it.c) ? DOC.items[it.c] : null, ps = prev ? prev.s : "P";
    const e = { ...r.e };
    if (asOpt || it.kind === "sl") e.on = r.nombre;
    if (e.s !== "A" && prev && prev.px) e.px = prev.px;
    const igual = prev && prev.s === e.s && (prev.nota ?? null) === (e.nota ?? null) && (e.s !== "A" || (prev.o || "") === e.o);
    if (igual) { iguales++; continue; }
    if (RANK[e.s] < RANK[ps]) { iguales++; continue; } // lo cargado en la app es más nuevo que el PDF
    cambios.push({ c: it.c, n: asOpt ? (SLOTS.includes(it) ? it.n : "Optativa / Electiva extra") : it.n, sub: asOpt ? r.nombre : "", e, nuevo: !prev });
  }
  return { cambios, iguales, noRec };
}
async function readHistoria(file) {
  if (!file) return;
  if (file.size > 15e6) { IMP = { st: "err", msg: "El archivo es muy grande. Tiene que ser el PDF de la historia académica." }; render(); return; }
  IMP = { st: "busy", fname: file.name }; render();
  try {
    const data = new Uint8Array(await file.arrayBuffer());
    // SIU Guaraní lo descarga sin ".pdf": se reconoce por el contenido (empieza con "%PDF-"), no por el nombre.
    if (String.fromCharCode(...data.subarray(0, 1024)).indexOf("%PDF-") < 0) throw Object.assign(new Error("no pdf"), { user: "Ese archivo no es un PDF. Elegí la historia académica que descargaste de SIU Guaraní." });
    const pdfjs = await loadPdfjs();
    const h = parseHistoria(await pdfLines(pdfjs, data));
    if (!h.filas.length) throw Object.assign(new Error("vacío"), { user: "No encontramos materias en ese PDF. ¿Es la Historia académica descargada de SIU Guaraní?" });
    IMP = { st: "prev", off: new Set(), fname: file.name, alumno: h.alumno, total: resumir(h.filas).length, ...planMatch(resumir(h.filas)) };
  } catch (e) {
    IMP = { st: "err", msg: e.user || "No se pudo leer el PDF. Probá descargarlo de nuevo desde SIU Guaraní." };
  }
  render(); window.scrollTo(0, 0);
}
function confirmImport() {
  if (!IMP || IMP.st !== "prev") return;
  const list = IMP.cambios.filter((x) => !IMP.off.has(x.c)).map((x) => [x.c, x.e]);
  if (IMP.alumno && !nombre()) setPerfil({ nombre: IMP.alumno, legajo: (DOC.perfil && DOC.perfil.legajo) || "" }, "");
  const n = list.length;
  IMP = null;
  location.hash = "#inicio";
  if (n) applyBatch(list, `Listo: se cargaron ${n} materia${n > 1 ? "s" : ""} desde tu historia académica`);
  else toast("Tu plan ya estaba al día con ese PDF");
}
function pdfBar() {
  // Barra del visor de PDF del navegador, con el botón de descarga resaltado (como en el video de ejemplo).
  return `<svg class="pdfbar" viewBox="0 0 320 40" role="img" aria-label="Barra del visor de PDF: botón de descarga arriba a la derecha">
  <rect width="320" height="40" rx="8" fill="#2b2d31"/><path d="M12 14h12M12 20h12M12 26h12" stroke="#c9ccd1" stroke-width="2" stroke-linecap="round"/>
  <text x="34" y="24.5" fill="#e9ebee" font-size="11" font-family="Poppins,sans-serif" font-weight="600">historia_academica</text>
  <rect x="150" y="12" width="44" height="16" rx="4" fill="#1d1f23"/><text x="172" y="24" fill="#c9ccd1" font-size="9.5" text-anchor="middle" font-family="Poppins,sans-serif">1 / 3</text>
  <circle cx="262" cy="20" r="14" fill="none" stroke="#1b84b0" stroke-width="2"><animate attributeName="r" values="12;16;12" dur="1.6s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;.35;1" dur="1.6s" repeatCount="indefinite"/></circle>
  <g stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M262 12v10M258 18l4 4 4-4M256 26h12"/></g>
  <g stroke="#c9ccd1" stroke-width="1.6" fill="none" stroke-linejoin="round"><rect x="283" y="14" width="12" height="10" rx="2"/><path d="M286 14v-3h6v3M286 21h6"/></g>
  <circle cx="309" cy="14" r="1.4" fill="#c9ccd1"/><circle cx="309" cy="20" r="1.4" fill="#c9ccd1"/><circle cx="309" cy="26" r="1.4" fill="#c9ccd1"/></svg>`;
}
function vImport() {
  const back = `<a class="back" href="#perfil">${I("left", 18)} Perfil</a><h1 class="ttl">Importar historia académica</h1>`;
  const pick = (txt, ghost) => `<label class="btn full${ghost ? " ghost" : ""}" for="hfile">${I("up", 20, 2)} ${txt}</label><input type="file" id="hfile" hidden>`;
  if (IMP && IMP.st === "busy") return `${back}<section class="card empty">Leyendo ${esc(IMP.fname || "el PDF")}…</section>`;
  if (IMP && IMP.st === "prev") {
    const cnt = { A: 0, R: 0, C: 0 };
    for (const x of IMP.cambios) cnt[x.e.s] = (cnt[x.e.s] || 0) + 1;
    return `${back}<p class="lead">${IMP.alumno ? `Historia académica de <b>${esc(IMP.alumno)}</b>. ` : ""}Encontramos ${IMP.total} materias. Revisá y confirmá: se cargan en tu ${esc(PLAN.plan)}.</p>
    <div class="pills imps"><div class="card pill on"><small>Aprobadas</small><b>${cnt.A}</b></div><div class="card pill"><small>Regulares</small><b>${cnt.R}</b></div><div class="card pill"><small>Cursando</small><b>${cnt.C}</b></div><div class="card pill"><small>Al día</small><b>${IMP.iguales}</b></div></div>
    ${IMP.cambios.length ? `<section class="card mod"><div class="mh"><h3>Se van a cargar</h3><small>${IMP.cambios.length} cambio${IMP.cambios.length > 1 ? "s" : ""}</small></div>${IMP.cambios.map((x) => { const off = IMP.off.has(x.c); return `<button class="row irow${off ? " off" : ""}" data-act="imptog" data-c="${esc(x.c)}" aria-pressed="${!off}"><span class="ck">${off ? "" : "✓"}</span><span class="nm">${esc(x.n)}<small>${x.sub ? esc(x.sub) + " · " : ""}${esc(descE(x.e))}</small></span><span class="tag${off ? " no" : x.nuevo ? "" : " up"}">${off ? "No cargar" : x.nuevo ? "Nueva" : "Actualiza"}</span></button>`; }).join("")}<p class="note">Tocá una fila para no cargarla.</p></section>`
      : `<section class="card empty">Tu plan ya está al día con este PDF: no hay nada nuevo para cargar.</section>`}
    ${IMP.noRec.length ? `<section class="card mod"><div class="mh"><h3>No están en tu plan</h3><small>${IMP.noRec.length}</small></div>${IMP.noRec.map((r) => `<div class="row"><span class="nm">${esc(r.nombre)}<small>${esc(r.code)} · ${esc(descE(r.e))}</small></span></div>`).join("")}<p class="note">No se cargan. Si alguna corresponde, cargala a mano desde el plan o las optativas.</p></section>` : ""}
    <div class="sbtn" style="margin-top:6px"><button class="btn ghost" data-act="impcancel">Cancelar</button><button class="btn" data-act="impok">${IMP.cambios.length ? "Cargar " + (IMP.cambios.length - IMP.off.size) : "Listo"}</button></div>
    <p class="note">Si ya habías cargado algo más nuevo que el PDF (por ejemplo, una materia aprobada después), se respeta lo tuyo.</p>`;
  }
  const steps = [
    ["Entrá a <b>SIU Guaraní</b> con tu usuario y contraseña.", ""],
    ["Abrí tu <b>Historia académica</b> (menú <b>Reportes</b>) y generala en <b>PDF</b>.", ""],
    ["Con el PDF abierto, tocá el botón de <b>descarga</b> que está arriba a la derecha.", pdfBar()],
    ["Tocá <b>Guardar</b>. Queda en <b>Descargas</b> como <i>historia_academica</i>. Puede que se guarde <b>sin el “.pdf”</b> en el nombre: no importa, la app lo reconoce igual. En el celular suele descargarse directo.", ""],
    ["Volvé acá, tocá <b>Elegir archivo</b> y seleccioná <i>historia_academica</i> (buscalo en <b>Descargas</b>).", ""],
  ];
  return `${back}<p class="lead">Cargá lo que ya cursaste sin tipear materia por materia. Después solo vas a cargar lo nuevo (o podés volver a importar un PDF actualizado).</p>
  ${IMP && IMP.st === "err" ? `<div class="card alert" role="alert">${I("warn", 22, 2)}<span>${esc(IMP.msg)}</span></div>` : ""}
  <section class="card steps"><h3>Cómo descargar tu historia académica</h3><ol>${steps.map(([t, x], n) => `<li><span class="sn">${n + 1}</span><div>${t}${x}</div></li>`).join("")}</ol></section>
  ${pick("Elegir archivo")}
  <p class="note">${I("lock", 13, 2)} El PDF se lee en tu dispositivo y no se sube a ningún lado. Solo se guardan las notas que confirmes.</p>`;
}

/* ---------- compartir el progreso ---------- */
const SH = { t: "progreso", f: "story", code: null, name: true };
let SHB = null, SHURL = null, SHTOK = 0;
const BADGE = {
  cap: ["M2 9l10-5 10 5-10 5z", "M6 11v5c3 2.5 9 2.5 12 0v-5"],
  flag: ["M6 21V4", "M6 4h11l-2.5 4 2.5 4H6"],
  star: ["M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"],
  trophy: ["M8 4h8v5a4 4 0 0 1-8 0z", "M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4", "M12 13v4M9 20h6"],
  bolt: ["M13 3 5 14h6l-1 7 8-11h-6z"],
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  lang: ["M4 5h16v11H9l-5 4z", "M8 9h8M8 12h5"],
  plus: ["M12 5v14M5 12h14"],
  cal: ["M4 6h16v14H4z", "M4 10h16M9 3v5M15 3v5"],
};
function logros() {
  const k = stats(), L = [], pct = k.pct;
  if (pct >= 1) L.push({ icon: "cap", label: "¡Me recibí!" });
  else if (pct >= 0.75) L.push({ icon: "flag", label: "Recta final" });
  else if (pct >= 0.5) L.push({ icon: "flag", label: "Mitad de carrera" });
  else if (pct >= 0.25) L.push({ icon: "flag", label: "25% de la carrera" });
  let yrs = 0;
  for (let y = 1; y <= 5; y++) { const all = OB.filter((i) => i.y === y); if (all.length && all.every((i) => stOf(i.c).s === "A")) yrs = y; else break; }
  if (yrs) L.push({ icon: "cal", label: yrs === 1 ? "1º año completo" : `${yrs} años completos` });
  if (k.gr.length >= 5 && k.avg >= 9) L.push({ icon: "star", label: "Promedio 9+" });
  else if (k.gr.length >= 5 && k.avg >= 8) L.push({ icon: "star", label: "Promedio 8+" });
  const tens = k.gr.filter((g) => g.n === 10).length;
  if (tens) L.push({ icon: "trophy", label: tens === 1 ? "Un 10" : `${tens} dieces` });
  if (k.prom >= 3) L.push({ icon: "bolt", label: `${k.prom} promociones` });
  if (ING.length && ING.every((i) => stOf(i.c).s === "A")) L.push({ icon: "lang", label: "Inglés acreditado" });
  if (k.pts >= k.req) L.push({ icon: "plus", label: "Optativas completas" });
  if (k.aprob >= 10) L.push({ icon: "check", label: `${Math.floor(k.aprob / 10) * 10}+ aprobadas` });
  return L;
}
const aprobadasList = () => allItems().filter((i) => stOf(i.c).s === "A").sort((a, b) => (stOf(b.c).f || "").localeCompare(stOf(a.c).f || "") || a.n.localeCompare(b.n));
function shareData() {
  const k = stats(), pct = Math.round(k.pct * 100), falta = Math.max(0, Math.ceil(k.total - k.done - 1e-9)), u = unid();
  const card = { nombre: SH.name ? nombre().slice(0, 32) : "", carrera: "Ingeniería Industrial · UNCuyo" };
  const st3 = [["Avance", pct + "%"], ["Aprobadas", String(k.aprob)], ["Promedio", fmt(k.avg)]];
  if (SH.t === "materia") {
    const list = aprobadasList(), i = BY[SH.code] && stOf(SH.code).s === "A" ? BY[SH.code] : list[0];
    if (!i) return null;
    const t = stOf(i.c), nm = t.on && i.kind === "sl" ? t.on : i.n;
    Object.assign(card, { kicker: t.o === "Promoción" ? "¡Promocioné!" : "¡Aprobé!", title: nm,
      sub: [t.o, t.f ? fdmy(t.f) : "", PLAN.plan].filter(Boolean).join(" · "),
      graphic: { type: "nota", center: t.nota == null ? "A" : fmt(t.nota), centerSub: t.nota == null ? "equivalencia" : "nota" }, stats: st3 });
    return { card, code: i.c, text: `¡Aprobé ${nm}${t.nota != null ? " con " + fmt(t.nota) : ""}! 🎉`, file: "aprobada" };
  }
  if (SH.t === "falta") {
    Object.assign(card, { kicker: falta === 0 ? "¡Lo logré!" : pct >= 50 ? "La recta final" : "Paso a paso",
      title: falta === 0 ? "¡Me recibí de Ingeniero/a Industrial!" : falta <= 10 ? "¡Me falta muy poco!" : "Cada vez falta menos",
      sub: falta === 0 ? "Ingeniería Industrial · UNCuyo" : `para recibirme de Ingeniería Industrial`,
      graphic: { type: "ring", p: k.pct, center: String(falta), centerSub: falta === 1 ? (u === "espacios" ? "espacio" : "materia") : u },
      stats: [["Avance", pct + "%"], ["Aprobadas", String(k.aprob)], ["Promedio", fmt(k.avg)]] });
    return { card, text: (falta === 0 ? "¡Me recibí de Ingeniería Industrial! 🎓" : `¡Me faltan solo ${falta} ${falta === 1 ? (u === "espacios" ? "espacio" : "materia") : u} para recibirme! 🎓`), file: "me-falta" };
  }
  if (SH.t === "logros") {
    const L = logros();
    Object.assign(card, { kicker: "Mis logros", title: L.length ? (L.length === 1 ? "¡Mi primer logro!" : `${L.length} logros desbloqueados`) : "¡Recién empiezo!",
      sub: "Ingeniería Industrial · UNCuyo", graphic: L.length ? { type: "badges", list: L } : { type: "ring", p: k.pct, center: pct + "%", centerSub: "de la carrera" }, stats: st3 });
    return { card, text: "Mis logros en Ingeniería Industrial 🏆", file: "logros" };
  }
  Object.assign(card, { kicker: "Mi avance en la carrera", title: k.aprob === 1 ? "¡Ya aprobé mi primera materia!" : `¡Ya aprobé ${k.aprob} ${u === "espacios" ? "espacios" : "materias"}!`,
    sub: `Ingeniería Industrial · UNCuyo · ${PLAN.plan}`, graphic: { type: "ring", p: k.pct, center: pct + "%", centerSub: "de la carrera" },
    stats: [["Promedio", fmt(k.avg)], ["Promociones", String(k.prom)], ["Me faltan", String(falta)]] });
  return { card, text: `¡Llevo el ${pct}% de Ingeniería Industrial! 💪`, file: "progreso" };
}
async function updateShare() {
  const tok = ++SHTOK, d = shareData(), img = $("#shimg");
  if (!d || !img) return;
  const cv = document.createElement("canvas");
  await drawCard(cv, SH.f, d.card, BADGE);
  const blob = await new Promise((r) => cv.toBlob(r, "image/png"));
  if (tok !== SHTOK || !blob) return;
  if (SHURL) URL.revokeObjectURL(SHURL);
  SHB = blob; SHURL = URL.createObjectURL(blob);
  const el = $("#shimg"); if (el) { el.src = SHURL; el.closest(".shprev").classList.remove("busy"); }
}
const shName = () => { const d = shareData(); return `${d ? d.file : "progreso"}-${FORMATOS[SH.f].nombre.toLowerCase()}.png`; };
function downloadShare() {
  if (!SHURL) return;
  const a = document.createElement("a"); a.href = SHURL; a.download = shName(); document.body.appendChild(a); a.click(); a.remove();
  toast("Imagen descargada");
}
async function doShare() {
  if (!SHB) return;
  const file = new File([SHB], shName(), { type: "image/png" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    // Solo la imagen: sin texto ni enlaces.
    try { await navigator.share({ files: [file] }); } catch (e) { if (e && e.name !== "AbortError") toast("No se pudo compartir"); }
  } else downloadShare();
}
function vShare() {
  const tps = [["progreso", "Mi avance"], ["materia", "Aprobé una materia"], ["logros", "Mis logros"], ["falta", "Lo que me falta"]];
  const ap = aprobadasList();
  if (SH.t === "materia" && (!SH.code || stOf(SH.code).s !== "A") && ap[0]) SH.code = ap[0].c;
  const sel = SH.t === "materia" ? (ap.length ? `<label class="lbl" for="shmatsel">Materia</label><select class="inp" id="shmatsel">${ap.map((i) => `<option value="${esc(i.c)}" ${i.c === SH.code ? "selected" : ""}>${esc(stOf(i.c).on && i.kind === "sl" ? stOf(i.c).on : i.n)}${stOf(i.c).nota != null ? " · " + fmt(stOf(i.c).nota) : " · A"}</option>`).join("")}</select>` : `<div class="card empty">Todavía no tenés materias aprobadas para presumir.</div>`) : "";
  const F = FORMATOS[SH.f];
  return `<a class="back" href="#inicio">${I("left", 18)} Inicio</a><h1 class="ttl">Compartí tu progreso</h1><p class="lead">Elegí qué querés presumir y en qué formato. La imagen se arma en tu dispositivo.</p>
  <div class="filters">${tps.map(([v, l]) => `<button class="f${SH.t === v ? " on" : ""}" data-act="sht" data-t="${v}">${l}</button>`).join("")}</div>
  ${sel}
  <div class="seg three shfmt">${Object.entries(FORMATOS).map(([key, f]) => `<button data-act="shf" data-f="${key}" class="${SH.f === key ? "on" : ""}"><b>${f.nombre}</b><small>${f.sub}</small></button>`).join("")}</div>
  <div class="shprev ${SH.f} busy"><img id="shimg" alt="Vista previa de la imagen (${F.w}×${F.h})"></div>
  <label class="tgl"><input type="checkbox" id="shname" ${SH.name ? "checked" : ""}><span>Mostrar mi nombre</span></label>
  <div class="sbtn"><button class="btn ghost" data-act="shdl">${I("dl", 18, 2)} Descargar</button><button class="btn" data-act="shshare">${I("share", 18, 2)} Compartir</button></div>
  <p class="note">En el celular, <b>Compartir</b> abre WhatsApp, Instagram y tus otras apps. En la compu, descargá la imagen (${F.w}×${F.h}) y adjuntala donde quieras.</p>`;
}

function vPerfil() {
  const n = nombre(), ini = (n || USER.email).split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const lg = DOC.perfil && DOC.perfil.legajo;
  const me = SOC.d && SOC.d.me, ph = me && me.ph;
  return `<h1 class="ttl">Perfil</h1>
  <section class="card prof"><button class="av${ph ? " ph" : ""}" data-act="sfoto" aria-label="${ph ? "Cambiar foto de perfil" : "Poner foto de perfil"}">${ph ? `<img src="/api/social?op=foto&u=${encodeURIComponent(me.u)}&v=${ph}" alt="">` : esc(ini)}<i>${I("up", 13, 2.2)}</i></button><div><h3>${esc(n || "Sin nombre")}</h3><small>${esc(USER.email)}</small><small>${lg ? "Legajo " + esc(lg) + " · " : ""}${esc(PLAN.carrera)} · ${esc(PLAN.plan)}</small></div></section>
  <section class="card set">
    <div class="ln"><span>Plan de estudios: ${esc(PLAN.plan)}<small>${esc(PLAN.ord)}. Lo elegiste al crear tu cuenta y no se puede cambiar.</small></span>${I("lock", 18)}</div>
    <a class="ln" href="#importar"><span>Importar historia académica<small>Cargá tu avance desde el PDF de SIU Guaraní</small></span>${I("chev", 18)}</a>
    <button class="ln" data-act="editperfil"><span>Editar nombre y legajo</span>${I("chev", 18)}</button>
    <button class="ln" data-act="sfoto"><span>${ph ? "Cambiar foto de perfil" : "Poner foto de perfil"}<small>Opcional. Ayuda a que tus compañeros te reconozcan si hay alguien con tu mismo nombre.</small></span>${I("chev", 18)}</button>
    ${ph ? `<button class="ln" data-act="sfotodel"><span>Quitar foto de perfil</span>${I("chev", 18)}</button>` : ""}
    <button class="ln" data-act="chpass"><span>Cambiar contraseña</span>${I("chev", 18)}</button>
    <button class="ln" data-act="anim" role="switch" aria-checked="${!animOff()}"><span>Animaciones<small>Movimiento de tarjetas, números y engranajes</small></span><i class="sw${animOff() ? "" : " on"}"></i></button>
    ${standalone() ? "" : `<button class="ln" data-act="install"><span>Instalar la app<small>Agregala a la pantalla de inicio del celular</small></span>${I("chev", 18)}</button>`}
  </section>
  <section class="card set">
    <button class="ln" data-act="syncnow"><span>Sincronizar ahora<small>Tu progreso se guarda en tu cuenta y se ve igual en todos tus dispositivos.</small></span>${I("chev", 18)}</button>
    <button class="ln" data-act="copy"><span>Copiar mis datos (JSON)</span>${I("chev", 18)}</button>
    <button class="ln red" data-act="wipe" id="wipe"><span>Borrar todas mis notas, fechas y planificaciones</span></button>
  </section>
  <button class="btn ghost full" data-act="logout">Cerrar sesión</button>
  <p class="note brandnote"><img src="/icons/logo-96.png" alt="" width="22" height="22">Mi Plan de Estudios · ${esc(PLAN.carrera)} ${esc(PLAN.plan)}</p>`;
}

/* ---------- compañeros: seguidores, invitaciones, búsqueda y notificaciones ---------- */
// SOC.d: lo que devuelve el servidor (mi perfil, seguidores, seguidos, solicitudes y notificaciones).
const SOC = { d: null, q: "", res: null, qid: 0, qt: null, prof: {}, pl: new Set(), busy: new Set(), pn: false, seen0: 0, synced: false, tab: "", vu: "", vp: null, loading: false, gp: {}, vg: "", gu: "", gpid: "", gm: 0 };
let RO = null; // planificación de otra persona que se está mirando (solo lectura): { u, doc }
async function sapi(method, data) {
  try { await refreshSession(); } catch { /* sigue con el token actual */ }
  const get = method === "GET";
  const r = await fetch(get ? "/api/social?" + new URLSearchParams(data || {}) : "/api/social", {
    method, credentials: "same-origin", cache: "no-store",
    headers: get ? {} : { "content-type": "application/json" }, body: get ? undefined : JSON.stringify(data),
  });
  if (r.status === 401) throw Object.assign(new Error("auth"), { auth: true });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || "No se pudo completar. Revisá tu conexión."), { data: d });
  return d;
}
const myCarrera = () => (PLAN ? `${PLAN.carrera} · ${PLAN.plan}` : "");
const SOCV = new Set(["companeros", "usuario", "perfil", "solicitudes", "grupo"]);
function socSet(d) {
  if (!d || !d.me) return;
  SOC.d = d; drawBell();
  if (SOC.pn) drawNtf();
  if (SOCV.has(view) && !$("#ov").classList.contains("open")) render(true);
}
async function socLoad() {
  if (!USER || !navigator.onLine || SOC.loading) return;
  SOC.loading = true;
  try { socSet(await sapi("GET", { op: "me" })); } catch { /* se reintenta en el próximo ciclo */ }
  SOC.loading = false;
}
async function socPerfil() {
  try { socSet(await sapi("POST", { op: "perfil", n: nombre(), c: myCarrera() })); SOC.synced = true; } catch { /* se reintenta al volver a entrar */ }
}
const pendInv = () => { try { return localStorage.getItem("miplan:inv"); } catch { return null; } };
async function socEnter() {
  await socPerfil();
  const c = pendInv();
  if (c) socJoin(c);
}
// Abrió el link de invitación de alguien: lo sigue directo.
async function socJoin(c) {
  try { localStorage.removeItem("miplan:inv"); } catch { /* sin almacenamiento */ }
  if (!SOC.synced) await socPerfil();
  try {
    const r = await sapi("POST", { op: "unirse", c });
    await socLoad();
    const n = ((SOC.d && SOC.d.fg.find((x) => x.u === r.u)) || {}).n || "tu compañero";
    location.hash = "#u/" + r.u;
    toast(r.already ? `Ya seguías a ${n}` : `¡Listo! Ahora seguís a ${n}`);
  } catch (e) {
    if (e.auth) { syncErr(e); return; }
    toast(e.message);
  }
}
const stU = (u) => { const d = SOC.d || { fg: [], fr: [], ri: [], ro: [] }; return { fg: d.fg.some((x) => x.u === u), fr: d.fr.some((x) => x.u === u), ri: d.ri.some((x) => x.u === u), ro: d.ro.includes(u) }; };
const inis = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0] || "").join("").toUpperCase() || "?";
const sav = (c, cls = "") => (c && c.ph ? `<span class="sav${cls}"><img src="/api/social?op=foto&u=${encodeURIComponent(c.u)}&v=${c.ph}" alt="" loading="lazy"></span>` : `<span class="sav${cls}">${esc(inis(c && c.n))}</span>`);
function followBtn(c) {
  const s = stU(c.u), dis = SOC.busy.has(c.u) ? " disabled" : "";
  if (s.fg) return `<button class="fbtn on" data-act="sunf" data-u="${esc(c.u)}" data-n="${esc(c.n)}"${dis}>Siguiendo</button>`;
  if (s.ro) return `<button class="fbtn on" data-act="scancel" data-u="${esc(c.u)}"${dis}>Solicitado</button>`;
  return `<button class="fbtn" data-act="sfollow" data-u="${esc(c.u)}"${dis}>${s.fr ? "Seguir también" : "Seguir"}</button>`;
}
const urow = (c, right) => `<div class="urow"><a class="uin" href="#u/${esc(c.u)}">${sav(c)}<span class="nm">${esc(c.n)}${c.c ? `<small>${esc(c.c)}</small>` : ""}</span></a><span class="uact">${right}</span></div>`;
function ago(t) {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return "ahora";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  if (s < 7 * 86400) return `hace ${Math.floor(s / 86400)} d`;
  return fcorta(iso(new Date(t)));
}
const invLink = () => (SOC.d && SOC.d.me.inv ? `${location.origin}/#seguir/${SOC.d.me.inv}` : "");
const invText = () => `¡Seguime en Mi Plan de Estudios para ver cómo voy preparando mis materias! ${invLink()}`;

// Acciones sobre otra persona (seguir, aceptar, etc.).
async function sAct(op, u, msg) {
  if (SOC.busy.has(u)) return;
  SOC.busy.add(u); render(true); if (SOC.pn) drawNtf();
  try {
    await sapi("POST", { op, u });
    await socLoad();
    if (view === "usuario" && SOC.vu === u) await loadProf(u, true);
    if (msg) toast(msg);
  } catch (e) { if (e.auth) { syncErr(e); return; } toast(e.message); }
  finally { SOC.busy.delete(u); render(true); if (SOC.pn) drawNtf(); }
}
function askSoc(title, text, btn, act, u) {
  openSheet(`<h3>${esc(title)}</h3><p class="lead">${text}</p><div class="sbtn"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="${act}" data-u="${esc(u)}">${esc(btn)}</button></div>`);
}

/* campanita */
function drawBell() {
  const b = $("#bdg");
  if (!b) return;
  const n = SOC.d ? SOC.d.nt.filter((x) => x.t > SOC.d.seen).length : 0;
  b.hidden = !n; b.textContent = n > 9 ? "9+" : n;
  $("#bell").setAttribute("aria-label", n ? `Notificaciones: ${n} nueva${n > 1 ? "s" : ""}` : "Notificaciones");
}
function nrow(x) {
  const c = x.who || { u: x.u, n: "Usuario" }, s = stU(c.u);
  let txt = "", act = "";
  if (x.k === "sol") {
    if (s.ri) { txt = "quiere seguirte."; act = `<button class="fbtn" data-act="sacc" data-u="${esc(c.u)}"${SOC.busy.has(c.u) ? " disabled" : ""}>Confirmar</button><button class="fbtn on" data-act="srej" data-u="${esc(c.u)}">Eliminar</button>`; }
    else if (s.fr) { txt = "empezó a seguirte."; act = followBtn(c); }
    else txt = "te mandó una solicitud para seguirte.";
  } else if (x.k === "inv") { txt = "empezó a seguirte con tu invitación."; act = followBtn(c); }
  else if (x.k === "ok") txt = "aceptó tu solicitud. Ya podés ver sus planificaciones públicas.";
  else if (x.k === "gi") {
    const pend = SOC.d && (SOC.d.gi || []).some((g) => g.id === x.g);
    txt = `te invitó al grupo de estudio <a href="#g/${esc(x.g)}"><b>${esc(x.gn || "")}</b></a>.`;
    if (pend) act = `<button class="fbtn" data-act="gacc" data-g="${esc(x.g)}"${SOC.busy.has(x.g) ? " disabled" : ""}>Unirme</button><button class="fbtn on" data-act="grej" data-g="${esc(x.g)}">Rechazar</button>`;
  } else if (x.k === "gj") txt = `se unió a tu grupo <a href="#g/${esc(x.g)}"><b>${esc(x.gn || "")}</b></a>.`;
  return `<div class="nrow${x.t > SOC.seen0 ? " new" : ""}"><a href="#u/${esc(c.u)}">${sav(c)}</a><span class="ntx"><a href="#u/${esc(c.u)}"><b>${esc(c.n)}</b></a> ${txt} <small>${ago(x.t)}</small></span>${act ? `<span class="nact">${act}</span>` : ""}</div>`;
}
function drawNtf() {
  const el = $("#ntf"), L = SOC.d ? SOC.d.nt : [];
  const nri = SOC.d ? SOC.d.ri.length : 0;
  el.innerHTML = `<div class="ntfh"><b>Notificaciones</b>${nri ? `<a href="#solicitudes" class="lnk2">Solicitudes (${nri})</a>` : `<a href="#companeros" class="lnk2">Compañeros</a>`}</div>
  ${!SOC.d ? `<p class="ntf0">Cargando…</p>` : L.length ? `<div class="ntfl">${L.map(nrow).join("")}</div>` : `<p class="ntf0">${I("bell", 30, 1.6)}<b>No tenés notificaciones</b>Acá te avisamos cuando alguien quiera seguirte, empiece a seguirte o acepte tu solicitud.</p>`}`;
}
async function openNtf() {
  SOC.pn = true; SOC.seen0 = SOC.d ? SOC.d.seen : Date.now();
  drawNtf(); $("#ntf").classList.add("open"); $("#bell").classList.add("on");
  if (!SOC.d) await socLoad();
  else socLoad();
  if (SOC.d && SOC.d.nt.some((x) => x.t > SOC.d.seen)) {
    try { const r = await sapi("POST", { op: "leidas" }); if (SOC.d) SOC.d.seen = r.seen; drawBell(); } catch { /* queda sin leer */ }
  }
}
function closeNtf() { if (!SOC.pn) return; SOC.pn = false; $("#ntf").classList.remove("open"); $("#bell").classList.remove("on"); }

/* pantalla Compañeros */
function socSearch(q) {
  SOC.q = q;
  clearTimeout(SOC.qt);
  const s = q.trim();
  if (s.length < 2) { SOC.res = null; render(true); return; }
  SOC.res = SOC.res || "busy";
  const id = ++SOC.qid;
  SOC.qt = setTimeout(async () => {
    try { const r = await sapi("GET", { op: "buscar", q: s }); if (id === SOC.qid) { SOC.res = r.l; render(true); } }
    catch (e) { if (id === SOC.qid) { SOC.res = []; toast(e.message); render(true); } }
  }, 280);
}
function vCompaneros() {
  const d = SOC.d;
  if (!d) { socLoad(); return `<h1 class="ttl">Compañeros</h1><div class="loading sm">Cargando…</div>`; }
  const P = projs(), npub = P.filter((p) => p.pub).length;
  const res = SOC.q.trim().length >= 2 ? (SOC.res === "busy" || SOC.res == null ? `<p class="hint">Buscando…</p>` : SOC.res.length ? SOC.res.map((c) => urow(c, followBtn(c))).join("") : `<p class="hint">No encontramos a nadie con ese nombre.</p>`) : "";
  const search = `<section class="card ssrch"><div class="sq">${I("search", 18, 2)}<input class="inp" id="sq" type="search" placeholder="Buscar compañeros por nombre" value="${esc(SOC.q)}" autocomplete="off" enterkeyhint="search"></div>${res ? `<div class="ulist">${res}</div>` : ""}</section>`;
  const invite = `<section class="card sinv"><div class="sinvh">${I("users", 26, 1.8)}<span><b>Invitá a tus compañeros</b><small>Mandales tu link. Cuando lo abran, te siguen y pueden ver tus planificaciones públicas.</small></span></div>
  <div class="sinvb"><a class="btn sm wa" href="https://wa.me/?text=${encodeURIComponent(invText())}" target="_blank" rel="noopener">${I("wa", 16, 2)} Invitar por WhatsApp</a><button class="btn sm ghost" data-act="sinvcopy">${I("link", 16, 2)} Copiar link</button>${navigator.share ? `<button class="btn sm ghost" data-act="sinvshare">${I("share", 16, 2)} Otras apps</button>` : ""}</div></section>`;
  const me = d.me;
  const meCard = `<section class="card sme"><a class="uin" href="#u/${esc(me.u)}">${sav(me, " lg")}<span class="nm">${esc(me.n || nombre())}<small>Ver mi perfil como lo ven los demás</small></span></a>
  <div class="scnt"><button data-act="stab" data-t="fr"><b>${d.fr.length}</b><small>Seguidores</small></button><button data-act="stab" data-t="fg"><b>${d.fg.length}</b><small>Seguidos</small></button><a href="#u/${esc(me.u)}"><b>${npub}</b><small>Públicas</small></a></div></section>`;
  const mine = `<div class="sec"><h2>Tus planificaciones</h2><small class="mute">${npub} de ${P.length} públicas</small></div><section class="card set spub">
  ${P.length ? P.map((p) => { const [t1, t2] = whoTxt(p, d.fr.length); return `<div class="spr${p.pub ? "" : " priv"}"><button class="ln" data-act="spub" data-p="${p.id}" role="switch" aria-checked="${!!p.pub}"><span class="spn">${pbadge(p, " sm")}<span class="spt">${esc(p.n)}<small>${esc(t1)}${t2 ? ` · ${esc(t2)}` : ""}</small></span></span><i class="sw${p.pub ? " on" : ""}"></i></button>${p.pub ? `<button class="swho" data-act="swho" data-p="${p.id}">${I("users", 15, 2)}<span>Quién la ve</span>${I("chev", 14, 2)}</button>` : ""}</div>`; }).join("")
    : `<p class="hint">Todavía no tenés planificaciones. Creá una en <a href="#agenda">Próximos</a> y elegí acá si la querés mostrar.</p>`}
  <p class="hint">Tus seguidores ven las públicas completas: calendario, temario, tareas hechas y notas. Las privadas no las ve nadie más.</p></section>`;
  const tabs = [["fg", "Seguidos", d.fg.length], ["fr", "Seguidores", d.fr.length]];
  const T = SOC.tab === "fr" ? "fr" : "fg";
  const L = T === "fg" ? d.fg.map((c) => urow(c, followBtn(c)))
      : d.fr.map((c) => urow(c, `${stU(c.u).fg ? "" : followBtn(c)}<button class="fbtn on" data-act="srmask" data-u="${esc(c.u)}" data-n="${esc(c.n)}">Eliminar</button>`));
  const empty = T === "fg" ? "Todavía no seguís a nadie. Buscá a tus compañeros por nombre o pediles su link." : "Todavía no te sigue nadie. Mandales tu link de invitación.";
  const nri = d.ri.length, nro = (d.ros || []).length;
  const solic = `<a class="card ssol${nri ? " hot" : ""}" href="#solicitudes">${I("user", 22, 1.9)}<span class="nm">Solicitudes de seguimiento<small>${nri ? `${nri} persona${nri > 1 ? "s quieren" : " quiere"} seguirte` : "No tenés solicitudes pendientes"}${nro ? ` · ${nro} enviada${nro > 1 ? "s" : ""}` : ""}</small></span>${nri ? `<b class="ssn">${nri}</b>` : ""}${I("chev", 18, 2)}</a>`;
  const lists = `<div class="ctabs stabs" style="grid-template-columns:repeat(${tabs.length},minmax(0,1fr))" role="tablist">${tabs.map(([k, l, n]) => `<a href="#companeros" data-act="stab" data-t="${k}" role="tab" class="${T === k ? "on" : ""}"><b>${l}</b><small>${n}</small></a>`).join("")}</div>
  <section class="card ulist">${L.length ? L.join("") : `<p class="hint">${empty}</p>`}</section>`;
  return `<h1 class="ttl">Compañeros</h1><div class="cgrid"><div>${solic}${search}${groupsCard()}${lists}</div><div>${meCard}${invite}${mine}</div></div>`;
}

// Todas las solicitudes: las que te mandaron (para aceptar o eliminar) y las que mandaste vos.
function vSolicitudes() {
  const d = SOC.d, back = `<a class="sback" href="#companeros">${I("left", 18, 2)} Compañeros</a>`;
  if (!d) { socLoad(); return `${back}<div class="loading sm">Cargando…</div>`; }
  const ros = d.ros || [];
  return `${back}<h1 class="ttl">Solicitudes</h1>
  <div class="sec"><h2>Recibidas</h2><small class="mute">${d.ri.length}</small></div>
  <section class="card ulist">${d.ri.length ? d.ri.map((c) => urow(c, `<button class="fbtn" data-act="sacc" data-u="${esc(c.u)}"${SOC.busy.has(c.u) ? " disabled" : ""}>Confirmar</button><button class="fbtn on" data-act="srej" data-u="${esc(c.u)}">Eliminar</button>`)).join("")
    : `<p class="hint">No tenés solicitudes pendientes. Cuando alguien te busque y te pida seguirte, va a aparecer acá y en la campanita.</p>`}</section>
  ${(d.gi || []).length ? `<div class="sec"><h2>Invitaciones a grupos</h2><small class="mute">${d.gi.length}</small></div><section class="card ulist">${d.gi.map(ginvRow).join("")}</section>` : ""}
  <div class="sec"><h2>Enviadas</h2><small class="mute">${ros.length}</small></div>
  <section class="card ulist">${ros.length ? ros.map((c) => urow(c, followBtn(c))).join("") : `<p class="hint">No tenés solicitudes esperando respuesta.</p>`}</section>
  <p class="hint">Las personas que te siguen con tu link de invitación no necesitan solicitud: quedan aceptadas directo.</p>`;
}

/* perfil de otra persona y sus planificaciones públicas */
async function loadProf(u, quiet) {
  if (SOC.pl.has(u)) return;
  SOC.pl.add(u);
  try { SOC.prof[u] = await sapi("GET", { op: "perfil", u }); }
  catch (e) { if (e.auth) { SOC.pl.delete(u); syncErr(e); return; } if (!SOC.prof[u]) SOC.prof[u] = { err: e.message }; }
  SOC.pl.delete(u);
  if (!quiet && view === "usuario" && SOC.vu === u) render(true);
}
const friendDoc = (pr) => ({ items: {}, perfil: {}, ev: {}, pp: pr.pp || {}, pd: pr.pd || {} });
function withDoc(doc, fn) { const s = DOC; DOC = doc; try { return fn(); } finally { DOC = s; } }
function vUsuario() {
  const u = SOC.vu, pr = SOC.prof[u];
  const back = `<a class="sback" href="#companeros">${I("left", 18, 2)} Compañeros</a>`;
  if (!u) return back;
  if (!pr) return `${back}<div class="loading sm">Cargando perfil…</div>`;
  if (pr.err) return `${back}<section class="card slock">${I("warn", 28, 1.8)}<b>No se pudo abrir el perfil</b><small>${esc(pr.err)}</small></section>`;
  const fdoc = friendDoc(pr), first = esc(pr.n.split(" ")[0]);
  if (SOC.vp && pr.can) {
    const p = withDoc(fdoc, () => projOf(SOC.vp));
    if (p) {
      RO = { u, doc: fdoc, vp: p.id };
      return `<a class="sback" href="#u/${esc(u)}">${I("left", 18, 2)} ${pr.self ? "Mi perfil" : esc(pr.n)}</a>${withDoc(fdoc, () => roProj(p, pr))}`;
    }
  }
  const s = pr.st;
  const head = `<section class="card uprof">${sav(pr, " big")}<div class="upi"><h2>${esc(pr.n)}</h2>${pr.c ? `<small>${esc(pr.c)}</small>` : ""}
    <div class="ucnt"><span><b>${pr.npub}</b> ${pr.npub === 1 ? "planificación" : "planificaciones"}</span><span><b>${pr.nfr}</b> ${pr.nfr === 1 ? "seguidor" : "seguidores"}</span><span><b>${pr.nfg}</b> ${pr.nfg === 1 ? "seguido" : "seguidos"}</span></div>
    ${pr.self ? `<p class="hint">Así ven tu perfil los demás.</p>` : `<div class="ubtn">${followBtn(pr)}${s.fr ? `<span class="tsig">Te sigue</span>` : ""}</div>`}</div></section>`;
  let body;
  if (!pr.can) {
    body = `<section class="card slock">${I("lock", 30, 1.8)}<b>Esta cuenta es privada</b><small>${stU(u).ro ? `Ya le mandaste la solicitud a ${first}. Cuando la acepte, vas a ver sus planificaciones públicas.` : `Seguí a ${first} para ver sus planificaciones públicas.`}</small></section>`;
  } else {
    RO = { u, doc: fdoc };
    const P = withDoc(fdoc, () => projs());
    body = `<div class="sec"><h2>Planificaciones públicas</h2></div>${P.length ? `<div class="pcards ro">${withDoc(fdoc, () => P.map(projCard).join(""))}</div>`
      : `<section class="card slock">${I("cal", 28, 1.8)}<small>${pr.self ? `No tenés planificaciones públicas. Elegí cuáles mostrar en <a href="#companeros">Compañeros</a>.` : `${first} todavía no tiene planificaciones públicas.`}</small></section>`}`;
  }
  return back + head + body;
}
// Planificación ajena: lo mismo que ve el dueño, sin poder cambiar nada.
function roProj(p, who) {
  const s = pStats(p), ex = s.ex, d = ex ? dias(ex.e.f) : null, h = hoyS(), lv = s.lv;
  const tday = s.days.find((x) => x.e.f === h);
  const cd = !ex ? `<div class="bigcd none"><b>?</b><span>Sin fecha de examen</span></div>`
    : d < 0 ? `<div class="bigcd"><b>${I("check", 40, 2)}</b><span>El ${esc(kl(p))} fue el ${esc(fdate(ex.e.f))}</span></div>`
      : `<div class="bigcd${d <= 3 ? " hot" : ""}"><b>${d}</b><span>${d === 0 ? `¡Hoy es el ${esc(kl(p))}!` : `día${d === 1 ? "" : "s"} para el ${esc(kl(p))}`}</span><small>${esc(flarga(ex.e.f))}</small></div>`;
  const tiles = ["es", "pr", "tp", "re", "ev", "de"].map((k) => `<div class="ptile" style="--c:${DT[k].c}"><b>${s.rem[k] || 0}</b><span>${DT[k].n}</span><small>${s.tot[k] ? `de ${s.tot[k]} en total` : "sin pintar"}</small></div>`).join("");
  const hero = `<section class="card phero" style="--pc:${pcol(p)}"><div class="phtop">${pbadge(p, " lg")}<div class="pht"><h2>${esc(p.n)}</h2><small>${esc(who.n)} · ${esc(p.k)}${tday ? ` · Hoy le toca: <b style="color:${DT[tday.e.k].c}">${DT[tday.e.k].n.toLowerCase()}</b>` : ""}</small></div>${who.self ? "" : `<button class="btn sm ghost rocp" data-act="rocopy" data-p="${p.id}">${I("copy", 16, 2)} Copiar</button>`}</div>
  <div class="phgrid">${cd}<div class="phr">
    <div class="plv"><span class="lvb"><small>Nivel</small><b>${lv.l}</b></span><span class="lvt"><b>${esc(lv.n)}</b>${bar(lv.p)}<small>${lv.xp} XP</small></span></div>
    <div class="pprog"><div class="pph"><span>Preparación</span><b>${Math.round(s.prep * 100)}%</b></div>${bar(s.prep)}<small>${s.tm.length ? `${s.sb} de ${s.tm.length * 4} etapas del temario` : "Sin temario cargado"}</small></div>
    <div class="pprog"><div class="pph"><span>Tareas hechas</span><b>${s.td}/${s.tt}</b></div>${bar(s.tt ? s.td / s.tt : 0)}</div></div></div>
  <div class="ptl">Días que le quedan${ex && d >= 0 ? " hasta el " + esc(kl(p)) : ""}</div><div class="ptiles">${tiles}</div></section>`;
  return `<div class="ro">${hero}<div class="plg"><div class="a-cal">${calCard(p)}</div><div class="a-cards">${temario(p)}</div><div class="a-next">${roMonth(p)}</div></div></div>`;
}
const roTasks = (x) => {
  const ts = x.e.ts || [];
  return (ts.length ? `<ul class="rotk">${ts.map((t) => `<li class="${t.ok ? "ok" : ""}"><span class="bx">${t.ok ? CK : ""}</span>${esc(t.x)}</li>`).join("")}</ul>` : `<p class="hint">${x.e.k === "de" ? "Día de descanso." : x.e.k === "ex" ? "Día del examen." : "Sin tareas cargadas."}</p>`)
    + (x.e.nt ? `<p class="ront">${I("plan", 14, 2)} ${esc(x.e.nt)}</p>` : "");
};
// Día por día del mes que se está viendo, con tareas y notas.
function roMonth(p) {
  const L = pdAll().filter((x) => x.e.f.startsWith(PL.m) && (x.e.p === p.id || (!x.e.p && x.e.k === "de"))).sort((a, b) => a.e.f.localeCompare(b.e.f));
  const [y, m] = PL.m.split("-").map(Number);
  return `<div class="sec"><h2>Día por día · ${MES[m - 1]} ${y}</h2></div><section class="card rodays">${L.length ? L.map((x) => `<div class="rod${x.e.f === hoyS() ? " hoy" : ""}"><div class="rodh"><b>${esc(flarga(x.e.f))}</b>${dpill(x.e.k)}</div>${roTasks(x)}</div>`).join("") : `<p class="hint">No hay días planificados en este mes.</p>`}</section>`;
}
function roDay(f) {
  const L = withDoc(RO.doc, () => pdAll().filter((x) => x.e.f === f && (!RO.vp || x.e.p === RO.vp || (!x.e.p && x.e.k === "de"))));
  openSheet(`<h3>${esc(flarga(f))}</h3><div class="code">${esc(rel(f))}</div>${L.length ? L.map((x) => `<div class="rod"><div class="rodh">${dpill(x.e.k)}</div>${roTasks(x)}</div>`).join("") : `<p class="hint">Este día no tiene nada planificado.</p>`}
  <div class="sbtn"><button class="btn" data-act="close">Cerrar</button></div>`);
}
// Clicks dentro de una planificación ajena: solo se puede mirar.
function roAct(a, b) {
  if (a === "pmon") {
    const d = +b.dataset.d;
    if (!d) PL.m = hoyS().slice(0, 7);
    else { const [y, m] = PL.m.split("-").map(Number); PL.m = iso(new Date(y, m - 1 + d, 1)).slice(0, 7); }
    render(true);
  } else if (a === "pday") roDay(b.dataset.day);
  else if (a === "psel") location.hash = `${RO.base || "#u/" + RO.u}/${b.dataset.p}`;
  else if (a === "rocopy") openCopy(b.dataset.p);
}

/* ---------- copiar la planificación de otra persona ---------- */
let CP = null; // { doc, pid, n, first, last, nd, mode, f }
const addF = (f, n) => { const d = parseD(f); return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };
function openCopy(pid) {
  const doc = RO && RO.doc, p = doc && doc.pp && doc.pp[pid];
  if (!p) return;
  const L = Object.values(doc.pd || {}).filter((e) => e && !e.del && e.p === pid && e.f).map((e) => e.f).sort();
  CP = { doc, pid, n: p.n, first: L[0] || "", last: L[L.length - 1] || "", nd: L.length, mode: "same", f: hoyS() };
  drawCopy();
}
const cpDelta = () => (CP.mode === "shift" && CP.first && /^\d{4}-\d{2}-\d{2}$/.test(CP.f) ? Math.round((parseD(CP.f) - parseD(CP.first)) / 864e5) : 0);
const cpRange = () => { const d = cpDelta(); return `Va a quedar del <b>${esc(fdate(addF(CP.first, d)))}</b> al <b>${esc(fdate(addF(CP.last, d)))}</b>.`; };
function drawCopy() {
  const c = CP;
  openSheet(`<h3>Copiar ${esc(c.n)}</h3><p class="lead">Se agrega a tus planificaciones una copia exacta: el mismo temario, los mismos días pintados, tareas y notas. Las tareas y etapas arrancan sin tachar, así marcás tu propio avance. No le avisamos a nadie.</p>
  ${c.nd ? `<span class="lbl">Fechas</span><div class="cpm">
    <button class="cpo${c.mode === "same" ? " on" : ""}" data-act="cpmode" data-m="same">${I("cal", 20, 2)}<span><b>Mismas fechas</b><small>Del ${esc(fdate(c.first))} al ${esc(fdate(c.last))}</small></span></button>
    <button class="cpo${c.mode === "shift" ? " on" : ""}" data-act="cpmode" data-m="shift">${I("arr", 20, 2)}<span><b>Empezar otro día</b><small>Corre todo el calendario</small></span></button></div>
    ${c.mode === "shift" ? `<label class="lbl" for="cpf">¿Qué día arrancás?</label><input class="inp" id="cpf" type="date" value="${esc(c.f)}"><p class="hint" id="cph">${cpRange()}</p>` : ""}`
    : `<p class="hint">Esta planificación todavía no tiene días pintados: se copia el temario.</p>`}
  <div class="sbtn"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="cpgo">${I("copy", 18, 2)} Copiar</button></div>`);
}
function doCopy() {
  const c = CP;
  if (!c) return;
  const inp = $("#cpf");
  if (inp) c.f = inp.value;
  const delta = cpDelta(), src = c.doc.pp[c.pid], id = "p" + tid();
  const used = new Set(projs().map((p) => p.col || 0)), sc = src.col || 0;
  const it = allItems().find((i) => (src.c && i.c === src.c) || nmOf(i).toLowerCase() === String(src.n).toLowerCase());
  const e = { n: src.n, ab: src.ab, col: used.has(sc) ? ([...PCOL.keys()].find((i) => !used.has(i)) ?? sc) : sc, k: src.k, cr: Date.now() };
  if (it) e.c = it.c;
  if (src.tm) e.tm = src.tm.map((t) => ({ i: t.i, x: t.x, b: 0 }));
  const list = [["pp", id, e]];
  for (const d of Object.values(c.doc.pd || {})) {
    if (!d || d.del || d.p !== c.pid || !d.f) continue;
    const f = delta ? addF(d.f, delta) : d.f, n = { p: id, f, k: d.k };
    if (d.nt) n.nt = d.nt;
    if (d.ts) n.ts = d.ts.map((t) => { const o = { i: t.i, x: t.x, ok: false }; if (t.a) o.a = true; if (t.tp) { o.tp = t.tp; o.st = t.st || 0; } return o; });
    list.push(["pd", dayId(id, f), n]);
  }
  closeSheet();
  PL.p = id; PL.tab = "plan"; savePL();
  if (location.hash !== "#agenda") location.hash = "#agenda";
  SHOWN = null;
  setColl(list, `Copiaste ${src.n} a tus planificaciones`, false);
  window.scrollTo(0, 0);
}

/* ---------- grupos de estudio ---------- */
const nrm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const matKey = (m) => m.c || nrm(m.n);
const matOk = (p, m) => (m.c && p.c === m.c) || nrm(p.n) === nrm(m.n);
const mutuals = () => { const d = SOC.d; if (!d) return []; const f = new Set(d.fr.map((x) => x.u)); return d.fg.filter((x) => f.has(x.u)); };
const first1 = (n) => esc(String(n || "").split(" ")[0]);
async function loadGroup(id, quiet) {
  const k = "g:" + id;
  if (!id || SOC.pl.has(k)) return;
  SOC.pl.add(k);
  try { SOC.gp[id] = await sapi("GET", { op: "grupo", g: id }); }
  catch (e) { if (e.auth) { SOC.pl.delete(k); syncErr(e); return; } SOC.gp[id] = { err: e.message }; }
  SOC.pl.delete(k);
  if (!quiet && view === "grupo" && SOC.vg === id && !$("#ov").classList.contains("open")) render(true);
}
const gMatsTxt = (g) => g.mats.map((m) => m.n).join(" · ");
function groupsCard() {
  const d = SOC.d, gr = d.gr || [], gi = d.gi || [];
  const row = (g) => `<a class="grow" href="#g/${g.id}"><span class="gav">${g.mem.slice(0, 3).map((c) => sav(c)).join("")}</span><span class="nm">${esc(g.n)}<small>${esc(gMatsTxt(g))} · ${g.nmem} miembro${g.nmem > 1 ? "s" : ""}</small></span>${I("chev", 18, 2)}</a>`;
  return `<div class="sec"><h2>Grupos de estudio</h2><button data-act="gnew">+ Crear grupo</button></div>
  ${gi.length ? `<section class="card ulist ginv">${gi.map(ginvRow).join("")}</section>` : ""}
  <section class="card glist">${gr.length ? gr.map(row).join("") : `<div class="g0">${I("users", 28, 1.7)}<p>Armá un grupo con compañeros que se siguen mutuamente. Van a ver el avance de cada uno en las materias del grupo: qué temas estudió, practicó o repasó, qué TPs y tareas ya hizo.</p><button class="btn sm" data-act="gnew">Crear un grupo</button></div>`}</section>`;
}
const ginvRow = (g) => `<div class="urow"><a class="uin" href="#g/${g.id}"><span class="sav gi">${I("users", 18, 2)}</span><span class="nm">${esc(g.n)}<small>Te invitaron · ${esc(gMatsTxt(g))}</small></span></a><span class="uact"><button class="fbtn" data-act="gacc" data-g="${g.id}"${SOC.busy.has(g.id) ? " disabled" : ""}>Unirme</button><button class="fbtn on" data-act="grej" data-g="${g.id}">Rechazar</button></span></div>`;

// Crear o editar un grupo.
let GE = null; // { id, n, mats, inv: Set, isNew, rest }
function openGE(id) {
  const g = id && SOC.gp[id];
  GE = g && !g.err ? { id, n: g.n, mats: g.mats.slice(), inv: new Set(), isNew: false } : { id: "", n: "", mats: [], inv: new Set(), isNew: true };
  drawGE(true);
}
function readGE() { const el = $("#gen"); if (el && GE) GE.n = el.value; }
function drawGE(first) {
  const st = sh.scrollTop;
  if (!first) readGE();
  const sel = new Set(GE.mats.map(matKey)), seen = new Set(), mine = [], rest = [];
  for (const p of projs()) { const m = { c: p.c || "", n: p.n }, k = matKey(m); if (!seen.has(k)) { seen.add(k); mine.push(m); } }
  for (const i of allItems()) { const m = { c: i.c, n: nmOf(i) }, k = matKey(m); if (!seen.has(k)) { seen.add(k); rest.push(m); } }
  rest.sort((a, b) => a.n.localeCompare(b.n));
  GE.rest = rest;
  const full = GE.mats.length >= 6, g = GE.id ? SOC.gp[GE.id] : null;
  const mu = mutuals();
  openSheet(`<h3>${GE.isNew ? "Nuevo grupo de estudio" : "Editar grupo"}</h3>
  <label class="lbl" for="gen">Nombre del grupo</label><input class="inp" id="gen" maxlength="40" value="${esc(GE.n)}" placeholder="Ej: Física II · Mesa de julio" autocomplete="off">
  <span class="lbl">Materias del grupo <small class="src">hasta 6</small></span>
  <div class="gmats">${GE.mats.map((m, i) => `<span class="gmat">${esc(m.n)}<button data-act="gmdel" data-i="${i}" aria-label="Quitar ${esc(m.n)}">×</button></span>`).join("") || `<small class="mute">Elegí al menos una materia.</small>`}</div>
  ${full ? "" : `${mine.some((m) => !sel.has(matKey(m))) ? `<div class="kchips gpick">${mine.filter((m) => !sel.has(matKey(m))).map((m) => `<button data-act="gmadd" data-c="${esc(m.c)}" data-n="${esc(m.n)}">+ ${esc(m.n)}</button>`).join("")}</div>` : ""}
  <select class="inp" id="gesel"><option value="">${mine.length ? "Otra materia de la carrera…" : "Elegí una materia de la carrera…"}</option>${rest.map((m, i) => (sel.has(matKey(m)) ? "" : `<option value="${i}">${esc(m.n)}</option>`)).join("")}</select>`}
  <p class="hint">Cada miembro comparte con el grupo sus planificaciones de estas materias, aunque sean privadas.</p>
  ${GE.isNew ? `<span class="lbl">Invitar <small class="src">personas que se siguen mutuamente con vos</small></span>
  ${mu.length ? `<section class="set wholist">${mu.map((c) => { const on = GE.inv.has(c.u); return `<button class="ln" data-act="getog" data-u="${esc(c.u)}" role="switch" aria-checked="${on}"><span class="spn">${sav(c)}<span>${esc(c.n)}<small>${on ? "Le llega la invitación" : "Sin invitar"}</small></span></span><i class="sw${on ? " on" : ""}"></i></button>`; }).join("")}</section>`
    : `<p class="hint">Todavía no tenés seguidores mutuos (personas que seguís y que te siguen). Podés crear el grupo igual e invitar después.</p>`}`
  : g && g.mem.length > 1 ? `<span class="lbl">Miembros</span><section class="set wholist">${g.mem.filter((c) => c.u !== g.me).map((c) => `<div class="ln"><span class="spn">${sav(c)}<span>${esc(c.n)}</span></span><button class="fbtn on" data-act="gkick" data-u="${esc(c.u)}" data-n="${esc(c.n)}">Sacar</button></div>`).join("")}</section>` : ""}
  <div class="err" id="geerr"></div>
  <div class="sbtn"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="gesave">${GE.isNew ? "Crear grupo" : "Guardar"}</button></div>`);
  if (!first) sh.scrollTop = st;
}
async function saveGE() {
  readGE();
  const err = $("#geerr"), n = GE.n.trim();
  if (!n) { err.textContent = "Ponele un nombre al grupo."; return; }
  if (!GE.mats.length) { err.textContent = "Elegí al menos una materia."; return; }
  const btn = $('[data-act="gesave"]'); if (btn) btn.disabled = true;
  try {
    const mats = GE.mats.map((m) => (m.c ? { c: m.c, n: m.n } : { n: m.n }));
    if (GE.isNew) {
      const r = await sapi("POST", { op: "gcrear", n, mats, inv: [...GE.inv] });
      closeSheet(); await socLoad(); location.hash = "#g/" + r.id;
      toast(GE && GE.inv && GE.inv.size ? "Grupo creado. Les mandamos la invitación." : "Grupo creado");
    } else {
      const id = GE.id;
      await sapi("POST", { op: "geditar", g: id, n, mats });
      closeSheet(); await Promise.all([socLoad(), loadGroup(id, true)]); render(true); toast("Grupo guardado");
    }
  } catch (e) { if (e.auth) { syncErr(e); return; } if (err) err.textContent = e.message; if (btn) btn.disabled = false; }
}
// Invitar a más personas a un grupo.
let GI = null; // { id, sel: Set }
function openGI() { GI = { id: SOC.vg, sel: new Set() }; drawGI(true); }
function drawGI(first) {
  const st = sh.scrollTop, g = SOC.gp[GI.id];
  if (!g || g.err) { closeSheet(); return; }
  const inside = new Set([...g.mem.map((c) => c.u), ...g.inv.map((c) => c.u)]), mu = mutuals().filter((c) => !inside.has(c.u));
  openSheet(`<h3>Invitar a ${esc(g.n)}</h3>
  ${mu.length ? `<p class="lead">Solo podés invitar a personas que seguís y que te siguen. Les llega una notificación y entran si aceptan.</p><section class="set wholist">${mu.map((c) => { const on = GI.sel.has(c.u); return `<button class="ln" data-act="gitog" data-u="${esc(c.u)}" role="switch" aria-checked="${on}"><span class="spn">${sav(c)}<span>${esc(c.n)}<small>${on ? "Le llega la invitación" : "Sin invitar"}</small></span></span><i class="sw${on ? " on" : ""}"></i></button>`; }).join("")}</section>`
    : `<p class="lead">No hay más seguidores mutuos para invitar. Para sumar a alguien, primero tienen que seguirse los dos.</p>`}
  <div class="sbtn"><button class="btn ghost" data-act="close">Cancelar</button>${mu.length ? `<button class="btn" data-act="gisend"${GI.sel.size ? "" : " disabled"}>Invitar${GI.sel.size ? ` (${GI.sel.size})` : ""}</button>` : ""}</div>`);
  if (!first) sh.scrollTop = st;
}
async function gAct(op, g, msg, after) {
  if (SOC.busy.has(g)) return;
  SOC.busy.add(g); render(true); if (SOC.pn) drawNtf();
  try {
    const r = await sapi("POST", { op, g });
    if (after) after(r);
    await socLoad();
    if (SOC.gp[g] && !(r && r.gone)) await loadGroup(g, true);
    if (msg) toast(msg);
  } catch (e) { if (e.auth) { syncErr(e); return; } toast(e.message); }
  finally { SOC.busy.delete(g); render(true); if (SOC.pn) drawNtf(); }
}
// La planificación de cada miembro para una materia: la del próximo examen (o la más nueva).
function memPlan(m, mat) {
  const doc = friendDoc(m), h = hoyS();
  return withDoc(doc, () => {
    const L = projs().filter((p) => matOk(p, mat)).map((p) => ({ p, ex: examOf(p.id) }));
    L.sort((a, b) => { const ua = a.ex && a.ex.e.f >= h, ub = b.ex && b.ex.e.f >= h; return ua !== ub ? (ua ? -1 : 1) : ua ? a.ex.e.f.localeCompare(b.ex.e.f) : (b.p.cr || b.p.t) - (a.p.cr || a.p.t); });
    const p = L.length ? L[0].p : null;
    if (!p) return { m, doc, p: null };
    const s = pStats(p);
    let tpT = 0, tpD = 0;
    for (const x of s.days) if (x.e.k === "tp") for (const t of x.e.ts || []) { tpT++; if (t.ok) tpD++; }
    const stg = STG.map((_, j) => (p.tm || []).filter((t) => (t.b || 0) & (1 << j)).length);
    return { m, doc, p, s, tpT, tpD, stg, n: L.length };
  });
}
function gMember(g, r) {
  const m = r.m, me = m.u === g.me;
  const nm = `<span>${esc(m.n)}${me ? ` <span class="tsig">Vos</span>` : ""}</span>`;
  if (!r.p) return `<div class="gmc"><div class="gmh">${sav(m)}<span class="nm">${nm}<small>Todavía no planificó esta materia</small></span>${me ? `<button class="lnk2" data-act="pnew">Crear</button>` : ""}</div></div>`;
  const s = r.s, ex = s.ex, d = ex ? dias(ex.e.f) : null, tm = s.tm.length;
  const sub = `${esc(r.p.k)}${ex ? ` · ${esc(fdate(ex.e.f))}${d >= 0 ? ` · ${d === 0 ? "¡hoy!" : `en ${d} día${d === 1 ? "" : "s"}`}` : ""}` : " · sin fecha de examen"}`;
  return `<div class="gmc"><div class="gmh">${sav(m)}<span class="nm">${nm}<small>${sub}</small></span><a class="lnk2" href="#g/${g.id}/${esc(m.u)}/${r.p.id}">Ver ${I("chev", 14, 2)}</a></div>
  <div class="gms"><div><span>Preparación</span><b>${Math.round(s.prep * 100)}%</b>${bar(s.prep)}</div><div><span>Tareas</span><b>${s.td}/${s.tt}</b>${bar(s.tt ? s.td / s.tt : 0)}</div>
  <div><span>TPs</span><b>${r.tpD}/${r.tpT}</b>${bar(r.tpT ? r.tpD / r.tpT : 0)}</div><div><span>Nivel ${s.lv.l}</span><b class="lvn">${esc(s.lv.n)}</b><small>${s.lv.xp} XP</small></div></div>
  ${tm ? `<div class="gstg">${STG.map((x, j) => `<span style="--c:${DT[x.k].c}"><b>${r.stg[j]}<small>/${tm}</small></b>${esc(x.n)}</span>`).join("")}</div>` : `<p class="hint">Sin temario cargado.</p>`}</div>`;
}
function gTopics(rows) {
  const R = rows.filter((r) => r.p && r.s.tm.length);
  if (!R.length) return "";
  const T = new Map();
  for (const r of R) for (const t of r.p.tm) { const k = nrm(t.x); if (!T.has(k)) T.set(k, { x: t.x, c: {} }); T.get(k).c[r.m.u] = t.b || 0; }
  const cell = (b) => `<span class="gsq">${STG.map((x, j) => `<i class="${b & (1 << j) ? "on" : ""}" style="--c:${DT[x.k].c}" title="${esc(x.n)}"></i>`).join("")}</span>`;
  return `<div class="sec"><h2>Temario</h2><small class="mute">${STG.map((x) => `<b style="color:${DT[x.k].c}">${x.l}</b> ${x.n.toLowerCase()}`).join(" · ")}</small></div>
  <section class="card gtw"><table class="gtm"><thead><tr><th>Tema</th>${R.map((r) => `<th>${sav(r.m)}<small>${first1(r.m.n)}</small></th>`).join("")}</tr></thead>
  <tbody>${[...T.values()].map((t) => `<tr><td>${esc(t.x)}</td>${R.map((r) => (t.c[r.m.u] == null ? `<td class="na">—</td>` : `<td>${cell(t.c[r.m.u])}</td>`)).join("")}</tr>`).join("")}</tbody></table></section>`;
}
function gActivity(rows) {
  const A = [];
  for (const r of rows) if (r.p) for (const x of r.s.days) for (const t of x.e.ts || []) if (t.ok && t.dn) A.push({ m: r.m, x: t.x, dn: t.dn, k: x.e.k });
  A.sort((a, b) => b.dn.localeCompare(a.dn));
  if (!A.length) return "";
  return `<div class="sec"><h2>Últimas tareas hechas</h2></div><section class="card gact">${A.slice(0, 15).map((a) => `<div class="gar">${sav(a.m)}<span><b>${first1(a.m.n)}</b> hizo “${esc(a.x)}” ${dpill(a.k)}<small>${esc(rel(a.dn))}</small></span></div>`).join("")}</section>`;
}
function vGrupo() {
  const id = SOC.vg, g = SOC.gp[id], back = `<a class="sback" href="#companeros">${I("left", 18, 2)} Compañeros</a>`;
  if (!g) { loadGroup(id); return `${back}<div class="loading sm">Cargando grupo…</div>`; }
  if (g.err) return `${back}<section class="card slock">${I("warn", 28, 1.8)}<b>No se pudo abrir el grupo</b><small>${esc(g.err)}</small></section>`;
  if (SOC.gu && SOC.gpid && !g.invited) {
    const m = g.mem.find((x) => x.u === SOC.gu);
    if (m) {
      const doc = friendDoc(m), p = withDoc(doc, () => projOf(SOC.gpid));
      if (p) { RO = { u: m.u, doc, vp: p.id, base: `#g/${id}/${m.u}` }; return `<a class="sback" href="#g/${id}">${I("left", 18, 2)} ${esc(g.n)}</a>${withDoc(doc, () => roProj(p, { ...m, self: m.u === g.me }))}`; }
    }
  }
  const own = g.own === g.me;
  const head = `<section class="card ghead"><div class="ghi"><span class="gico">${I("users", 26, 1.8)}</span><div><h1>${esc(g.n)}</h1><small>${g.mem.length} miembro${g.mem.length > 1 ? "s" : ""} · ${esc(gMatsTxt(g))}</small></div></div>
  <div class="gmem">${g.mem.map((c) => `<a href="#u/${esc(c.u)}" title="${esc(c.n)}">${sav(c)}</a>`).join("")}</div>
  ${g.invited ? `<div class="gbtns"><button class="btn sm" data-act="gacc" data-g="${id}">Unirme al grupo</button><button class="btn sm ghost" data-act="grej" data-g="${id}">Rechazar</button></div>`
    : `<div class="gbtns"><button class="btn sm" data-act="ginv">${I("users", 16, 2)} Invitar</button>${own ? `<button class="btn sm ghost" data-act="gedit">Editar</button>` : ""}<button class="btn sm ghost" data-act="gleave">Salir</button></div>`}</section>`;
  if (g.invited) return back + head + `<p class="hint">Si te unís, los miembros van a ver tus planificaciones de ${esc(gMatsTxt(g))} (aunque sean privadas) y vos vas a ver las de ellos.</p>`;
  const mi = Math.min(SOC.gm || 0, g.mats.length - 1), mat = g.mats[mi];
  const tabs = g.mats.length > 1 ? `<div class="pchips">${g.mats.map((m, i) => `<button class="pch${i === mi ? " on" : ""}" data-act="gtab" data-i="${i}">${esc(m.n)}</button>`).join("")}</div>` : "";
  const rows = g.mem.map((m) => memPlan(m, mat)).sort((a, b) => (b.p ? b.s.prep : -1) - (a.p ? a.s.prep : -1));
  const pend = g.inv.length ? `<p class="hint">Invitación pendiente: ${g.inv.map((c) => esc(c.n)).join(", ")}.</p>` : "";
  return `${back}<div class="gwrap">${head}${tabs}<div class="sec"><h2>Avance en ${esc(mat.n)}</h2></div><div class="gmcs">${rows.map((r) => gMember(g, r)).join("")}</div>
  ${gTopics(rows)}${gActivity(rows)}${pend}</div>`;
}

/* foto de perfil (cuadrada, chica, en JPEG) */
function squareJpeg(file, S) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const s = Math.min(im.naturalWidth, im.naturalHeight), c = document.createElement("canvas");
      c.width = c.height = S;
      const g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, S, S);
      g.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, S, S);
      URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.85));
    };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error("No se pudo leer esa imagen. Probá con otra.")); };
    im.src = url;
  });
}
function pickFoto() {
  const i = document.createElement("input");
  i.type = "file"; i.accept = "image/*";
  i.onchange = async () => {
    const f = i.files && i.files[0];
    if (!f) return;
    try {
      const d = await squareJpeg(f, 320);
      toast("Subiendo la foto…");
      socSet(await sapi("POST", { op: "foto", d }));
      toast("Foto de perfil actualizada");
    } catch (e) { if (e.auth) { syncErr(e); return; } toast(e.message); }
  };
  i.click();
}

/* quién ve cada planificación pública (como compartir en Drive: por defecto todos los seguidores) */
const hidOf = (p) => (p && Array.isArray(p.hid) ? p.hid : []);
let WHO = null;
function openWho(pid) { WHO = pid; drawWho(true); }
// Estado de visibilidad de una planificación, en una línea.
function whoTxt(p, nfr) {
  const nh = hidOf(p).length, n = nfr - nh;
  if (!p.pub) return ["Privada", "solo la ves vos"];
  if (!nfr) return ["Pública", "todavía no tenés seguidores"];
  if (nh) return ["Pública", n ? `la ve${n === 1 ? "" : "n"} ${n} de ${nfr}` : "no la ve ningún seguidor"];
  return ["Pública", nfr === 1 ? "la ve tu seguidor" : `la ven tus ${nfr} seguidores`];
}
function drawWho(first) {
  const p = projOf(WHO), st = sh.scrollTop;
  if (!p) { closeSheet(); return; }
  const d = SOC.d, fr = d ? d.fr : [], hid = new Set(hidOf(p)), n = fr.filter((c) => !hid.has(c.u)).length;
  const fgOnly = d ? d.fg.filter((c) => !fr.some((x) => x.u === c.u)) : [];
  const status = !p.pub ? ["lock", "Privada", "Solo la ves vos. Activala para que la vean tus seguidores."]
    : !fr.length ? ["eye", "Pública", "Cuando alguien te siga, la va a ver."]
    : hid.size ? ["eye", n ? `La ve${n === 1 ? "" : "n"} ${n} de ${fr.length} seguidores` : "No la ve ningún seguidor", n ? `Oculta para ${hid.size}.` : "Sigue pública: la verán quienes te sigan de ahora en más."]
    : ["eye", `La ven tus ${fr.length === 1 ? "" : fr.length + " "}seguidor${fr.length === 1 ? "" : "es"}`, "Podés ocultársela a quien quieras."];
  const empty = `<div class="who0">${I("users", 30, 1.7)}<b>Todavía no te sigue nadie</b>
    <p>${fgOnly.length ? `Vos seguís a ${fgOnly.length === 1 ? esc(fgOnly[0].n) : fgOnly.length + " personas"}, pero eso no alcanza: para ver tus planificaciones, ${fgOnly.length === 1 ? "esa persona tiene" : "tienen"} que seguirte a vos. ` : ""}Mandá tu link: quien lo abre te sigue directo y aparece acá.</p>
    ${d && d.ri.length ? `<a class="whosol" href="#solicitudes">${I("user", 18, 2)}<span><b>${d.ri.length === 1 ? `${esc(d.ri[0].n)} quiere seguirte` : `${d.ri.length} personas quieren seguirte`}</b><small>Aceptá la solicitud para que te siga y vea tus planificaciones públicas.</small></span>${I("chev", 16, 2)}</a>` : ""}
    <div class="who0b"><a class="btn sm wa" href="https://wa.me/?text=${encodeURIComponent(invText())}" target="_blank" rel="noopener">${I("wa", 16, 2)} Invitar por WhatsApp</a><button class="btn sm ghost" data-act="sinvcopy">${I("link", 16, 2)} Copiar link</button></div></div>`;
  const list = `<div class="whoth"><b>Tus seguidores</b>${hid.size ? `<button data-act="swhoall">Mostrársela a todos</button>` : `<small>${fr.length}</small>`}</div>
    <section class="set wholist">${fr.map((c) => { const on = !hid.has(c.u); return `<button class="ln" data-act="swhot" data-u="${esc(c.u)}" role="switch" aria-checked="${on}"><span class="spn">${sav(c)}<span>${esc(c.n)}<small class="${on ? "" : "off"}">${on ? "La ve" : "Oculta para esta persona"}</small></span></span><i class="sw${on ? " on" : ""}"></i></button>`; }).join("")}</section>
    <p class="hint">Si alguien empieza a seguirte después, la va a ver (podés ocultársela acá).</p>`;
  openSheet(`<div class="whoh">${pbadge(p, " lg")}<div><small>Quién la ve</small><h3>${esc(p.n)}</h3></div></div>
  <button class="whopub${p.pub ? " on" : ""}" data-act="spub" data-p="${p.id}" role="switch" aria-checked="${!!p.pub}"><span class="whoi">${I(status[0], 20, 2)}</span><span class="spn"><b>${esc(status[1])}</b><small>${esc(status[2])}</small></span><i class="sw${p.pub ? " on" : ""}"></i></button>
  ${p.pub ? (fr.length ? list : empty) : ""}
  <div class="sbtn one"><button class="btn" data-act="close">Listo</button></div>`);
  if (!first) sh.scrollTop = st;
}
function setHid(pid, hid) {
  const p = DOC.pp[pid];
  if (!p) return;
  const e = { ...p };
  if (hid.length) e.hid = hid; else delete e.hid;
  setColl([["pp", pid, e]], "", false);
  drawWho();
}

const VIEWS = { inicio: [vInicio, "home", "Inicio"], plan: [vPlan, "plan", "Mi carrera"], agenda: [vAgenda, "cal", "Próximos"], companeros: [vCompaneros, "users", "Compañeros"], perfil: [vPerfil, "user", "Perfil"] };
const SUB = { ingles: [vIngles, "plan"], optativas: [vOpt, "plan"], estadisticas: [vStats, "inicio"], importar: [vImport, "perfil"], compartir: [vShare, "inicio"], usuario: [vUsuario, "companeros"], solicitudes: [vSolicitudes, "companeros"], grupo: [vGrupo, "companeros"] };
const WIDE = new Set(["inicio", "plan", "ingles", "optativas", "agenda", "companeros", "usuario", "grupo"]);

function render(keepFocus) {
  if (!USER || !PLAN) return;
  document.body.classList.add("authed");
  const fid = keepFocus && document.activeElement && document.activeElement.id;
  const pos = fid && document.activeElement.selectionStart;
  const fn = VIEWS[view] ? VIEWS[view][0] : SUB[view][0];
  const vw = $("#view");
  RO = null;
  // Al entrar a una pantalla: las tarjetas aparecen escalonadas y los números cuentan hasta su valor.
  // Si solo se actualizan los datos (sincronización, guardar), se redibuja sin repetir la animación.
  const anim = !keepFocus && view !== SHOWN, html = fn();
  // Si la sincronización no cambió nada, no se toca la pantalla (así no se corta ninguna animación).
  if (keepFocus && view === SHOWN && html === LASTHTML) return;
  LASTHTML = html;
  vw.classList.remove("enter");
  vw.innerHTML = html;
  if (anim) { void vw.offsetWidth; vw.classList.add("enter"); countUp(vw); }
  SHOWN = view;
  if (view === "compartir") updateShare();
  const navOn = VIEWS[view] ? view : SUB[view][1];
  vw.className = (WIDE.has(view) ? "wide " : "") + vw.className.replace(/\bwide\b/g, "").trim();
  $("#nav").innerHTML = `<a class="nbrand" href="#inicio" tabindex="-1"><img src="/icons/logo-96.png" alt="" width="34" height="34">Mi <span>Plan</span></a>` + Object.entries(VIEWS).map(([k, v]) => `<a href="#${k}" class="${k === navOn ? "on" : ""}" ${k === navOn ? 'aria-current="page"' : ""}>${I(v[1], 24, 1.7)}${v[2]}</a>`).join("");
  if (fid) { const el = document.getElementById(fid); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch { /* no aplica */ } } }
}
let SHOWN = null, LASTHTML = "";
// Animaciones: activadas salvo que el estudiante las apague en Perfil (no depende de la configuración del sistema).
const animOff = () => { try { return localStorage.getItem("miplan:anim") === "off"; } catch { return false; } };
const applyAnim = () => document.body.classList.toggle("rm", animOff());
applyAnim();
function countUp(root) {
  if (animOff()) return;
  root.querySelectorAll("[data-count]").forEach((el) => {
    const to = +el.dataset.count; if (!(to > 0)) return;
    const t0 = performance.now(), dur = 900 + Math.min(600, to * 8);
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(to * e);
      if (p < 1 && el.isConnected) requestAnimationFrame(step);
    };
    el.textContent = "0"; requestAnimationFrame(step);
  });
}
function route() {
  if (!USER || !PLAN) return;
  const h = location.hash.slice(1);
  closeNtf();
  if (h.startsWith("seguir/")) {
    const c = h.slice(7);
    history.replaceState(null, "", "#companeros");
    view = "companeros"; closeSheet(); SHOWN = null; render(); socJoin(c); return;
  }
  if (h.startsWith("g/")) {
    const [, g, u, p] = h.split("/");
    if (g !== SOC.vg) { PL.m = hoyS().slice(0, 7); SOC.gm = 0; }
    if (u && u !== SOC.gu) PL.m = hoyS().slice(0, 7);
    SOC.vg = g || ""; SOC.gu = u || ""; SOC.gpid = p || ""; view = "grupo";
    if (g) loadGroup(g);
  } else if (h.startsWith("u/")) {
    const [, u, p] = h.split("/");
    if (u !== SOC.vu) PL.m = hoyS().slice(0, 7);
    SOC.vu = u || ""; SOC.vp = p || null; view = "usuario";
    if (u) loadProf(u);
  } else view = VIEWS[h] || SUB[h] ? h : "inicio";
  if (view === "companeros" || view === "usuario" || view === "solicitudes" || view === "grupo") socLoad();
  if (view !== "importar" && IMP && IMP.st !== "busy") IMP = null;
  if (document.body.classList.contains("pdfv")) closePdf();
  closeSheet(); SHOWN = null; render(); window.scrollTo(0, 0);
}

/* ---------- acceso ---------- */
function authMsg(e) {
  const m = String((e && (e.message || e.error_description)) || e || "").toLowerCase();
  if (e && e.name === "MissingIdentityError") return "Las cuentas todavía no están activadas en el servidor (Netlify Identity).";
  if (m.includes("already") && m.includes("registered")) return "Ya existe una cuenta con ese email. Ingresá con tu contraseña.";
  if (m.includes("invalid") && (m.includes("password") || m.includes("grant") || m.includes("credentials"))) return "Email o contraseña incorrectos.";
  if (m.includes("not confirmed") || m.includes("confirm")) return "Primero confirmá tu email con el enlace que te enviamos.";
  if (m.includes("signup") && m.includes("disabled")) return "El registro de cuentas está desactivado.";
  if (m.includes("password") && (m.includes("short") || m.includes("length"))) return "La contraseña es muy corta.";
  if (m.includes("rate") || m.includes("too many")) return "Demasiados intentos. Esperá un momento y probá de nuevo.";
  if (!navigator.onLine || m.includes("fetch") || m.includes("network")) return "No hay conexión. Revisá tu internet.";
  return "No se pudo completar. " + ((e && e.message) || "");
}
function renderAuth() {
  document.body.classList.remove("authed");
  closeSheet();
  const m = AUTH.mode;
  const pw = (id, ph) => `<div class="pw"><input class="inp" id="${id}" type="password" autocomplete="${m === "login" ? "current-password" : "new-password"}" minlength="${m === "login" ? 1 : 8}" required placeholder="${ph}"><button type="button" data-act="showpw" data-for="${id}">Ver</button></div>`;
  let form;
  if (m === "forgot") {
    form = `<h2 style="margin:0 0 4px;font-size:20px">Recuperar contraseña</h2><p class="lead" style="margin:0">Te enviamos un enlace para crear una nueva.</p>
    <form id="authf"><label class="lbl" for="ae">Email</label><input class="inp" id="ae" type="email" autocomplete="email" required>
    <button class="btn full" style="margin-top:16px">Enviar enlace</button></form>
    <button class="link" data-act="amode" data-m="login">Volver a ingresar</button>`;
  } else if (m === "reset") {
    form = `<h2 style="margin:0 0 4px;font-size:20px">Nueva contraseña</h2><p class="lead" style="margin:0">Elegí una contraseña de al menos 8 caracteres.</p>
    <form id="authf"><label class="lbl" for="ap">Contraseña nueva</label>${pw("ap", "Mínimo 8 caracteres")}
    <button class="btn full" style="margin-top:16px">Guardar y entrar</button></form>`;
  } else {
    const up = m === "signup";
    form = `<div class="seg two"><button data-act="amode" data-m="login" class="${up ? "" : "on"}">Ingresar</button><button data-act="amode" data-m="signup" class="${up ? "on" : ""}">Crear cuenta</button></div>
    <form id="authf">${up ? `<label class="lbl" for="an">Nombre y apellido</label><input class="inp" id="an" autocomplete="name" required maxlength="80">` : ""}
    <label class="lbl" for="ae">Email</label><input class="inp" id="ae" type="email" autocomplete="email" required>
    <label class="lbl" for="ap">Contraseña</label>${pw("ap", up ? "Mínimo 8 caracteres" : "Tu contraseña")}
    <button class="btn full" style="margin-top:18px">${up ? "Crear cuenta" : "Ingresar"} ${I("arr", 18, 2)}</button></form>
    ${up ? "" : `<button class="link" data-act="amode" data-m="forgot">¿Olvidaste tu contraseña?</button>`}`;
  }
  $("#view").innerHTML = `<div class="auth"><div class="brand"><img src="/icons/icon-192.png" alt="Logo"><h1>Mi Plan de Estudios</h1><p>Ingeniería Industrial · UNCuyo</p></div>${scene()}
  ${pendInv() ? `<section class="card invban">${I("users", 22, 1.8)}<span><b>Te invitaron a seguir a un compañero</b>Ingresá o creá tu cuenta para aceptar la invitación.</span></section>` : ""}
  <section class="card authcard">${form}<div class="err" role="alert">${esc(AUTH.err)}</div>${AUTH.msg ? `<div class="ok">${esc(AUTH.msg)}</div>` : ""}</section>
  <p class="note">Tus notas quedan guardadas en tu cuenta y las ves en cualquier dispositivo.</p></div>`;
  $("#nav").innerHTML = "";
}
async function submitAuth() {
  const v = (id) => (document.getElementById(id) || {}).value || "";
  const email = v("ae").trim(), pass = v("ap"), full = v("an").trim(), m = AUTH.mode;
  const errEl = document.querySelector(".authcard .err"), btn = document.querySelector("#authf .btn");
  AUTH.err = ""; AUTH.msg = "";
  if ((m === "signup" || m === "reset") && pass.length < 8) { errEl.textContent = "La contraseña tiene que tener al menos 8 caracteres."; return; }
  errEl.textContent = ""; if (btn) btn.disabled = true;
  try {
    if (m === "login") { await login(email, pass); await enter(); }
    else if (m === "signup") {
      await signup(email, pass, { full_name: full });
      // Si el servidor confirma la cuenta automáticamente, entramos directo; si no, hay que confirmar el email.
      let logged = !!(await getUser());
      if (!logged) { try { await login(email, pass); logged = true; } catch { logged = false; } }
      if (logged) { await enter(full); }
      else { AUTH.mode = "login"; AUTH.msg = "¡Cuenta creada! Te enviamos un email para confirmarla. Después ingresá acá."; }
    } else if (m === "forgot") {
      await requestPasswordRecovery(email);
      AUTH.mode = "login"; AUTH.msg = "Si el email tiene una cuenta, te llegará un enlace para crear una contraseña nueva.";
    } else if (m === "reset") {
      await updateUser({ password: pass }); await enter();
    }
  } catch (e) { AUTH.err = authMsg(e); }
  if (btn) btn.disabled = false;
  if (USER) return;
  if (AUTH.msg || AUTH.mode !== m) renderAuth(); else errEl.textContent = AUTH.err;
}
async function enter(fullName) {
  USER = await getUser();
  if (!USER) throw new Error("No se pudo iniciar sesión.");
  AUTH.err = ""; AUTH.msg = ""; AUTH.mode = "login";
  PLAN = null;
  loadLocal();
  if (fullName && !(DOC.perfil && DOC.perfil.nombre)) { const e = { nombre: fullName, legajo: "", plan: DOC.perfil.plan, t: Date.now() }; DOC.perfil = e; PENDING.perfil = e; saveLocal(); }
  if (!DOC.perfil.plan) {
    // Antes de pedir el plan, revisamos si la cuenta ya tiene uno guardado en el servidor.
    showLoading("Cargando tu cuenta…");
    await pull();
    if (!USER) return;
  }
  // Cuentas creadas antes de que existiera la elección: si ya tienen notas del Plan 110, ese es su plan.
  if (!DOC.perfil.plan && Object.entries(DOC.items).some(([c, e]) => /^\d{5}$/.test(c) && !e.del)) {
    const e = { ...DOC.perfil, plan: "2004", t: Date.now() }; DOC.perfil = e; PENDING.perfil = e; saveLocal();
  }
  if (!DOC.perfil.plan) { renderPlanPick(); return; }
  try { await loadPlan(DOC.perfil.plan); }
  catch { showLoading("No se pudo cargar el plan. Revisá tu conexión y recargá."); return; }
  if (location.hash === "") history.replaceState(null, "", "#inicio");
  migratePx();
  route(); setSync(hasPending() ? "pend" : "sync"); pull(); flush(); socEnter();
}
function showLoading(msg) {
  document.body.classList.remove("authed");
  $("#nav").innerHTML = "";
  $("#view").innerHTML = `<div class="loading">${esc(msg)}</div>`;
}

/* ---------- elección del plan (una sola vez por cuenta) ---------- */
let PICK = null;
function renderPlanPick() {
  document.body.classList.remove("authed");
  closeSheet();
  const first = nombre().split(" ")[0];
  const opts = PLANES.map((p) => `<button class="card planopt${PICK === p.id ? " on" : ""}" data-act="pickplan" data-p="${p.id}" aria-pressed="${PICK === p.id}">
    <span class="pt"><b>${esc(p.nombre)}</b><span class="yr2">${esc(p.anio)}</span></span>
    <small class="po">${esc(p.ord)}</small><span class="pd">${esc(p.desc)}</span><i class="rad"></i></button>`).join("");
  const sel = PLANES.find((p) => p.id === PICK);
  $("#view").innerHTML = `<div class="auth pick"><div class="brand"><img src="/icons/icon-192.png" alt="Logo"><h1>${first ? "¡Hola, " + esc(first) + "!" : "¡Bienvenido/a!"}</h1><p>¿En qué plan de estudios estás inscripto/a?</p></div>
  <div class="plans">${opts}</div>
  <section class="card warnbox">${I("lock", 20, 2)}<span>Elegilo con cuidado: <b>después no se puede cambiar</b>. Si no sabés cuál es, fijate en SIU Guaraní o consultá en la Dirección de Alumnos.</span></section>
  <div class="err" role="alert" id="pperr"></div>
  <button class="btn full" data-act="confplan" ${sel ? "" : "disabled"}>${sel ? "Confirmar " + esc(sel.nombre) : "Elegí un plan"} ${I("arr", 18, 2)}</button>
  <button class="link" data-act="logout">Salir</button></div>`;
  $("#nav").innerHTML = "";
}
async function choosePlan(id) {
  const btn = document.querySelector('[data-act="confplan"]');
  if (btn) btn.disabled = true;
  try { await loadPlan(id); }
  catch { $("#pperr").textContent = "No se pudo cargar el plan. Revisá tu conexión."; if (btn) btn.disabled = false; return; }
  const e = { ...DOC.perfil, plan: id, t: Date.now() };
  DOC.perfil = e; PENDING.perfil = e; saveLocal(); PICK = null;
  history.replaceState(null, "", "#inicio");
  route(); toast(`Listo: ${PLAN.plan} cargado. Ya podés registrar tus notas.`); flush(); socEnter();
}

/* ---------- hojas (edición, selector, perfil) ---------- */
const ov = $("#ov"), sh = $("#sheet");
function openSheet(html) { $("#toast").classList.remove("show"); sh.innerHTML = '<div class="grab"></div>' + html; ov.classList.add("open"); sh.scrollTop = 0; }
function closeSheet() { ov.classList.remove("open"); E = null; EV = null; DY = null; PE = null; AU = null; RG = null; WHO = null; CP = null; GE = null; GI = null; }
function openEdit(c) {
  const t = stOf(c);
  E = { c, s: t.s, nota: t.nota ?? "", o: t.o || "", f: t.f || "", on: t.on || "" };
  drawEdit();
}
function drawEdit() {
  const i = BY[E.c];
  const where = i.extra ? "Optativa / electiva extra · " + i.h + " hs · " + i.cr + " créditos" : i.kind === "op" ? "Optativa · " + esc(i.t) + " · " + fmt(i.pts) + " pts" : i.kind === "in" ? "Inglés · " + i.h + " hs" : esc(PLAN.mods[i.mod].name) + (i.h ? " · " + i.h + " hs" : "") + (i.cr ? " · " + i.cr + " créditos" : "");
  const rq = reqsOf(i), rd = rendirOf(i), un = hasCor() && i.kind !== "op" ? unlocks(i.c) : [];
  const corHtml = i.kind === "op" && !optCor(i) ? `<span class="lbl">Correlativas para cursar</span><p class="hint">No tiene correlativas cargadas en SIU Guaraní.</p>` : !hasReqs(i) ? "" : `<span class="lbl">Correlativas para cursar${hasCor() && PLAN.corFuente ? ` <small class="src">${esc(PLAN.corFuente)}</small>` : ""}</span>${rq.length ? `<ul class="reqs">${rq.map((r) => `<li class="${r.ok ? "ok" : "no"}">${I(r.ok ? "check" : "lock", 16, 2)}<span>${esc(r.n)} <small>${r.blk ? "aprobado · " + esc(r.blk) : r.need === "A" ? "aprobada" : "regular"}${r.ord ? " · Ord. 110/04" : ""}</small></span></li>`).join("")}</ul>` : ""}
    ${!hasCor() && inSem(i) ? `<p class="hint">${PLAN.id === "2004" && /introducci/i.test(i.n) ? "No tiene correlativas (Ord. 110/04)." : "El régimen de correlativas de la Facultad todavía no está cargado en la app."}</p>` : !rq.length ? `<p class="hint">No tiene correlativas.</p>` : ""}
    ${rd.length ? `<span class="lbl">Para aprobarla también necesitás</span><ul class="reqs">${rd.map((r) => `<li class="${r.ok ? "ok" : "no"}">${I(r.ok ? "check" : "lock", 16, 2)}<span>${esc(r.n)} <small>aprobada</small></span></li>`).join("")}</ul>` : ""}
`;
  const unHtml = un.length ? `<p class="hint">Al regularizarla o aprobarla destrabás <b>${un.length}</b> materia${un.length > 1 ? "s" : ""}: ${un.slice(0, 4).map((u) => esc(u.n)).join(", ")}${un.length > 4 ? "…" : ""}</p>` : "";
  openSheet(`<h3>${esc(i.n)}</h3><div class="code">${esc(i.k || i.c)} · ${where}</div>
  ${i.kind === "sl" ? `<label class="lbl" for="eon">¿Cuál optativa o electiva cursaste?</label><input class="inp" id="eon" maxlength="80" placeholder="Ej.: nombre del espacio" value="${esc(E.on)}" list="eonl"><datalist id="eonl">${OPT23.map((n) => `<option value="${esc(n)}">`).join("")}</datalist><p class="hint">${esc(slotRule(i))}</p>` : ""}
  <span class="lbl">Estado</span><div class="seg">${["P", "C", "R", "A"].map((s) => `<button data-act="es" data-s="${s}" class="${E.s === s ? "on" : ""}">${SL[s]}</button>`).join("")}</div>
  ${E.s === "A" || E.s === "R" ? `<span class="lbl">${E.s === "A" ? "Nota final" : "Nota de cursado (opcional)"}</span><div class="nchips${E.s === "A" ? " eq" : ""}">${[4, 5, 6, 7, 8, 9, 10].map((n) => `<button data-act="en" data-n="${n}" class="${E.nota !== "" && +E.nota === n ? "on" : ""}">${n}</button>`).join("")}${E.s === "A" ? `<button data-act="en" data-n="A" class="${E.nota === "" && E.o === "Equivalencia" ? "on" : ""}" title="Aprobada sin nota (equivalencia)">A</button>` : ""}</div>
  ${E.s === "A" ? `<p class="hint">${E.nota === "" && E.o === "Equivalencia" ? "Aprobada por equivalencia, sin nota: suma al avance y a las optativas, pero <b>no cuenta para el promedio</b>." : "<b>A</b>: aprobada por equivalencia, sin nota (no cuenta para el promedio)."}</p>` : ""}
  <div class="two" style="margin-top:4px"><div><label class="lbl" for="en">Nota exacta</label><input class="inp" id="en" type="number" min="1" max="10" step="0.01" inputmode="decimal" value="${esc(E.nota)}"></div>
  <div><label class="lbl" for="ef">Fecha</label><input class="inp" id="ef" type="date" value="${esc(E.f)}"></div></div>` : ""}
  ${E.s === "A" ? `<label class="lbl" for="eo">Forma de aprobación</label><select class="inp" id="eo">${["Examen", "Promoción", "Equivalencia", ""].map((o) => `<option value="${o}" ${E.o === o ? "selected" : ""}>${o || "Sin especificar"}</option>`).join("")}</select>` : ""}
  ${E.s !== "A" && !(i.extra && !isMine(i.c)) ? `<span class="lbl">Parciales, finales y entregas</span>${evOfMat(i.c).map((x) => `<button class="evm" data-act="evopen" data-e="${esc(x.id)}">${cdBox(x.d, true)}<span>${esc(evTitle(x.e))}<small>${esc(cuando(x.e))}${x.e.ts && x.e.ts.length ? ` · plan ${tsDone(x.e)}/${x.e.ts.length}` : ""}</small></span>${I("chev", 16, 2)}</button>`).join("")}<button class="presume" data-act="evnew" data-c="${esc(i.c)}">${I("cal", 18, 2)} Agendar fecha</button>` : ""}
  ${corHtml}${unHtml}
  <div class="err" id="eerr"></div>
  <div class="sbtn"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="esave">Guardar</button></div>
  ${stOf(i.c).s === "A" ? `<button class="presume" data-act="shmat" data-c="${esc(i.c)}">${I("share", 18, 2)} Presumir esta materia</button>` : ""}
  ${(i.kind === "op" || i.extra) && isMine(i.c) ? `<button class="danger" data-act="rmopt">Quitar de mis optativas</button>` : ""}`);
}
function readForm() {
  const n = $("#en"), f = $("#ef"), o = $("#eo"), on = $("#eon");
  if (on) E.on = on.value;
  if (n) E.nota = n.value;
  if (f) E.f = f.value;
  if (o) E.o = o.value;
}
function saveEdit() {
  readForm();
  const n = E.nota === "" ? null : +E.nota, err = $("#eerr");
  const sinNota = E.s === "A" && n == null && E.o === "Equivalencia";
  if (E.s === "A" && !sinNota && (n == null || Number.isNaN(n) || n < 1 || n > 10)) { err.textContent = "Cargá una nota entre 1 y 10, o elegí A si la aprobaste por equivalencia sin nota."; return; }
  if (n != null && (Number.isNaN(n) || n < 1 || n > 10)) { err.textContent = "La nota debe estar entre 1 y 10."; return; }
  const c = E.c, i = BY[c];
  const v = { s: E.s, nota: E.s === "A" || E.s === "R" ? n : null, o: E.s === "A" ? E.o : "", f: E.s === "A" || E.s === "R" ? E.f : "" };
  if (i.kind === "sl" && E.on.trim()) v.on = E.on.trim().slice(0, 80);
  closeSheet();
  const entry = v.s === "P" && i.kind !== "op" && !v.px && !v.on ? { del: true } : v;
  setItem(c, entry, `${i.n}: ${SL[v.s].toLowerCase()}${v.s === "A" ? (v.nota == null ? " por equivalencia (A)" : " con " + fmt(v.nota)) : ""}}`);
}
function openPick() {
  const list = allItems().filter((i) => stOf(i.c).s !== "A");
  const draw = (q) => list.filter((i) => !q || i.n.toLowerCase().includes(q)).map(row).join("") || `<div class="empty">Nada pendiente con ese nombre.</div>`;
  openSheet(`<h3>Elegí la materia</h3><div class="code">Para cargar tu nota o cambiar su estado</div><input class="search" id="pq" type="search" placeholder="Buscar materia" autocomplete="off" style="margin-top:8px"><div id="pl">${draw("")}</div>`);
  $("#pq").oninput = (e) => { $("#pl").innerHTML = draw(e.target.value.trim().toLowerCase()); };
}
function openPerfil() {
  openSheet(`<h3>Tus datos</h3><form id="pf"><label class="lbl" for="pn">Nombre y apellido</label><input class="inp" id="pn" maxlength="80" value="${esc(nombre())}">
  <label class="lbl" for="pl2">Legajo (opcional)</label><input class="inp" id="pl2" maxlength="20" value="${esc((DOC.perfil && DOC.perfil.legajo) || "")}">
  <div class="sbtn" style="margin-top:16px"><button type="button" class="btn ghost" data-act="close">Cancelar</button><button class="btn">Guardar</button></div></form>`);
}
function openPass() {
  openSheet(`<h3>Cambiar contraseña</h3><form id="cpf"><label class="lbl" for="np">Contraseña nueva</label><div class="pw"><input class="inp" id="np" type="password" autocomplete="new-password" minlength="8" required><button type="button" data-act="showpw" data-for="np">Ver</button></div>
  <div class="err" id="cperr"></div><div class="sbtn"><button type="button" class="btn ghost" data-act="close">Cancelar</button><button class="btn">Guardar</button></div></form>`);
}
function openInstall() {
  openSheet(`<h3>Instalar la app</h3><div class="code">Queda en tu pantalla de inicio y abre a pantalla completa.</div>
  ${IOS ? `<p><b>iPhone / iPad (Safari)</b></p><ol><li>Tocá el botón <b>Compartir</b> (cuadrado con flecha).</li><li>Elegí <b>Agregar a pantalla de inicio</b>.</li><li>Tocá <b>Agregar</b>.</li></ol>`
    : `<p><b>Android (Chrome)</b></p><ol><li>Tocá el menú <b>⋮</b> arriba a la derecha.</li><li>Elegí <b>Instalar app</b> o <b>Agregar a pantalla principal</b>.</li></ol><p><b>Computadora (Chrome / Edge)</b>: tocá el ícono de instalar en la barra de direcciones.</p>`}
  <button class="btn full" data-act="close" style="margin-top:8px">Entendido</button>`);
}

/* ---------- avisos ---------- */
let tt;
function toast(m, undo) {
  $("#toastMsg").textContent = m; $("#undo").hidden = !undo;
  const t = $("#toast"); t.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 4500);
}
$("#undo").onclick = () => {
  if (!LAST) return;
  if (LAST.coll) { setColl(LAST.coll.map(([c, id, prev]) => [c, id, prev ? { ...prev } : { del: true }]), "Cambio deshecho", false); $("#toast").classList.remove("show"); return; }
  if (LAST.ev) { setEv(LAST.ev, LAST.prev ? { ...LAST.prev } : { del: true }, "Cambio deshecho", false); $("#toast").classList.remove("show"); return; }
  if (LAST.batch) { applyBatch(LAST.batch.map((x) => [x.code, x.prev ? { ...x.prev } : { del: true }]), "Importación deshecha", false); $("#toast").classList.remove("show"); return; }
  const { code, prev } = LAST;
  setItem(code, prev ? { ...prev } : { del: true }, "Cambio deshecho", false);
  $("#toast").classList.remove("show");
};

/* ---------- eventos ---------- */
document.addEventListener("click", async (e) => {
  if (SOC.pn && !e.target.closest("#ntf, #bell")) closeNtf();
  const b = e.target.closest("[data-act]");
  if (!b) { if (e.target === ov) closeSheet(); return; }
  const a = b.dataset.act;
  if (RO && b.closest(".ro")) { roAct(a, b); return; }
  // compañeros
  if (a === "bell") { if (SOC.pn) closeNtf(); else openNtf(); return; }
  if (a === "sfollow") { sAct("seguir", b.dataset.u, "Solicitud enviada"); return; }
  if (a === "scancel") { sAct("cancelar", b.dataset.u, "Solicitud cancelada"); return; }
  if (a === "sunf") { askSoc("Dejar de seguir", `Vas a dejar de ver las planificaciones de <b>${esc(b.dataset.n)}</b>. Para volver a verlas tendrías que mandarle otra solicitud.`, "Dejar de seguir", "sunfok", b.dataset.u); return; }
  if (a === "sunfok") { closeSheet(); sAct("dejar", b.dataset.u, "Dejaste de seguirlo"); return; }
  if (a === "sacc") { sAct("aceptar", b.dataset.u, "Solicitud aceptada"); return; }
  if (a === "srej") { sAct("rechazar", b.dataset.u, "Solicitud eliminada"); return; }
  if (a === "srmask") { askSoc("Eliminar seguidor", `<b>${esc(b.dataset.n)}</b> va a dejar de ver tus planificaciones públicas. No le avisamos.`, "Eliminar", "srmok", b.dataset.u); return; }
  if (a === "srmok") { closeSheet(); sAct("quitar", b.dataset.u, "Seguidor eliminado"); return; }
  if (a === "stab") { e.preventDefault(); SOC.tab = b.dataset.t; if (view !== "companeros") location.hash = "#companeros"; else render(true); return; }
  if (a === "spub") { const p = DOC.pp[b.dataset.p]; if (!p) return; const n = { ...p }; if (p.pub) delete n.pub; else n.pub = true; setColl([["pp", b.dataset.p, n]], n.pub ? `${p.n} ahora es pública` : `${p.n} ahora es privada`, false); if (WHO === b.dataset.p) drawWho(); return; }
  if (a === "swho") { openWho(b.dataset.p); return; }
  if (a === "cpmode") { const el = $("#cpf"); if (el) CP.f = el.value; CP.mode = b.dataset.m; drawCopy(); return; }
  if (a === "cpgo") { doCopy(); return; }
  if (a === "gnew") { openGE(""); return; }
  if (a === "gedit") { openGE(SOC.vg); return; }
  if (a === "gmadd") { readGE(); if (GE.mats.length < 6) GE.mats.push({ c: b.dataset.c || "", n: b.dataset.n }); drawGE(); return; }
  if (a === "gmdel") { readGE(); GE.mats.splice(+b.dataset.i, 1); drawGE(); return; }
  if (a === "getog") { readGE(); const u = b.dataset.u; if (GE.inv.has(u)) GE.inv.delete(u); else GE.inv.add(u); drawGE(); return; }
  if (a === "gesave") { saveGE(); return; }
  if (a === "gkick") { const g = GE.id, u = b.dataset.u, n = b.dataset.n; openSheet(`<h3>Sacar del grupo</h3><p class="lead"><b>${esc(n)}</b> va a dejar de ver las planificaciones del grupo y ustedes las suyas.</p><div class="sbtn"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="gkickok" data-g="${esc(g)}" data-u="${esc(u)}">Sacar</button></div>`); return; }
  if (a === "gkickok") { const g = b.dataset.g, u = b.dataset.u; closeSheet(); sapi("POST", { op: "gquitar", g, u }).then(() => loadGroup(g, true)).then(() => { render(true); toast("Lo sacaste del grupo"); }, (x) => toast(x.message)); return; }
  if (a === "ginv") { openGI(); return; }
  if (a === "gitog") { const u = b.dataset.u; if (GI.sel.has(u)) GI.sel.delete(u); else GI.sel.add(u); drawGI(); return; }
  if (a === "gisend") { const g = GI.id, inv = [...GI.sel]; closeSheet(); sapi("POST", { op: "ginvitar", g, inv }).then((r) => loadGroup(g, true).then(() => { render(true); toast(r.n ? `Invitación enviada a ${r.n} persona${r.n > 1 ? "s" : ""}` : "No se pudo invitar a nadie"); }), (x) => toast(x.message)); return; }
  if (a === "gleave") { const g = SOC.gp[SOC.vg]; openSheet(`<h3>Salir del grupo</h3><p class="lead">Vas a dejar de ver el avance de los demás en <b>${esc(g ? g.n : "este grupo")}</b> y ellos el tuyo. Para volver tendrían que invitarte otra vez.</p><div class="sbtn"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="gleaveok" data-g="${esc(SOC.vg)}">Salir</button></div>`); return; }
  if (a === "gleaveok") { const g = b.dataset.g; closeSheet(); gAct("gsalir", g, "Saliste del grupo", () => { delete SOC.gp[g]; location.hash = "#companeros"; }); return; }
  if (a === "gacc") { const g = b.dataset.g; gAct("gaceptar", g, "¡Te uniste al grupo!", () => { delete SOC.gp[g]; if (location.hash !== "#g/" + g) location.hash = "#g/" + g; }); return; }
  if (a === "grej") { const g = b.dataset.g; gAct("grechazar", g, "Invitación rechazada", () => { delete SOC.gp[g]; if (view === "grupo") location.hash = "#companeros"; }); return; }
  if (a === "gtab") { SOC.gm = +b.dataset.i; render(true); return; }
  if (a === "swhot") { const h = hidOf(DOC.pp[WHO]), u = b.dataset.u; setHid(WHO, h.includes(u) ? h.filter((x) => x !== u) : h.concat(u)); return; }
  if (a === "swhoall") { setHid(WHO, []); return; }
  if (a === "sinvcopy") { navigator.clipboard.writeText(invLink()).then(() => toast("Link copiado. Pegalo donde quieras."), () => toast(invLink())); return; }
  if (a === "sinvshare") { navigator.share({ title: "Mi Plan de Estudios", text: invText() }).catch(() => {}); return; }
  if (a === "sfoto") { pickFoto(); return; }
  if (a === "sfotodel") { sapi("POST", { op: "foto", del: true }).then((d) => { socSet(d); toast("Foto quitada"); }, (x) => toast(x.message)); return; }
  if (a === "go") { if (b.dataset.f) F.s = b.dataset.f; if (location.hash === "#" + b.dataset.v) render(); else location.hash = "#" + b.dataset.v; }
  else if (a === "filter") { F.s = b.dataset.f; render(); }
  else if (a === "otype") { OQ.t = b.dataset.t; render(); }
  else if (a === "edit") openEdit(b.dataset.c);
  else if (a === "pick") openPick();
  else if (a === "close") closeSheet();
  else if (a === "es") { readForm(); E.s = b.dataset.s; if (E.s === "A" && !E.o) E.o = "Examen"; drawEdit(); }
  else if (a === "en") { readForm(); if (b.dataset.n === "A") { E.nota = ""; E.o = "Equivalencia"; } else E.nota = b.dataset.n; drawEdit(); }
  else if (a === "esave") saveEdit();
  else if (a === "addextra") {
    let n = 51; while (n < 70 && isMine("23-" + n)) n++;
    if (n >= 70) { toast("Llegaste al máximo de optativas extra."); return; }
    const c = "23-" + n;
    BY[c] = { c, k: "Extra", n: "Optativa / Electiva extra", h: PLAN.optHoras, cr: PLAN.optCred, kind: "sl", extra: true };
    openEdit(c);
  }
  else if (a === "rmopt") { const c = E.c; closeSheet(); setItem(c, { del: true }, "Optativa quitada"); }
  else if (a === "addopt") setItem(b.dataset.c, { s: "P", nota: null, o: "", f: "" }, "Agregada a mis optativas");
  else if (a === "amode") { AUTH.mode = b.dataset.m; AUTH.err = ""; AUTH.msg = ""; renderAuth(); }
  else if (a === "showpw") { const i = document.getElementById(b.dataset.for); i.type = i.type === "password" ? "text" : "password"; b.textContent = i.type === "password" ? "Ver" : "Ocultar"; }
  else if (a === "syncnow") { if (USER) { await flush(); await pull(); } }
  else if (a === "sim") { const v = Math.max(1, Math.min(10, (+SIM || 0) + +b.dataset.d)); SIM = Math.round(v * 10) / 10; $("#tgt").value = SIM; $("#simr").textContent = simText(); }
  else if (a === "editperfil") openPerfil();
  else if (a === "anim") { try { localStorage.setItem("miplan:anim", animOff() ? "on" : "off"); } catch { /* sin almacenamiento */ } applyAnim(); render(true); toast(animOff() ? "Animaciones desactivadas" : "Animaciones activadas"); }
  else if (a === "chpass") openPass();
  else if (a === "install") {
    if (installEvt) { installEvt.prompt(); const r = await installEvt.userChoice.catch(() => null); installEvt = null; if (r && r.outcome === "accepted") toast("¡App instalada!"); render(true); }
    else openInstall();
  }
  else if (a === "noinstall") { try { localStorage.setItem("miplan:noinstall", "1"); } catch { /* sin almacenamiento */ } render(true); }
  else if (a === "copy") {
    const txt = JSON.stringify({ app: "mi-plan", email: USER.email, ...DOC }, null, 1);
    navigator.clipboard.writeText(txt).then(() => toast("Datos copiados"), () => toast("No se pudo copiar"));
  }
  else if (a === "wipe") {
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.querySelector("span").textContent = "¿Seguro? Tocá otra vez para borrar todo"; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.querySelector("span").textContent = "Borrar todas mis notas, fechas y planificaciones"; } }, 4000); return; }
    const now = Date.now();
    for (const c of Object.keys(DOC.items)) { const e2 = { del: true, t: now }; DOC.items[c] = e2; PENDING.items[c] = e2; }
    for (const k of COLLS) for (const id of Object.keys(DOC[k])) { const e2 = { del: true, t: now }; DOC[k][id] = e2; PENDING[k][id] = e2; }
    saveLocal(); render(); toast("Se borraron tus notas y fechas"); flush();
  }
  else if (a === "impok") confirmImport();
  else if (a === "evnew") { closeSheet(); openEv(null, b.dataset.c || ""); }
  else if (a === "evopen") { closeSheet(); openEv(b.dataset.e); }
  else if (a === "evk") { readEv(); EV.k = b.dataset.k; drawEv(); }
  else if (a === "evsave") saveEv();
  else if (a === "evtk") { readEv(); const t = EV.ts[+b.dataset.n]; if (t) t.ok = !t.ok; drawEv(); }
  else if (a === "evtkdel") { readEv(); EV.ts.splice(+b.dataset.n, 1); drawEv(); }
  else if (a === "evtkadd") {
    readEv(); const x = ($("#tkx").value || "").trim();
    if (!x) { $("#tkx").focus(); return; }
    if (EV.ts.length >= 60) { $("#everr").textContent = "Llegaste al máximo de 60 tareas."; return; }
    EV.ts.push({ i: uid("t").slice(-10), x: x.slice(0, 120), d: EV.tkd || "", ok: false }); drawEv();
    const nx = $("#tkx"); if (nx) nx.focus();
  }
  else if (a === "evgenopen") { readEv(); const d0 = iso(today0()); EV.gen = { tem: "", ini: d0, rep: true }; drawEv(); const t = $("#gtem"); if (t) t.focus(); }
  else if (a === "evgenx") { readEv(); EV.gen = null; drawEv(); }
  else if (a === "evgen") {
    readEv(); const err = $("#everr");
    const temas = EV.gen.tem.split(/\n+/).map((t) => t.trim()).filter(Boolean).slice(0, 30);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(EV.f)) { err.textContent = "Primero elegí la fecha" + (isEntrega(EV.k) ? " de entrega." : " del examen."); return; }
    if (!temas.length) { err.textContent = "Escribí al menos un tema (uno por renglón)."; return; }
    if (!EV.gen.ini || EV.gen.ini > EV.f) { err.textContent = "El día en que empezás tiene que ser antes de la fecha."; return; }
    const nuevas = genPlan(temas, EV.gen.ini, EV.f, EV.k, EV.gen.rep).map((t) => ({ i: uid("t").slice(-10), ...t, ok: false }));
    EV.ts = EV.ts.filter((t) => t.ok).concat(nuevas).slice(0, 60); EV.gen = null; drawEv();
    toast(`Plan armado: ${nuevas.length} tareas. Tocá Guardar para conservarlo.`);
  }
  else if (a === "evics") { readEv(); downloadIcs({ ...EV, on: EV.c === "__otra" ? EV.on : "", c: EV.c === "__otra" ? "" : EV.c }); }
  else if (a === "evdel") {
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "¿Seguro? Tocá otra vez para eliminar"; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = "Eliminar esta fecha"; } }, 4000); return; }
    const id = EV.id; closeSheet(); setEv(id, { del: true }, "Fecha eliminada");
  }
  else if (a === "tktog") toggleTask(b.dataset.e, b.dataset.i);
  // planificador
  else if (a === "agtab") { e.preventDefault(); PL.tab = b.dataset.t; savePL(); SHOWN = null; render(); }
  else if (a === "goplan") { PL.tab = "plan"; savePL(); if (location.hash === "#agenda") { SHOWN = null; render(); } else location.hash = "#agenda"; }
  else if (a === "psel") { PL.p = b.dataset.p; savePL(); SHOWN = null; render(); window.scrollTo(0, 0); }
  else if (a === "pnew") { closeSheet(); openProj(null); }
  else if (a === "pedit") openProj(b.dataset.p || PL.p);
  else if (a === "pecol") { readProj(); PE.col = +b.dataset.i; drawProj(); }
  else if (a === "pek") { readProj(); PE.k = b.dataset.k; drawProj(); }
  else if (a === "pesave") saveProj();
  else if (a === "pedel") {
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "¿Seguro? Tocá otra vez para eliminarla"; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = "Eliminar esta materia y toda su planificación"; } }, 4000); return; }
    const id = PE.id, n = PE.n; closeSheet(); PL.p = "all"; savePL();
    setColl([["pp", id, { del: true }]].concat(pdOf(id).map((x) => ["pd", x.id, { del: true }])), `Eliminaste ${n}`);
  }
  else if (a === "pbrush") { PL.brush = b.dataset.k || null; render(true); }
  else if (a === "pbp") { PL.bp = b.dataset.p; savePL(); render(true); }
  else if (a === "pmon") {
    const d = +b.dataset.d;
    if (!d) PL.m = iso(today0()).slice(0, 7);
    else { const [y, m] = PL.m.split("-").map(Number), x = new Date(y, m - 1 + d, 1); PL.m = iso(x).slice(0, 7); }
    render(true);
  }
  else if (a === "pday") {
    if (PL.brush && b.closest(".pgrid")) { if (e.detail === 0) { const f = b.dataset.day; paintDays([f], eraseMode(f)); } return; }
    closeSheet(); openDay(b.dataset.day);
  }
  else if (a === "pdtk") pdToggle(b.dataset.id, b.dataset.i);
  else if (a === "plate") moveLate(b.dataset.p);
  else if (a === "pdist") doDist(PL.p);
  else if (a === "pauto") openAuto(PL.p);
  else if (a === "prange") openRange();
  else if (a === "ptmadd") { const i = $("#tmx"); if (i && addTopics(PL.p, i.value)) { const n = $("#tmx"); if (n) { n.value = ""; n.focus(); } } else if (i) i.focus(); }
  else if (a === "ptmb") {
    const p = projOf(PL.p); if (!p) return;
    const before = lvNow(p.id), bit = 1 << +b.dataset.j; let on = false;
    const tm = (p.tm || []).map((t) => { if (t.i !== b.dataset.t) return t; on = !((t.b || 0) & bit); return { ...t, b: (t.b || 0) ^ bit }; });
    setColl([["pp", p.id, { ...DOC.pp[p.id], tm }]], "", false);
    if (on) lvToast(p.id, before, `${STG[+b.dataset.j].n} · +15 XP`);
  }
  else if (a === "ptmdel") { const p = projOf(PL.p); if (!p) return; const t = (p.tm || []).find((x) => x.i === b.dataset.t); setColl([["pp", p.id, { ...DOC.pp[p.id], tm: (p.tm || []).filter((x) => x.i !== b.dataset.t) }]], `Quitaste «${t ? t.x : "el tema"}»`); }
  else if (a === "dadd") {
    const sel = $("#dap"), pid = sel ? sel.value : DY.p || "", f = DY.f, k = b.dataset.k;
    if (pid && !projOf(pid)) return;
    DY.p = pid;
    const id = dayId(pid, f), cur = DOC.pd[id];
    setColl([["pd", id, { ...(cur && !cur.del ? cur : {}), p: pid, f, k }]], `${DT[k].n} · ${pNm(projOf(pid))}`);
  }
  else if (a === "dk") { const x = DOC.pd[b.dataset.id]; if (x && !x.del && x.k !== b.dataset.k) setColl([["pd", b.dataset.id, { ...x, k: b.dataset.k }]], `Cambiado a ${DT[b.dataset.k].n.toLowerCase()}`); }
  else if (a === "ddel") { const x = DOC.pd[b.dataset.id]; if (x && !x.del) setColl([["pd", b.dataset.id, { del: true }]], "Día despintado"); }
  else if (a === "dtkdel") { const x = DOC.pd[b.dataset.id]; if (x && !x.del) setColl([["pd", b.dataset.id, { ...x, ts: (x.ts || []).filter((t) => t.i !== b.dataset.i) }]], "Tarea borrada"); }
  else if (a === "dtkadd") dayAddTask(b.dataset.id);
  else if (a === "dtp") dayTopic(b.dataset.id, b.dataset.t);
  else if (a === "pdf") printPlan(b.dataset.p);
  else if (a === "pdfgo") window.print();
  else if (a === "pdfx") closePdf();
  else if (a === "pdth") setPdTheme(b.dataset.v);
  else if (a === "auwd") { readAuto(); const d = +b.dataset.d; AU.wd = AU.wd.includes(d) ? AU.wd.filter((x) => x !== d) : AU.wd.concat(d); drawAuto(); }
  else if (a === "aurat") { readAuto(); AU.ratio = +b.dataset.v; drawAuto(); }
  else if (a === "austep") { readAuto(); const k = b.dataset.k; AU[k] = Math.max(0, Math.min(30, AU[k] + +b.dataset.d)); drawAuto(); }
  else if (a === "auok") applyAuto();
  else if (a === "rgk") { readRange(); RG.k = b.dataset.k; drawRange(); }
  else if (a === "rgwd") { readRange(); const d = +b.dataset.d; RG.wd = RG.wd.includes(d) ? RG.wd.filter((x) => x !== d) : RG.wd.concat(d); drawRange(); }
  else if (a === "rgok") applyRange();
  else if (a === "sht") { SH.t = b.dataset.t; render(true); }
  else if (a === "shf") { SH.f = b.dataset.f; render(true); }
  else if (a === "shmat") { SH.t = "materia"; SH.code = b.dataset.c; closeSheet(); location.hash = "#compartir"; }
  else if (a === "shdl") downloadShare();
  else if (a === "shshare") doShare();
  else if (a === "imptog") { const c = b.dataset.c; if (IMP.off.has(c)) IMP.off.delete(c); else IMP.off.add(c); render(true); }
  else if (a === "impcancel") { IMP = null; render(); }
  else if (a === "pickplan") { PICK = b.dataset.p; renderPlanPick(); }
  else if (a === "confplan") { if (PICK) choosePlan(PICK); }
  else if (a === "logout") {
    try { await logout(); } catch { /* igual salimos */ }
    USER = null; PLAN = null; AUTH.mode = "login"; AUTH.msg = "Cerraste sesión."; closeNtf();
    Object.assign(SOC, { d: null, q: "", res: null, prof: {}, synced: false, tab: "" }); drawBell(); renderAuth();
  }
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (e.target.id === "authf") submitAuth();
  else if (e.target.id === "pf") { const p = { nombre: $("#pn").value.trim(), legajo: $("#pl2").value.trim() }; closeSheet(); setPerfil(p, "Datos guardados"); }
  else if (e.target.id === "cpf") {
    const p = $("#np").value;
    if (p.length < 8) { $("#cperr").textContent = "Mínimo 8 caracteres."; return; }
    try { await updateUser({ password: p }); closeSheet(); toast("Contraseña actualizada"); }
    catch (x) { $("#cperr").textContent = authMsg(x); }
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "shmatsel") { SH.code = e.target.value; render(true); return; }
  if (e.target.id === "gesel" && GE) { const m = GE.rest[+e.target.value]; if (m && GE.mats.length < 6) { readGE(); GE.mats.push(m); } drawGE(); return; }
  if (e.target.dataset && e.target.dataset.note) {
    const id = e.target.dataset.note, x = DOC.pd[id], v = e.target.value.trim().slice(0, 400);
    if (x && !x.del && v !== (x.nt || "")) { const n = { ...x, nt: v }; if (!v) delete n.nt; setColl([["pd", id, n]], "Nota guardada", false); }
    return;
  }
  if (e.target.id === "dap" && DY) { DY.p = e.target.value; return; }
  if (AU && e.target.id && e.target.id.startsWith("au")) { readAuto(); const el = $("#aprev"); if (el) el.innerHTML = autoPrev(); return; }
  if (e.target.id === "evc" && EV) { const was = EV.c === "__otra"; readEv(); if (was !== (EV.c === "__otra")) { drawEv(); const o = $("#evon"); if (o) o.focus(); } return; }
  if (e.target.id === "shname") { SH.name = e.target.checked; render(true); return; } if (e.target.id === "hfile") { const f = e.target.files && e.target.files[0]; e.target.value = ""; readHistoria(f); } });
document.addEventListener("input", (e) => {
  if (e.target.id === "q") { F.q = e.target.value; render(true); }
  else if (e.target.id === "sq") socSearch(e.target.value);
  else if (e.target.id === "cpf" && CP) { CP.f = e.target.value; const h = $("#cph"); if (h) h.innerHTML = cpRange(); }
  else if (e.target.id === "oq") { OQ.q = e.target.value; render(true); }
  else if (e.target.id === "tgt") { SIM = e.target.value; $("#simr").textContent = simText(); }
  else if (e.target.id === "pen" && PE && !PE.abT) { const a = $("#pea"); if (a) a.value = initials(e.target.value); }
  else if (e.target.id === "pea" && PE) PE.abT = true;
  else if (AU && e.target.id && e.target.id.startsWith("au")) { readAuto(); const el = $("#aprev"); if (el) el.innerHTML = autoPrev(); }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && SOC.pn) closeNtf();
  else if (e.key === "Escape" && document.body.classList.contains("pdfv")) closePdf();
  else if (e.key === "Escape" && ov.classList.contains("open")) closeSheet();
  else if (e.key === "Enter" && e.target.matches && e.target.matches('[role="button"][data-act]')) e.target.click();
  else if (e.key === "Enter" && e.target.id === "tmx") { e.preventDefault(); const b = document.querySelector('[data-act="ptmadd"]'); if (b) b.click(); }
  else if (e.key === "Enter" && e.target.dataset && e.target.dataset.dtx) { e.preventDefault(); dayAddTask(e.target.dataset.dtx); }
  else if (e.key === "Enter" && e.target.id === "tkx") { e.preventDefault(); const b = document.querySelector('[data-act="evtkadd"]'); if (b) b.click(); }
});
addEventListener("hashchange", route);
addEventListener("online", () => { flush(); pull(); });
addEventListener("offline", () => setSync("off"));
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { flush(); pull(); if (PLAN) socLoad(); } });
setInterval(() => { if (USER && document.visibilityState === "visible" && !$("#ov").classList.contains("open")) pull(); }, 60000);
setInterval(() => { if (USER && PLAN && document.visibilityState === "visible") { socLoad(); if (view === "grupo" && SOC.vg && !$("#ov").classList.contains("open")) loadGroup(SOC.vg); } }, 45000);
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; if (USER) render(true); });

/* pintar días arrastrando el dedo o el mouse sobre el calendario */
function dragMark(c) {
  const f = c.dataset.day;
  if (!DRAG || DRAG.set.has(f)) return;
  DRAG.set.add(f);
  c.classList.add(DRAG.erase ? "pvx" : "pv");
  if (!DRAG.erase) c.style.setProperty("--pv", DT[PL.brush].c);
}
document.addEventListener("pointerdown", (e) => {
  if (!PL.brush || e.button > 0 || (e.target.closest && e.target.closest(".ro"))) return;
  const c = e.target.closest && e.target.closest(".pgrid [data-day]");
  if (!c) return;
  e.preventDefault();
  DRAG = { set: new Set(), erase: eraseMode(c.dataset.day) };
  dragMark(c);
});
document.addEventListener("pointermove", (e) => {
  if (!DRAG) return;
  const el = document.elementFromPoint(e.clientX, e.clientY), c = el && el.closest(".pgrid [data-day]");
  if (c) dragMark(c);
});
const dragEnd = () => { if (!DRAG) return; const d = DRAG; DRAG = null; paintDays([...d.set], d.erase); };
document.addEventListener("pointerup", dragEnd);
document.addEventListener("pointercancel", dragEnd);

/* arrastrar una tarea del calendario a otro día (con el mouse: arrastrar; en el celular: mantener apretada y arrastrar) */
document.addEventListener("pointerdown", (e) => {
  if (PL.brush || e.button > 0 || (e.target.closest && e.target.closest(".ro"))) return;
  const chip = e.target.closest && e.target.closest(".pgrid [data-tk]");
  if (!chip) return;
  TD = { id: chip.dataset.tk, ti: chip.dataset.ti, chip, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, touch: e.pointerType !== "mouse", on: false };
  if (TD.touch) TD.timer = setTimeout(tdStart, 300);
});
document.addEventListener("pointermove", (e) => {
  if (!TD) return;
  if (!TD.on && Math.hypot(e.clientX - TD.x0, e.clientY - TD.y0) > 6) { if (TD.touch) { tdEnd(false); return; } tdStart(); }
  tdMove(e.clientX, e.clientY);
});
document.addEventListener("pointerup", () => tdEnd(true));
document.addEventListener("pointercancel", () => tdEnd(false));
document.addEventListener("touchmove", (e) => { if (TD && TD.on) e.preventDefault(); }, { passive: false });
document.addEventListener("contextmenu", (e) => { if (e.target.closest && e.target.closest(".pgrid [data-tk]")) e.preventDefault(); });
document.addEventListener("click", (e) => { if (TDSKIP) { TDSKIP = false; e.preventDefault(); e.stopPropagation(); } }, true);

/* tooltips de gráficos */
const tip = $("#tip");
const showTip = (el, x, y) => {
  tip.textContent = el.dataset.tip; tip.style.opacity = 1;
  const w = tip.offsetWidth;
  tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + "px";
  tip.style.top = Math.max(8, y - tip.offsetHeight - 14) + "px";
};
document.addEventListener("pointermove", (e) => { const el = e.target.closest("[data-tip]"); if (el) showTip(el, e.clientX, e.clientY); else tip.style.opacity = 0; });
document.addEventListener("pointerdown", (e) => { const el = e.target.closest("[data-tip]"); if (el && e.pointerType !== "mouse") showTip(el, e.clientX, e.clientY); });
addEventListener("scroll", () => { tip.style.opacity = 0; }, { passive: true });

/* ---------- arranque ---------- */
// Link de invitación: se guarda para seguir a esa persona apenas entre (aunque primero tenga que crear la cuenta).
if (location.hash.startsWith("#seguir/")) { try { localStorage.setItem("miplan:inv", location.hash.slice(8)); } catch { /* sin almacenamiento */ } }
// Sesión: la librería guarda el acceso en cookies "de sesión", que el celular borra al cerrar la app
// (por eso pedía ingresar cada vez). La sesión también queda guardada en el dispositivo; desde ahí
// se vuelven a crear las cookies, y se guardan por 60 días, hasta que el usuario cierre sesión.
const AUTH_AGE = 60 * 24 * 3600;
function keepSession() {
  try {
    const raw = localStorage.getItem("gotrue.user");
    if (!raw) return;
    const t = (JSON.parse(raw) || {}).token;
    if (!t || !t.access_token) return;
    const opt = `; path=/; max-age=${AUTH_AGE}; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
    document.cookie = "nf_jwt=" + encodeURIComponent(t.access_token) + opt;
    if (t.refresh_token) document.cookie = "nf_refresh=" + encodeURIComponent(t.refresh_token) + opt;
  } catch { /* sin almacenamiento: queda la sesión normal */ }
}
async function start() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});

  keepSession();
  try { await refreshSession(); keepSession(); } catch { /* sigue con el token guardado */ }
  onAuthChange((ev) => {
    if (ev === "logout") { if (USER) { USER = null; AUTH.mode = "login"; renderAuth(); } return; }
    keepSession();
  });

  try {
    const res = await handleAuthCallback();
    if (res && res.type === "recovery") { history.replaceState(null, "", "/"); AUTH.mode = "reset"; renderAuth(); return; }
    if (res && res.type === "confirmation") AUTH.msg = "¡Email confirmado! Ya podés usar la app.";
    if (res) history.replaceState(null, "", "/#inicio");
  } catch (e) { AUTH.err = authMsg(e); }

  try { await enter(); }
  catch { USER = null; renderAuth(); }
}
start();
