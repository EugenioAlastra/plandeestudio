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
const empty = () => ({ items: {}, perfil: {}, ev: {}, updated: 0 });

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
    doc.ev = doc.ev && typeof doc.ev === "object" ? doc.ev : {};
    const evs = body && typeof body.ev === "object" && body.ev ? body.ev : {};
    const ids = Object.keys(evs);
    if (ids.length > 400) return json({ error: "Demasiados cambios." }, 413);
    for (const id of ids) {
      if (!EVID.test(id)) continue;
      const e = cleanEv(evs[id]);
      if (!e) continue;
      const cur = doc.ev[id];
      if (!cur || e.t >= cur.t) doc.ev[id] = e;
    }
    // Si se acumulan demasiados, primero se descartan los borrados más viejos.
    if (Object.keys(doc.ev).length > MAX_EV) {
      const old = Object.entries(doc.ev).filter(([, e]) => e.del).sort((a, b) => a[1].t - b[1].t);
      while (Object.keys(doc.ev).length > MAX_EV && old.length) delete doc.ev[old.shift()[0]];
      if (Object.keys(doc.ev).length > MAX_EV) return json({ error: "Demasiadas fechas agendadas." }, 413);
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
