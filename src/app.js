// Mi Plan de Estudios: app instalable (PWA) con cuentas de Netlify Identity
// y progreso sincronizado en /api/progreso (Netlify Functions + Blobs).
import {
  getUser, login, signup, logout, handleAuthCallback, requestPasswordRecovery,
  updateUser, refreshSession, onAuthChange,
} from "@netlify/identity";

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
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.4"/>',
  cap: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/>',
  arr: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
};
const I = (n, s = 24, w = 1.8) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ico[n]}</svg>`;

/* ---------- estado ---------- */
let PLAN, OB = [], ING = [], OPT = [], BY = {};
let USER = null;
let DOC = { items: {}, perfil: {} };
let PENDING = { items: {}, perfil: null };
let view = "inicio";
const F = { s: "all", q: "" }, OQ = { q: "", t: "all" };
const AUTH = { mode: "login", err: "", msg: "" };
let E = null, LAST = null, installEvt = null;
const IOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

const lsKey = () => "miplan:" + USER.id;
function loadLocal() {
  DOC = { items: {}, perfil: {} }; PENDING = { items: {}, perfil: null };
  try {
    const o = JSON.parse(localStorage.getItem(lsKey()));
    if (o && o.doc) { DOC = o.doc; PENDING = o.pending || PENDING; }
  } catch { /* sin almacenamiento local */ }
}
function saveLocal() { try { localStorage.setItem(lsKey(), JSON.stringify({ doc: DOC, pending: PENDING })); } catch { /* lleno o bloqueado */ } }
const hasPending = () => Object.keys(PENDING.items).length > 0 || !!PENDING.perfil;
function applyPending() {
  DOC.items = DOC.items || {}; DOC.perfil = DOC.perfil || {};
  for (const [c, e] of Object.entries(PENDING.items)) { const cur = DOC.items[c]; if (!cur || e.t >= cur.t) DOC.items[c] = e; }
  if (PENDING.perfil && PENDING.perfil.t >= (DOC.perfil.t || 0)) DOC.perfil = PENDING.perfil;
}

const stOf = (c) => { const e = DOC.items[c]; return e && !e.del ? e : { s: "P" }; };
const isMine = (c) => { const e = DOC.items[c]; return !!(e && !e.del); };
const mineItems = () => OPT.filter((i) => isMine(i.c));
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
    if (!$("#ov").classList.contains("open")) render(true);
    if (hasPending()) flush();
  } catch (e) { syncErr(e); }
}
let flushing = false, retry = null;
async function flush() {
  if (!USER || flushing || !hasPending()) return;
  if (!navigator.onLine) { setSync("off"); return; }
  flushing = true; setSync("sync");
  const sent = { items: { ...PENDING.items }, perfil: PENDING.perfil };
  try {
    const d = await api("POST", sent);
    for (const [c, e] of Object.entries(sent.items)) if (PENDING.items[c] === e) delete PENDING.items[c];
    if (PENDING.perfil === sent.perfil) PENDING.perfil = null;
    DOC = d; applyPending(); saveLocal();
    setSync(hasPending() ? "pend" : "ok");
    if (!$("#ov").classList.contains("open")) render(true);
  } catch (e) { syncErr(e); }
  finally {
    flushing = false;
    clearTimeout(retry);
    if (USER && hasPending()) retry = setTimeout(flush, 15000);
  }
}
function setItem(code, entry, msg, undoable = true) {
  LAST = undoable ? { code, prev: DOC.items[code] || null } : null;
  const e = { ...entry, t: Date.now() };
  DOC.items[code] = e; PENDING.items[code] = e;
  saveLocal(); render(true); toast(msg, undoable); flush();
}
function setPerfil(p, msg) {
  const e = { nombre: p.nombre || "", legajo: p.legajo || "", t: Date.now() };
  DOC.perfil = e; PENDING.perfil = e; saveLocal(); render(true); toast(msg); flush();
}

/* ---------- cálculos ---------- */
function stats() {
  const req = PLAN.optPtsReq, per = 25;
  const list = OB.concat(ING, mineItems());
  const cnt = { A: 0, C: 0, R: 0, P: 0 };
  for (const i of list) cnt[stOf(i.c).s]++;
  const A = (arr) => arr.filter((i) => stOf(i.c).s === "A");
  const oblA = A(OB).length, ingA = A(ING).length, optA = A(mineItems());
  const pts = optA.reduce((s, i) => s + (i.pts || per), 0);
  const optUnits = req / per, total = OB.length + ING.length + optUnits;
  const done = oblA + ingA + Math.min(pts, req) / per;
  const gr = list.filter((i) => stOf(i.c).s === "A" && stOf(i.c).nota != null).map((i) => ({ i, n: +stOf(i.c).nota, o: stOf(i.c).o }));
  const avg = gr.length ? gr.reduce((a, g) => a + g.n, 0) / gr.length : null;
  const enCurso = cnt.C + cnt.R;
  return {
    req, pts, oblA, ingA, optA: optA.length, total, done, pct: total ? done / total : 0, gr, avg, enCurso,
    aprob: oblA + ingA + optA.length, pend: Math.max(0, Math.ceil(total - done) - enCurso),
    best: gr.length ? Math.max(...gr.map((g) => g.n)) : null, prom: gr.filter((g) => g.o === "Promoción").length,
  };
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
function rotor(p) {
  const C = 2 * Math.PI * 92;
  const holes = [0, 1, 2, 3, 4, 5].map((k) => { const a = ((k * 60 + 30) * Math.PI) / 180; return `<circle cx="${(100 + 44 * Math.cos(a)).toFixed(1)}" cy="${(100 + 44 * Math.sin(a)).toFixed(1)}" r="10"/>`; }).join("");
  return `<svg class="rotor" viewBox="-14 -14 228 228" role="img" aria-label="Avance de carrera ${Math.round(p * 100)}%">
  <defs><radialGradient id="steel" cx="38%" cy="32%" r="80%"><stop offset="0" stop-color="#eef0f3"/><stop offset=".5" stop-color="#9aa0a8"/><stop offset="1" stop-color="#454a52"/></radialGradient>
  <radialGradient id="hubg" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#3a3e46"/><stop offset="1" stop-color="#121418"/></radialGradient>
  <linearGradient id="redg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4a50"/><stop offset="1" stop-color="#9a0e14"/></linearGradient></defs>
  <circle cx="100" cy="100" r="92" fill="none" stroke="#24272c" stroke-width="9"/>
  ${p > 0 ? `<circle cx="100" cy="100" r="92" fill="none" stroke="#e5242b" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(p * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 100 100)"/>` : ""}
  <g class="spin"><path d="${gearPath(100, 100, 14, 82, 70)}" fill="url(#steel)" stroke="#2b2f35" stroke-width="1.5" stroke-linejoin="round"/>
  <circle cx="100" cy="100" r="62" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="3"/>
  <g fill="#15171b">${holes}</g></g>
  <circle cx="100" cy="100" r="29" fill="url(#hubg)" stroke="#5c6068" stroke-width="2"/>
  <path d="M84 114V100l8 5v-5l8 5v-5l8 5V88h5v26Z" fill="#f4f5f7"/><rect x="88" y="107" width="4" height="4" fill="#15171b"/><rect x="96" y="107" width="4" height="4" fill="#15171b"/><rect x="104" y="107" width="4" height="4" fill="#15171b"/>
  <g transform="rotate(${(p * 360).toFixed(1)} 100 100)"><g class="spin2"><path d="${gearPath(100, 8, 9, 17, 12)}" fill="url(#redg)" stroke="#ff6a6f" stroke-width="1" stroke-linejoin="round"/><circle cx="100" cy="8" r="5" fill="#15171b"/></g></g></svg>`;
}
const row = (i) => {
  const t = stOf(i.c), b = t.s === "A" ? (t.nota != null ? fmt(t.nota) : "✓") : SL[t.s];
  const meta = [i.c, i.t || null, i.y ? i.y + "º año" : null, i.p, i.pts ? fmt(i.pts) + " pts" : null].filter(Boolean).join(" · ");
  return `<button class="row" data-act="edit" data-c="${esc(i.c)}"><span class="dot ${t.s}"></span><span class="nm">${esc(i.n)}<small>${esc(meta)}${t.s === "A" && t.o ? " · " + esc(t.o) : ""}</small></span><span class="badge ${t.s}">${b}</span></button>`;
};
const bar = (p) => `<div class="bar"><i style="width:${Math.max(0, Math.min(1, p)) * 100}%"></i></div>`;

/* ---------- vistas ---------- */
function vInicio() {
  const k = stats();
  const pend = PLAN.mods.map((m, mi) => ({ m, items: OB.filter((i) => i.mod === mi && stOf(i.c).s !== "A") })).find((x) => x.items.length);
  const first = nombre().split(" ")[0];
  const showInstall = !standalone() && (installEvt || IOS) && !localStorage.getItem("miplan:noinstall");
  return `${showInstall ? `<div class="card banner"><img src="/icons/logo-96.png" alt=""><p><b>Instalá la app</b>Tenela en tu pantalla de inicio como cualquier app.</p><button class="btn" data-act="install" style="min-height:40px;padding:0 14px">Instalar</button><button class="x" data-act="noinstall" aria-label="Cerrar">×</button></div>` : ""}
  <button class="chip" data-act="go" data-v="perfil">${I("cap", 26, 1.6)}<span><small>${first ? "Hola, " + esc(first) : "Mi carrera"}</small><strong>${esc(PLAN.carrera)}</strong></span></button>
  <section class="card hero"><div><h1>Avance de carrera</h1><div class="big">${Math.round(k.pct * 100)}<small>%</small></div><p>${k.done ? `${fmt(k.done)} de ${k.total} materias` : "Cargá tus notas para ver tu avance"}</p><button class="btn" data-act="go" data-v="plan">Ver plan ${I("arr", 18, 2)}</button></div>${rotor(k.pct)}</section>
  <div class="tiles">
    <button class="card tile on" data-act="go" data-v="plan" data-f="A">${I("check", 30, 1.6)}<b>${k.aprob}</b><span>Aprobadas</span></button>
    <button class="card tile" data-act="go" data-v="plan" data-f="C">${I("book", 30, 1.6)}<b>${k.enCurso}</b><span>En curso</span></button>
    <button class="card tile" data-act="go" data-v="plan" data-f="P">${I("clock", 30, 1.6)}<b>${k.pend}</b><span>Pendientes</span></button>
  </div>
  <section class="card prog">
    <button class="pr" data-act="go" data-v="plan" data-f="all"><div><span>Materias obligatorias</span><b>${k.oblA} de ${OB.length}</b></div>${bar(k.oblA / OB.length)}</button>
    <button class="pr" data-act="go" data-v="ingles"><div><span>Inglés</span><b>${k.ingA} de ${ING.length}</b></div>${bar(k.ingA / ING.length)}</button>
    <button class="pr" data-act="go" data-v="optativas"><div><span>Optativas</span><b>${fmt(k.pts)} de ${k.req} pts</b></div>${bar(k.pts / k.req)}</button>
  </section>
  ${pend ? `<button class="card next" data-act="go" data-v="plan" data-f="all"><h3>${esc(pend.m.name)}</h3><span class="sub">${I("pin", 16)} Te falta${pend.items.length > 1 ? "n" : ""} ${pend.items.length} de este semestre</span><ul>${pend.items.slice(0, 5).map((i) => `<li>${esc(i.n)} <span style="color:var(--mute);font-size:12px">· ${SL[stOf(i.c).s]}</span></li>`).join("")}</ul><span class="arrow">${I("chev", 18, 2)}</span></button>` : `<div class="card next"><h3>¡Materias obligatorias completas!</h3></div>`}
  <div class="sec"><h2>Rendimiento</h2><a href="#estadisticas">Ver más</a></div>
  <div class="pills">
    <a class="card pill on" href="#estadisticas"><small>Promedio</small><b>${fmt(k.avg)}</b></a>
    <div class="card pill"><small>Mejor nota</small><b>${fmt(k.best)}</b></div>
    <div class="card pill"><small>Promoción</small><b>${k.prom}</b></div>
    <a class="card pill" href="#optativas"><small>Optativas</small><b>${k.optA}</b></a>
  </div>
  <button class="btn wide" data-act="pick">Registrar nota ${I("arr", 22, 2)}</button>`;
}

function vPlan() {
  const q = F.q.trim().toLowerCase();
  const fl = [["all", "Todas"], ["A", "Aprobadas"], ["C", "Cursando"], ["R", "Regulares"], ["P", "Pendientes"]];
  const ok = (i) => (F.s === "all" || stOf(i.c).s === F.s) && (!q || (i.n + " " + i.c).toLowerCase().includes(q));
  const blocks = PLAN.mods.map((m, mi) => {
    const all = OB.filter((i) => i.mod === mi), items = all.filter(ok);
    if (!items.length) return "";
    const a = all.filter((i) => stOf(i.c).s === "A").length, y = (all.find((i) => i.y) || {}).y;
    return `<section class="card mod"><div class="mh"><h3>${esc(m.name)}</h3><small>${y ? y + "º año · " : ""}${a}/${all.length}</small></div>${bar(a / all.length)}${items.map(row).join("")}</section>`;
  }).join("");
  return `<h1 class="ttl">Plan de estudios</h1><p class="lead">${esc(PLAN.carrera)} · ${esc(PLAN.plan)}. Tocá una materia para cargar su estado y tu nota.</p>
  <input class="search" id="q" type="search" placeholder="Buscar materia o código" value="${esc(F.q)}" autocomplete="off">
  <div class="filters">${fl.map(([k, l]) => `<button class="f${F.s === k ? " on" : ""}" data-act="filter" data-f="${k}">${l}</button>`).join("")}</div>
  ${blocks || `<div class="card empty">No hay materias con ese filtro.</div>`}
  <p class="note">Inglés y optativas tienen su propia sección.</p>`;
}

function vIngles() {
  const k = stats();
  return `<h1 class="ttl">Inglés</h1><p class="lead">Llevás ${k.ingA} de ${ING.length} niveles aprobados. Son anuales y no dependen del semestre.</p>
  ${bar(k.ingA / ING.length)}
  <section class="card mod" style="margin-top:14px">${ING.map(row).join("")}</section>`;
}

function vOpt() {
  const k = stats(), q = OQ.q.trim().toLowerCase();
  const tf = [["all", "Todas"], ["Materia", "Materias"], ["Taller", "Talleres"], ["Actividad Extracurricular", "Extracurriculares"]];
  const res = OPT.filter((i) => !isMine(i.c) && (OQ.t === "all" || i.t === OQ.t) && (!q || (i.n + " " + i.c).toLowerCase().includes(q)));
  const mine = mineItems(), falta = Math.max(0, k.req - k.pts);
  return `<h1 class="ttl">Optativas</h1><p class="lead">Cada optativa aprobada suma puntos. Necesitás ${k.req} pts para recibirte${falta ? `: te faltan ${fmt(falta)} pts (unas ${Math.ceil(falta / 25)} optativas).` : ". ¡Ya los tenés!"}</p>
  <div class="mh"><b style="font-size:22px">${fmt(k.pts)} <small style="font-size:14px;color:var(--mute)">de ${k.req} pts</small></b></div>
  <div class="bar" style="height:10px;margin-bottom:16px"><i style="width:${Math.min(1, k.pts / k.req) * 100}%"></i></div>
  <section class="card mod"><div class="mh"><h3>Mis optativas</h3><small>${mine.length} elegida${mine.length === 1 ? "" : "s"}</small></div>${mine.length ? mine.map(row).join("") : `<div class="empty">Todavía no elegiste optativas. Buscalas en el catálogo y tocá +.</div>`}</section>
  <div class="sec"><h2>Catálogo</h2><small style="color:var(--mute)">${res.length} disponibles</small></div>
  <input class="search" id="oq" type="search" placeholder="Buscar en ${OPT.length} optativas" value="${esc(OQ.q)}" autocomplete="off">
  <div class="filters">${tf.map(([v, l]) => `<button class="f${OQ.t === v ? " on" : ""}" data-act="otype" data-t="${esc(v)}">${l}</button>`).join("")}</div>
  <section class="card mod">${res.slice(0, 40).map((i) => `<div class="row"><span class="nm">${esc(i.n)}<small>${esc(i.c)} · ${esc(i.t)} · ${fmt(i.pts)} pts</small></span><button class="add" data-act="addopt" data-c="${esc(i.c)}" aria-label="Agregar ${esc(i.n)}">+</button></div>`).join("") || `<div class="empty">Sin resultados.</div>`}
  ${res.length > 40 ? `<p class="note">Mostrando 40 de ${res.length}. Buscá por nombre para encontrar el resto.</p>` : ""}</section>`;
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
  const lead = k.gr.length ? `Tu promedio es ${fmt(k.avg)} y la nota más frecuente es ${mode.n}.` : "Cuando cargues notas vas a ver acá tu rendimiento.";
  return `<a class="back" href="#inicio">${I("left", 18)} Inicio</a><h1 class="ttl">Estadísticas</h1><p class="lead">${lead}</p>
  <div class="kpis"><div class="card kpi"><small>Promedio general</small><b>${fmt(k.avg)}</b><span>${k.gr.length} notas</span></div>
  <div class="card kpi"><small>Avance</small><b>${Math.round(k.pct * 100)}%</b><span>${fmt(k.done)} de ${k.total} materias</span></div>
  <div class="card kpi"><small>Te faltan</small><b>${fmt(k.total - k.done)}</b><span>materias para recibirte</span></div>
  <div class="card kpi"><small>Promocionadas</small><b>${pr}</b><span>${Math.round((pr / tt) * 100)}% de las aprobadas</span></div></div>
  <section class="card chart"><h3>Distribución de notas</h3><p>Cantidad de materias aprobadas con cada nota</p>
  <div class="cols">${buck.map((b) => `<div class="col" data-tip="${b.l.length ? esc(b.l.map((g) => g.i.n).join(", ")) : "Ninguna"}">${b.l.length || ""}<i class="${b.l.length ? "" : "z"}" style="height:${(b.l.length / mx) * 130}px"></i></div>`).join("")}</div>
  <div class="xl">${buck.map((b) => `<span>${b.n === 4 ? "≤4" : b.n}</span>`).join("")}</div></section>
  <section class="card chart"><h3>Avance por año</h3><p>Obligatorias aprobadas y promedio de cada año</p>
  <div class="yr" style="color:var(--mute);font-size:12px;padding-top:0"><span></span><span></span><em style="color:inherit">Avance</em><em style="color:inherit">Prom.</em></div>
  ${years.map((r) => `<div class="yr" data-tip="${r.a} de ${r.t} materias aprobadas"><span>${r.y}º año</span>${bar(r.p)}<b>${Math.round(r.p * 100)}%</b><em>${fmt(r.avg)}</em></div>`).join("")}</section>
  <section class="card chart"><h3>Cómo aprobaste</h3><p>Promoción frente a examen final</p>
  <div class="split">${pr ? `<div style="flex:${pr};background:#e5242b" data-tip="${pr} por promoción">${pr}</div>` : ""}${ex ? `<div style="flex:${ex};background:#5b6069" data-tip="${ex} por examen">${ex}</div>` : ""}${ot ? `<div style="flex:${ot};background:#34373e" data-tip="${ot} sin forma cargada">${ot}</div>` : ""}</div>
  <div class="legend"><span><i style="background:#e5242b"></i>Promoción</span><span><i style="background:#5b6069"></i>Examen</span><span><i style="background:#34373e"></i>Otra / sin dato</span></div></section>`;
}

function vPerfil() {
  const n = nombre(), ini = (n || USER.email).split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const lg = DOC.perfil && DOC.perfil.legajo;
  return `<h1 class="ttl">Perfil</h1>
  <section class="card prof"><div class="av">${esc(ini)}</div><div><h3>${esc(n || "Sin nombre")}</h3><small>${esc(USER.email)}</small><small>${lg ? "Legajo " + esc(lg) + " · " : ""}${esc(PLAN.carrera)} · ${esc(PLAN.plan)}</small></div></section>
  <section class="card set">
    <button class="ln" data-act="editperfil"><span>Editar nombre y legajo</span>${I("chev", 18)}</button>
    <button class="ln" data-act="chpass"><span>Cambiar contraseña</span>${I("chev", 18)}</button>
    ${standalone() ? "" : `<button class="ln" data-act="install"><span>Instalar la app<small>Agregala a la pantalla de inicio del celular</small></span>${I("chev", 18)}</button>`}
  </section>
  <section class="card set">
    <button class="ln" data-act="syncnow"><span>Sincronizar ahora<small>Tu progreso se guarda en tu cuenta y se ve igual en todos tus dispositivos.</small></span>${I("chev", 18)}</button>
    <button class="ln" data-act="copy"><span>Copiar mis datos (JSON)</span>${I("chev", 18)}</button>
    <button class="ln red" data-act="wipe" id="wipe"><span>Borrar todas mis notas</span></button>
  </section>
  <button class="btn ghost full" data-act="logout">Cerrar sesión</button>
  <p class="note">Mi Plan de Estudios · ${esc(PLAN.carrera)} ${esc(PLAN.plan)}</p>`;
}

const VIEWS = { inicio: [vInicio, "home", "Inicio"], plan: [vPlan, "plan", "Plan"], ingles: [vIngles, "lang", "Inglés"], optativas: [vOpt, "opt", "Optativas"], perfil: [vPerfil, "user", "Perfil"] };
const SUB = { estadisticas: [vStats, "inicio"] };

function render(keepFocus) {
  if (!USER) return;
  document.body.classList.add("authed");
  const fid = keepFocus && document.activeElement && document.activeElement.id;
  const pos = fid && document.activeElement.selectionStart;
  const fn = VIEWS[view] ? VIEWS[view][0] : SUB[view][0];
  $("#view").innerHTML = fn();
  const navOn = VIEWS[view] ? view : SUB[view][1];
  $("#nav").innerHTML = Object.entries(VIEWS).map(([k, v]) => `<a href="#${k}" class="${k === navOn ? "on" : ""}" ${k === navOn ? 'aria-current="page"' : ""}>${I(v[1], 24, 1.7)}${v[2]}</a>`).join("");
  if (fid) { const el = document.getElementById(fid); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch { /* no aplica */ } } }
}
function route() {
  if (!USER) return;
  const h = location.hash.slice(1);
  view = VIEWS[h] || SUB[h] ? h : "inicio";
  closeSheet(); render(); window.scrollTo(0, 0);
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
  $("#view").innerHTML = `<div class="auth"><div class="brand"><img src="/icons/icon-192.png" alt="Logo"><h1>Mi Plan de Estudios</h1><p>${esc(PLAN.carrera)} · ${esc(PLAN.plan)}</p></div>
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
  loadLocal();
  if (fullName && !(DOC.perfil && DOC.perfil.nombre)) { const e = { nombre: fullName, legajo: "", t: Date.now() }; DOC.perfil = e; PENDING.perfil = e; saveLocal(); }
  if (location.hash === "") history.replaceState(null, "", "#inicio");
  route(); setSync(hasPending() ? "pend" : "sync"); pull(); flush();
}

/* ---------- hojas (edición, selector, perfil) ---------- */
const ov = $("#ov"), sh = $("#sheet");
function openSheet(html) { $("#toast").classList.remove("show"); sh.innerHTML = '<div class="grab"></div>' + html; ov.classList.add("open"); sh.scrollTop = 0; }
function closeSheet() { ov.classList.remove("open"); E = null; }
function openEdit(c) {
  const t = stOf(c);
  E = { c, s: t.s, nota: t.nota ?? "", o: t.o || "", f: t.f || "" };
  drawEdit();
}
function drawEdit() {
  const i = BY[E.c];
  const where = i.kind === "op" ? "Optativa · " + esc(i.t) + " · " + fmt(i.pts) + " pts" : i.kind === "in" ? "Inglés" : esc(PLAN.mods[i.mod].name);
  openSheet(`<h3>${esc(i.n)}</h3><div class="code">${esc(i.c)} · ${where}</div>
  <span class="lbl">Estado</span><div class="seg">${["P", "C", "R", "A"].map((s) => `<button data-act="es" data-s="${s}" class="${E.s === s ? "on" : ""}">${SL[s]}</button>`).join("")}</div>
  ${E.s === "A" || E.s === "R" ? `<span class="lbl">${E.s === "A" ? "Nota final" : "Nota de cursado (opcional)"}</span><div class="nchips">${[4, 5, 6, 7, 8, 9, 10].map((n) => `<button data-act="en" data-n="${n}" class="${+E.nota === n ? "on" : ""}">${n}</button>`).join("")}</div>
  <div class="two" style="margin-top:4px"><div><label class="lbl" for="en">Nota exacta</label><input class="inp" id="en" type="number" min="1" max="10" step="0.01" inputmode="decimal" value="${esc(E.nota)}"></div>
  <div><label class="lbl" for="ef">Fecha</label><input class="inp" id="ef" type="date" value="${esc(E.f)}"></div></div>` : ""}
  ${E.s === "A" ? `<label class="lbl" for="eo">Forma de aprobación</label><select class="inp" id="eo">${["Examen", "Promoción", "Equivalencia", ""].map((o) => `<option value="${o}" ${E.o === o ? "selected" : ""}>${o || "Sin especificar"}</option>`).join("")}</select>` : ""}
  <div class="err" id="eerr"></div>
  <div class="sbtn"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="esave">Guardar</button></div>
  ${i.kind === "op" ? `<button class="danger" data-act="rmopt">Quitar de mis optativas</button>` : ""}`);
}
function readForm() {
  const n = $("#en"), f = $("#ef"), o = $("#eo");
  if (n) E.nota = n.value;
  if (f) E.f = f.value;
  if (o) E.o = o.value;
}
function saveEdit() {
  readForm();
  const n = E.nota === "" ? null : +E.nota, err = $("#eerr");
  if (E.s === "A" && (n == null || Number.isNaN(n) || n < 1 || n > 10)) { err.textContent = "Cargá una nota entre 1 y 10 para marcarla como aprobada."; return; }
  if (n != null && (Number.isNaN(n) || n < 1 || n > 10)) { err.textContent = "La nota debe estar entre 1 y 10."; return; }
  const c = E.c, i = BY[c];
  const v = { s: E.s, nota: E.s === "A" || E.s === "R" ? n : null, o: E.s === "A" ? E.o : "", f: E.s === "A" || E.s === "R" ? E.f : "" };
  closeSheet();
  const entry = v.s === "P" && i.kind !== "op" ? { del: true } : v;
  setItem(c, entry, `${i.n}: ${SL[v.s].toLowerCase()}${v.s === "A" ? " con " + fmt(v.nota) : ""}`);
}
function openPick() {
  const list = OB.concat(ING, mineItems()).filter((i) => stOf(i.c).s !== "A");
  const draw = (q) => list.filter((i) => !q || i.n.toLowerCase().includes(q)).map(row).join("") || `<div class="empty">Nada pendiente con ese nombre.</div>`;
  openSheet(`<h3>Registrar nota</h3><div class="code">Elegí la materia que aprobaste o empezaste a cursar</div><input class="search" id="pq" type="search" placeholder="Buscar materia" autocomplete="off" style="margin-top:8px"><div id="pl">${draw("")}</div>`);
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
  const { code, prev } = LAST;
  setItem(code, prev ? { ...prev } : { del: true }, "Cambio deshecho", false);
  $("#toast").classList.remove("show");
};

/* ---------- eventos ---------- */
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-act]");
  if (!b) { if (e.target === ov) closeSheet(); return; }
  const a = b.dataset.act;
  if (a === "go") { if (b.dataset.f) F.s = b.dataset.f; if (location.hash === "#" + b.dataset.v) render(); else location.hash = "#" + b.dataset.v; }
  else if (a === "filter") { F.s = b.dataset.f; render(); }
  else if (a === "otype") { OQ.t = b.dataset.t; render(); }
  else if (a === "edit") openEdit(b.dataset.c);
  else if (a === "pick") openPick();
  else if (a === "close") closeSheet();
  else if (a === "es") { readForm(); E.s = b.dataset.s; if (E.s === "A" && !E.o) E.o = "Examen"; drawEdit(); }
  else if (a === "en") { readForm(); E.nota = b.dataset.n; drawEdit(); }
  else if (a === "esave") saveEdit();
  else if (a === "rmopt") { const c = E.c; closeSheet(); setItem(c, { del: true }, "Optativa quitada"); }
  else if (a === "addopt") setItem(b.dataset.c, { s: "P", nota: null, o: "", f: "" }, "Agregada a mis optativas");
  else if (a === "amode") { AUTH.mode = b.dataset.m; AUTH.err = ""; AUTH.msg = ""; renderAuth(); }
  else if (a === "showpw") { const i = document.getElementById(b.dataset.for); i.type = i.type === "password" ? "text" : "password"; b.textContent = i.type === "password" ? "Ver" : "Ocultar"; }
  else if (a === "syncnow") { if (USER) { await flush(); await pull(); } }
  else if (a === "editperfil") openPerfil();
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
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.querySelector("span").textContent = "¿Seguro? Tocá otra vez para borrar todo"; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.querySelector("span").textContent = "Borrar todas mis notas"; } }, 4000); return; }
    const now = Date.now();
    for (const c of Object.keys(DOC.items)) { const e2 = { del: true, t: now }; DOC.items[c] = e2; PENDING.items[c] = e2; }
    saveLocal(); render(); toast("Se borraron tus notas"); flush();
  }
  else if (a === "logout") {
    try { await logout(); } catch { /* igual salimos */ }
    USER = null; AUTH.mode = "login"; AUTH.msg = "Cerraste sesión."; renderAuth();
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
document.addEventListener("input", (e) => {
  if (e.target.id === "q") { F.q = e.target.value; render(true); }
  else if (e.target.id === "oq") { OQ.q = e.target.value; render(true); }
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && ov.classList.contains("open")) closeSheet(); });
addEventListener("hashchange", route);
addEventListener("online", () => { flush(); pull(); });
addEventListener("offline", () => setSync("off"));
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { flush(); pull(); } });
setInterval(() => { if (USER && document.visibilityState === "visible" && !$("#ov").classList.contains("open")) pull(); }, 60000);
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; if (USER) render(true); });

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
async function start() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  try {
    PLAN = await (await fetch("/plan.json")).json();
  } catch {
    $("#view").innerHTML = `<div class="loading">No se pudo cargar el plan. Revisá tu conexión y recargá.</div>`;
    return;
  }
  OB = PLAN.mods.flatMap((m, mi) => m.items.map((i) => ({ ...i, mod: mi, kind: "ob" })));
  ING = PLAN.ing.map((i) => ({ ...i, kind: "in" }));
  OPT = PLAN.opts.map((i) => ({ ...i, kind: "op" }));
  for (const i of OB.concat(ING, OPT)) BY[i.c] = i;

  onAuthChange((ev) => { if (ev === "logout" && USER) { USER = null; AUTH.mode = "login"; renderAuth(); } });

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
