// Compañeros: perfiles, seguidores (como Instagram: cada cuenta acepta a quién la sigue),
// invitaciones por link, búsqueda por nombre, fotos de perfil y notificaciones.
// Los seguidores ven solo las planificaciones que el dueño marcó como públicas.
import { getStore } from "@netlify/blobs";
import { getUser, refreshSession, verifyRequestOrigin } from "@netlify/identity";

const json = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const UID = /^[A-Za-z0-9-]{2,64}$/;
const INV = /^[a-z0-9]{8}$/;
const MAXL = 2000; // seguidores / seguidos / solicitudes por cuenta
const MAXN = 80; // notificaciones guardadas
const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const rnd = (n) => { const a = "abcdefghijkmnpqrstuvwxyz23456789"; let s = ""; const b = crypto.getRandomValues(new Uint8Array(n)); for (const x of b) s += a[x % a.length]; return s; };

const S = () => getStore({ name: "social", consistency: "strong" });
const P = () => getStore({ name: "progreso", consistency: "strong" });
const get = async (st, k, def) => (await st.get(k, { type: "json" })) || def;
const relOf = async (st, u) => { const r = await get(st, `rel/${u}`, {}); return { fr: r.fr || [], fg: r.fg || [], ri: r.ri || [], ro: r.ro || [] }; };
const add = (l, u) => { if (!l.includes(u)) l.unshift(u); if (l.length > MAXL) l.length = MAXL; };
const rm = (l, u) => { const i = l.indexOf(u); if (i >= 0) l.splice(i, 1); };

// Datos mínimos para mostrar a una persona en listas.
async function card(st, u) {
  const p = await get(st, `pf/${u}`, null);
  return p ? { u, n: p.n || "Sin nombre", c: p.c || "", ph: p.ph || 0 } : { u, n: "Usuario", c: "", ph: 0 };
}
const cards = (st, ids) => Promise.all(ids.map((u) => card(st, u)));

async function notify(st, to, k, from) {
  const d = await get(st, `nt/${to}`, { l: [], seen: 0 });
  d.l = (d.l || []).filter((x) => !(x.k === k && x.u === from));
  d.l.unshift({ i: rnd(6), k, u: from, t: Date.now() });
  if (d.l.length > MAXN) d.l.length = MAXN;
  await st.setJSON(`nt/${to}`, d);
}
async function unnotify(st, to, k, from) {
  const d = await get(st, `nt/${to}`, null);
  if (!d) return;
  const l = (d.l || []).filter((x) => !(x.k === k && x.u === from));
  if (l.length !== d.l.length) { d.l = l; await st.setJSON(`nt/${to}`, d); }
}
// Índice para buscar por nombre: { id: nombre }.
async function indexSet(st, u, n) {
  const idx = await get(st, "idx", {});
  if (idx[u] === n) return;
  if (n) idx[u] = n; else delete idx[u];
  await st.setJSON("idx", idx);
}
// Suma al buscador a todos los que tienen cuenta, aunque todavía no hayan abierto Compañeros
// (se toma el nombre de su perfil guardado). Se repasa como mucho cada 10 minutos.
const PLAN_TXT = { 2004: "Plan 110", 2023: "Plan 2023" };
async function fillIndex(st) {
  const meta = await get(st, "idxm", { t: 0 });
  if (Date.now() - meta.t < 10 * 60 * 1000) return;
  await st.setJSON("idxm", { t: Date.now() });
  const ps = P(), { blobs } = await ps.list({ prefix: "u/" });
  const idx = await get(st, "idx", {});
  let ch = false;
  await Promise.all(blobs.map(async ({ key }) => {
    const id = key.slice(2);
    if (!UID.test(id)) return;
    const pf = await get(st, `pf/${id}`, null);
    if (pf && pf.n) { if (idx[id] !== pf.n) { idx[id] = pf.n; ch = true; } return; }
    const d = await get(ps, key, null), pr = (d && d.perfil) || {};
    const n = str(pr.nombre, 80).trim();
    if (!n) return;
    await st.setJSON(`pf/${id}`, { ...(pf || {}), n, c: PLAN_TXT[pr.plan] ? `Ingeniería Industrial · ${PLAN_TXT[pr.plan]}` : "" });
    idx[id] = n; ch = true;
  }));
  if (ch) await st.setJSON("idx", idx);
}
// Relación de "yo" con "u": sigo, pedí seguir, me sigue, me pidió seguir.
const stateOf = (r, u) => ({ fg: r.fg.includes(u), ro: r.ro.includes(u), fr: r.fr.includes(u), ri: r.ri.includes(u) });

// Planificaciones públicas de una persona (con sus días, tareas y notas) que puede ver "viewer":
// las públicas, menos las que el dueño le ocultó a ese seguidor.
async function publicPlans(u, viewer) {
  const d = await get(P(), `u/${u}`, null);
  const pp = {}, pd = {};
  if (!d) return { pp, pd };
  for (const [id, p] of Object.entries(d.pp || {})) {
    if (!p || p.del || !p.pub || (viewer !== u && (p.hid || []).includes(viewer))) continue;
    const { hid, ...rest } = p;
    pp[id] = viewer === u && hid ? { ...rest, hid } : rest;
  }
  for (const [id, e] of Object.entries(d.pd || {})) if (e && !e.del && (pp[e.p] || (!e.p && e.k === "de"))) pd[id] = e;
  return { pp, pd };
}

// Huella del correo (no se guarda el correo): sirve para no mostrarte tus otras cuentas en el buscador.
async function ehash(email) {
  const e = String(email || "").trim().toLowerCase();
  if (!e) return "";
  const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(e)));
  return [...b.slice(0, 12)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
async function markEmail(st, u, user) {
  const eh = await ehash(user.email);
  if (!eh) return "";
  const idxe = await get(st, "idxe", {});
  if (idxe[u] !== eh) { idxe[u] = eh; await st.setJSON("idxe", idxe); }
  return eh;
}
async function me(st, u, user) {
  try { await markEmail(st, u, user); } catch { /* no impide cargar Compañeros */ }
  const [pf, r, nt] = await Promise.all([get(st, `pf/${u}`, null), relOf(st, u), get(st, `nt/${u}`, { l: [], seen: 0 })]);
  const ids = [...new Set([...(nt.l || []).map((x) => x.u)])];
  const [fr, fg, ri, ros, who] = await Promise.all([cards(st, r.fr), cards(st, r.fg), cards(st, r.ri), cards(st, r.ro), cards(st, ids)]);
  const W = Object.fromEntries(who.map((x) => [x.u, x]));
  return {
    me: { u, n: (pf && pf.n) || "", c: (pf && pf.c) || "", ph: (pf && pf.ph) || 0, inv: (pf && pf.inv) || "", email: user.email || "" },
    fr, fg, ri, ro: r.ro, ros,
    nt: (nt.l || []).map((x) => ({ ...x, who: W[x.u] })), seen: nt.seen || 0,
  };
}

export default async (req) => {
  try { await refreshSession(); } catch { /* el token sigue sirviendo si no venció */ }
  const user = await getUser();
  if (!user) return json({ error: "Tenés que iniciar sesión." }, 401);
  const u = user.id, st = S(), url = new URL(req.url), q = url.searchParams;

  if (req.method === "GET") {
    const op = q.get("op") || "me";
    if (op === "me") return json(await me(st, u, user));
    if (op === "foto") {
      const t = q.get("u");
      if (!UID.test(t || "")) return new Response("", { status: 404 });
      const ph = await st.get(`ph/${t}`, { type: "json" });
      if (!ph || !ph.d) return new Response("", { status: 404 });
      const bin = Uint8Array.from(atob(ph.d), (c) => c.charCodeAt(0));
      return new Response(bin, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=604800" } });
    }
    if (op === "buscar") {
      const s = norm(q.get("q")).slice(0, 60);
      if (s.length < 2) return json({ l: [] });
      const words = s.split(" ");
      try { await fillIndex(st); } catch { /* se busca con lo que ya está en el índice */ }
      const [idx, idxe, eh] = await Promise.all([get(st, "idx", {}), get(st, "idxe", {}), markEmail(st, u, user).catch(() => "")]);
      const mine = (id) => id === u || (eh && idxe[id] === eh);
      const hits = Object.entries(idx).filter(([id, n]) => !mine(id) && words.every((w) => norm(n).includes(w)))
        .map(([id, n]) => ({ id, rank: norm(n).startsWith(s) ? 0 : norm(n).split(" ").some((w) => w.startsWith(words[0])) ? 1 : 2, n }))
        .sort((a, b) => a.rank - b.rank || a.n.localeCompare(b.n)).slice(0, 25);
      const r = await relOf(st, u);
      const l = await cards(st, hits.map((h) => h.id));
      return json({ l: l.map((x) => ({ ...x, st: stateOf(r, x.u) })) });
    }
    if (op === "perfil") {
      const t = q.get("u");
      if (!UID.test(t || "")) return json({ error: "Usuario inválido." }, 400);
      const [c, r, rt] = await Promise.all([card(st, t), relOf(st, u), relOf(st, t)]);
      const s = stateOf(r, t), can = t === u || s.fg;
      const pl = await publicPlans(t, u);
      const out = { ...c, st: s, self: t === u, nfr: rt.fr.length, nfg: rt.fg.length, npub: Object.keys(pl.pp).length, can };
      if (can) { out.pp = pl.pp; out.pd = pl.pd; }
      return json(out);
    }
    if (op === "inv") {
      const c = q.get("c");
      if (!INV.test(c || "")) return json({ error: "Invitación inválida." }, 404);
      const owner = await st.get(`inv/${c}`, { type: "json" });
      if (!owner || !owner.u) return json({ error: "Esta invitación ya no es válida." }, 404);
      return json(await card(st, owner.u));
    }
    return json({ error: "Operación desconocida." }, 400);
  }

  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);
  try { verifyRequestOrigin(req); } catch { return json({ error: "Origen no permitido." }, 403); }
  let b;
  try { b = await req.json(); } catch { return json({ error: "JSON inválido." }, 400); }
  const op = b && b.op;

  // Perfil visible para los demás: nombre, carrera y foto.
  if (op === "perfil") {
    const pf = await get(st, `pf/${u}`, {});
    const n = str(b.n, 80).trim();
    pf.n = n; pf.c = str(b.c, 80).trim();
    if (!pf.inv) { pf.inv = rnd(8); await st.setJSON(`inv/${pf.inv}`, { u }); }
    await st.setJSON(`pf/${u}`, pf);
    await indexSet(st, u, n);
    return json(await me(st, u, user));
  }
  if (op === "foto") {
    const pf = await get(st, `pf/${u}`, {});
    if (b.del) { await st.delete(`ph/${u}`); pf.ph = 0; }
    else {
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(str(b.d, 200000));
      if (!m || m[1].length > 140000) return json({ error: "La foto es muy grande." }, 413);
      await st.setJSON(`ph/${u}`, { d: m[1] });
      pf.ph = Date.now();
    }
    await st.setJSON(`pf/${u}`, pf);
    return json(await me(st, u, user));
  }
  if (op === "nuevoinv") {
    const pf = await get(st, `pf/${u}`, {});
    if (pf.inv) await st.delete(`inv/${pf.inv}`);
    pf.inv = rnd(8);
    await st.setJSON(`inv/${pf.inv}`, { u });
    await st.setJSON(`pf/${u}`, pf);
    return json(await me(st, u, user));
  }
  if (op === "leidas") {
    const d = await get(st, `nt/${u}`, { l: [], seen: 0 });
    d.seen = Date.now();
    await st.setJSON(`nt/${u}`, d);
    return json({ seen: d.seen });
  }
  // Seguir con el link de invitación: queda aceptado directo (la invitación ya es un sí).
  if (op === "unirse") {
    if (!INV.test(b.c || "")) return json({ error: "Invitación inválida." }, 404);
    const owner = await st.get(`inv/${b.c}`, { type: "json" });
    if (!owner || !owner.u) return json({ error: "Esta invitación ya no es válida. Pedile un link nuevo." }, 404);
    const t = owner.u;
    if (t === u) return json({ error: "Es tu propio link de invitación.", self: true }, 400);
    const [r, rt] = await Promise.all([relOf(st, u), relOf(st, t)]);
    const already = r.fg.includes(t);
    add(r.fg, t); rm(r.ro, t); add(rt.fr, u); rm(rt.ri, u);
    await Promise.all([st.setJSON(`rel/${u}`, r), st.setJSON(`rel/${t}`, rt)]);
    if (!already) { await unnotify(st, t, "sol", u); await notify(st, t, "inv", u); }
    return json({ u: t, already });
  }

  const t = str(b.u, 64);
  if (!UID.test(t) || t === u) return json({ error: "Usuario inválido." }, 400);
  const [r, rt] = await Promise.all([relOf(st, u), relOf(st, t)]);
  const save = () => Promise.all([st.setJSON(`rel/${u}`, r), st.setJSON(`rel/${t}`, rt)]);

  if (op === "seguir") { // manda la solicitud
    if (!(await st.get(`pf/${t}`, { type: "json" }))) return json({ error: "No existe ese usuario." }, 404);
    if (r.fg.includes(t)) return json({ ok: true, st: stateOf(r, t) });
    add(r.ro, t); add(rt.ri, u);
    await save();
    await notify(st, t, "sol", u);
    return json({ ok: true, st: stateOf(r, t) });
  }
  if (op === "cancelar") { // retira la solicitud
    rm(r.ro, t); rm(rt.ri, u);
    await save(); await unnotify(st, t, "sol", u);
    return json({ ok: true, st: stateOf(r, t) });
  }
  if (op === "dejar") { // deja de seguir
    rm(r.fg, t); rm(rt.fr, u); rm(r.ro, t); rm(rt.ri, u);
    await save();
    return json({ ok: true, st: stateOf(r, t) });
  }
  if (op === "aceptar") { // t me pidió seguirme
    if (!r.ri.includes(t)) return json({ ok: true, st: stateOf(r, t) });
    rm(r.ri, t); rm(rt.ro, u); add(r.fr, t); add(rt.fg, u);
    await save();
    await notify(st, t, "ok", u);
    return json({ ok: true, st: stateOf(r, t) });
  }
  if (op === "rechazar") {
    rm(r.ri, t); rm(rt.ro, u);
    await save(); await unnotify(st, u, "sol", t);
    return json({ ok: true, st: stateOf(r, t) });
  }
  if (op === "quitar") { // saca a un seguidor
    rm(r.fr, t); rm(rt.fg, u);
    await save();
    return json({ ok: true, st: stateOf(r, t) });
  }
  return json({ error: "Operación desconocida." }, 400);
};

export const config = { path: "/api/social" };
