// API del progreso de cada usuario: GET lee, POST fusiona cambios, DELETE borra.
// Cada usuario solo puede leer y escribir su propio documento (clave = id de Netlify Identity).
import { getStore } from "@netlify/blobs";
import { getUser, refreshSession, verifyRequestOrigin } from "@netlify/identity";

// Códigos: Plan 110 (2004) usa los del SIU (5 dígitos); Plan 2023 usa "23-NN" (Nº de espacio en la Ord. 7/2023-CD).
const CODE = /^(\d{5}|23-\d{2})$/;
const PLANS = new Set(["2004", "2023"]);
const STATES = new Set(["P", "C", "R", "A"]);
const json = (body, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
const empty = () => ({ items: {}, perfil: {}, ev: {}, pp: {}, pd: {}, updated: 0 });

function cleanEntry(e) {
  if (!e || typeof e !== "object") return null;
  const t = Number(e.t);
  if (!Number.isFinite(t) || t <= 0) return null;
  if (e.del) return { del: true, t };
  if (!STATES.has(e.s)) return null;
  let nota = e.nota == null || e.nota === "" ? null : Number(e.nota);
  if (nota != null && (!Number.isFinite(nota) || nota < 1 || nota > 10)) return null;
  // Aprobada sin nota solo por equivalencia (se muestra como "A" y no entra en el promedio).
  if (e.s === "A" && nota == null && e.o !== "Equivalencia") return null;
  if (e.s === "P" || e.s === "C") nota = null;
  const out = { s: e.s, nota, o: str(e.o, 20), f: str(e.f, 10), t };
  // Nombre de la optativa/electiva que cursó (Plan 2023).
  const on = str(e.on, 80).trim();
  if (on) out.on = on;
  // Próximo examen (agenda): fecha AAAA-MM-DD y tipo.
  if (e.px && typeof e.px === "object" && /^\d{4}-\d{2}-\d{2}$/.test(e.px.f || "")) out.px = { f: e.px.f, k: str(e.px.k, 15) };
  return out;
}

// Agenda: parciales, finales y entregas, con su plan de estudio (tareas con fecha).
const EVID = /^[a-z0-9-]{4,40}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const HOUR = /^([01]\d|2[0-3]):[0-5]\d$/;
const KINDS = new Set(["Parcial", "Recuperatorio", "Final", "Entrega", "TP", "Coloquio", "Otro"]);
const MAX_EV = 300;
function cleanEv(e) {
  if (!e || typeof e !== "object") return null;
  const t = Number(e.t);
  if (!Number.isFinite(t) || t <= 0) return null;
  if (e.del) return { del: true, t };
  if (!DATE.test(e.f || "")) return null;
  const out = { k: KINDS.has(e.k) ? e.k : "Otro", f: e.f, t };
  if (typeof e.c === "string" && CODE.test(e.c)) out.c = e.c;
  const on = str(e.on, 80).trim();
  if (on && !out.c) out.on = on;
  const n = str(e.n, 60).trim();
  if (n) out.n = n;
  if (HOUR.test(e.h || "")) out.h = e.h;
  const nt = str(e.nt, 400).trim();
  if (nt) out.nt = nt;
  if (e.ok === true) out.ok = true;
  if (Array.isArray(e.ts)) {
    const ts = e.ts.slice(0, 60)
      .map((x) => (x && typeof x === "object" ? { i: str(x.i, 12), x: str(x.x, 120).trim(), d: DATE.test(x.d || "") ? x.d : "", ok: x.ok === true } : null))
      .filter((x) => x && x.i && x.x);
    if (ts.length) out.ts = ts;
  }
  return out;
}

// Planificador: materias a preparar (pp) y días pintados con su tipo, tareas y notas (pd).
const PPID = /^p[a-z0-9]{4,16}$/;
const PDID = /^d-[a-z0-9]{1,17}-\d{8}$/;
const DTYPES = new Set(["es", "pr", "tp", "re", "ev", "ex", "de"]);
const PKINDS = new Set(["Final", "Parcial", "Recuperatorio", "Coloquio", "Otro"]);
const int = (v, lo, hi, def) => { const n = Number(v); return Number.isInteger(n) && n >= lo && n <= hi ? n : def; };
function cleanPp(e) {
  if (!e || typeof e !== "object") return null;
  const t = Number(e.t);
  if (!Number.isFinite(t) || t <= 0) return null;
  if (e.del) return { del: true, t };
  const n = str(e.n, 60).trim();
  if (!n) return null;
  const out = { n, ab: str(e.ab, 4).trim() || n.slice(0, 3).toUpperCase(), col: int(e.col, 0, 9, 0), k: PKINDS.has(e.k) ? e.k : "Final", t };
  if (typeof e.c === "string" && CODE.test(e.c)) out.c = e.c;
  // Pública: la ven los seguidores (Compañeros).
  if (e.pub === true) out.pub = true;
  // Seguidores a los que se les oculta (por defecto la ven todos).
  if (Array.isArray(e.hid)) {
    const hid = [...new Set(e.hid.filter((x) => typeof x === "string" && /^[A-Za-z0-9-]{2,64}$/.test(x)))].slice(0, 500);
    if (hid.length) out.hid = hid;
  }
  const cr = Number(e.cr);
  if (Number.isFinite(cr) && cr > 0) out.cr = cr;
  if (Array.isArray(e.tm)) {
    const tm = e.tm.slice(0, 80)
      .map((x) => (x && typeof x === "object" ? { i: str(x.i, 12), x: str(x.x, 80).trim(), b: int(x.b, 0, 15, 0) } : null))
      .filter((x) => x && x.i && x.x);
    if (tm.length) out.tm = tm;
  }
  return out;
}
function cleanPd(e) {
  if (!e || typeof e !== "object") return null;
  const t = Number(e.t);
  if (!Number.isFinite(t) || t <= 0) return null;
  if (e.del) return { del: true, t };
  if (!DATE.test(e.f || "") || !DTYPES.has(e.k)) return null;
  const out = { f: e.f, k: e.k, p: typeof e.p === "string" && PPID.test(e.p) ? e.p : "", t };
  const nt = str(e.nt, 400).trim();
  if (nt) out.nt = nt;
  if (Array.isArray(e.ts)) {
    const ts = e.ts.slice(0, 40).map((x) => {
      if (!x || typeof x !== "object") return null;
      const o = { i: str(x.i, 12), x: str(x.x, 120).trim(), ok: x.ok === true };
      if (x.a === true) o.a = true;
      const tp = str(x.tp, 12);
      if (tp) { o.tp = tp; o.st = int(x.st, 0, 3, 0); }
      if (o.ok && DATE.test(x.dn || "")) o.dn = x.dn;
      return o;
    }).filter((x) => x && x.i && x.x);
    if (ts.length) out.ts = ts;
  }
  return out;
}
// Fusiona una colección (gana la entrada más nueva). Si se acumulan demasiadas, primero se descartan los borrados más viejos.
function merge(doc, body, coll, idRe, clean, maxChanges, maxStored) {
  doc[coll] = doc[coll] && typeof doc[coll] === "object" ? doc[coll] : {};
  const inc = body && typeof body[coll] === "object" && body[coll] ? body[coll] : {};
  const ids = Object.keys(inc);
  if (ids.length > maxChanges) return "Demasiados cambios.";
  for (const id of ids) {
    if (!idRe.test(id)) continue;
    const e = clean(inc[id]);
    if (!e) continue;
    const cur = doc[coll][id];
    if (!cur || e.t >= cur.t) doc[coll][id] = e;
  }
  const C = doc[coll];
  if (Object.keys(C).length > maxStored) {
    const old = Object.entries(C).filter(([, e]) => e.del).sort((a, b) => a[1].t - b[1].t);
    while (Object.keys(C).length > maxStored && old.length) delete C[old.shift()[0]];
    if (Object.keys(C).length > maxStored) return "Llegaste al máximo de datos guardados.";
  }
  return "";
}

export default async (req) => {
  try { await refreshSession(); } catch { /* el token sigue sirviendo si no venció */ }
  const user = await getUser();
  if (!user) return json({ error: "Tenés que iniciar sesión." }, 401);

  if (req.method !== "GET") {
    try { verifyRequestOrigin(req); } catch { return json({ error: "Origen no permitido." }, 403); }
  }

  const store = getStore({ name: "progreso", consistency: "strong" });
  const key = `u/${user.id}`;

  if (req.method === "GET") {
    return json((await store.get(key, { type: "json" })) || empty());
  }

  if (req.method === "DELETE") {
    // Borra las notas pero conserva el perfil (y con él, el plan elegido).
    const doc = (await store.get(key, { type: "json" })) || empty();
    const out = { ...empty(), perfil: doc.perfil || {}, updated: Date.now() };
    await store.setJSON(key, out);
    return json(out);
  }

  if (req.method === "POST") {
    if (!(req.headers.get("content-type") || "").includes("application/json")) {
      return json({ error: "Formato inválido." }, 415);
    }
    let body;
    try { body = await req.json(); } catch { return json({ error: "JSON inválido." }, 400); }
    const doc = (await store.get(key, { type: "json" })) || empty();
    const items = body && typeof body.items === "object" && body.items ? body.items : {};
    const codes = Object.keys(items);
    if (codes.length > 800) return json({ error: "Demasiados cambios." }, 413);
    for (const c of codes) {
      if (!CODE.test(c)) continue;
      const e = cleanEntry(items[c]);
      if (!e) continue;
      const cur = doc.items[c];
      if (!cur || e.t >= cur.t) doc.items[c] = e;
    }
    for (const [coll, re, fn, mc, ms] of [["ev", EVID, cleanEv, 400, MAX_EV], ["pp", PPID, cleanPp, 200, 150], ["pd", PDID, cleanPd, 3000, 4000]]) {
      const err = merge(doc, body, coll, re, fn, mc, ms);
      if (err) return json({ error: err }, 413);
    }
    const p = body && body.perfil;
    // El plan de estudios se elige una sola vez: si ya hay uno guardado, no se cambia.
    const locked = doc.perfil.plan;
    const plan = locked || (p && PLANS.has(p.plan) ? p.plan : undefined);
    if (p && typeof p === "object" && Number(p.t) >= (doc.perfil.t || 0)) {
      doc.perfil = { nombre: str(p.nombre, 80), legajo: str(p.legajo, 20), t: Number(p.t) };
    }
    if (plan) doc.perfil.plan = plan;
    if (Object.keys(doc.items).length > 1200) return json({ error: "Demasiados datos." }, 413);
    doc.updated = Date.now();
    await store.setJSON(key, doc);
    return json(doc);
  }

  return json({ error: "Método no permitido." }, 405);
};

export const config = { path: "/api/progreso" };
