// Lectura de la "Historia académica" exportada en PDF desde SIU Guaraní.
// Todo ocurre en el dispositivo: el PDF no se sube a ningún servidor.

// Une los fragmentos de texto de cada página en renglones (mismo alto = mismo renglón).
export async function pdfLines(pdfjs, data) {
  const doc = await pdfjs.getDocument({ data, isEvalSupported: false }).promise;
  const lines = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    const rows = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const x = it.transform[4], y = it.transform[5];
      let r = rows.find((q) => Math.abs(q.y - y) < 3);
      if (!r) rows.push((r = { y, parts: [] }));
      r.parts.push({ x, s: it.str.trim() });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) lines.push(r.parts.sort((a, b) => a.x - b.x).map((q) => q.s).join("  "));
  }
  try { await doc.cleanup(); } catch { /* nada que liberar */ }
  return lines;
}

// Actividad (código)  dd/mm/aaaa  Tipo  [Nota]  [Resultado]
const RX = /^(.+?)\s*\((\d{3,6})\)\s+(\d{2}\/\d{2}\/\d{4})\s+(Regularidad|Examen|Promoci[oó]n|Equivalencia|En curso|Aprobaci[oó]n por [a-záéíóú]+|[A-ZÁÉÍÓÚ][a-záéíóúñ]+)(?:\s+(10|[1-9](?:[.,]\d{1,2})?|A)(?=\s|$))?\s*(.*)$/;
const NOISE = /HISTORIA|Propuesta:|Alumno:|^Actividad\b|\d+\s+de\s+\d+|SIU|GUARAN/i;

export function parseHistoria(lines) {
  const alumno = ((lines.find((l) => /Alumno:/i.test(l)) || "").replace(/^.*Alumno:\s*/i, "").trim());
  const propuesta = ((lines.find((l) => /Propuesta:/i.test(l)) || "").replace(/^.*Propuesta:\s*/i, "").trim());
  const filas = [];
  let prev = "";
  for (const raw of lines) {
    const l = raw.replace(/\s+/g, " ").trim();
    if (!l) continue;
    const m = RX.exec(l);
    if (m) {
      // Nombre largo partido en dos renglones: el renglón anterior sin fecha es el comienzo del nombre.
      const nombre = (prev ? prev + " " : "") + m[1].trim();
      const [d, mo, y] = m[3].split("/");
      filas.push({ nombre, code: m[2], fecha: `${y}-${mo}-${d}`, tipo: m[4], nota: m[5] || "", res: (m[6] || "").trim() });
      prev = "";
    } else {
      prev = !NOISE.test(l) && !/\d{2}\/\d{2}\/\d{4}/.test(l) && l.length < 90 ? l : "";
    }
  }
  return { alumno, propuesta, filas };
}

const FORMA = { examen: "Examen", promocion: "Promoción", "promoción": "Promoción", equivalencia: "Equivalencia" };

// Situación actual de cada actividad según sus movimientos.
export function resumir(filas) {
  const by = new Map();
  for (const f of filas) {
    if (!by.has(f.code)) by.set(f.code, { code: f.code, nombre: f.nombre, filas: [] });
    by.get(f.code).filas.push(f);
  }
  const out = [];
  for (const g of by.values()) {
    const fs = g.filas.slice().sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
    const ap = fs.find((f) => /^(aprobad|promocionad)/i.test(f.res));
    let e = null;
    if (ap) {
      const n = ap.nota && ap.nota !== "A" ? Number(ap.nota.replace(",", ".")) : null;
      const o = n == null ? "Equivalencia" : FORMA[ap.tipo.toLowerCase()] || "";
      e = { s: "A", nota: n, o, f: ap.fecha };
    } else {
      const last = fs[0];
      const reg = fs.find((f) => /^regularidad/i.test(f.tipo));
      const regOk = reg && /^(regular|promociona)/i.test(reg.res);
      if (last && /^en curso/i.test(last.tipo) && !(regOk && reg.fecha >= last.fecha)) e = { s: "C", nota: null, o: "", f: "" };
      else if (regOk) e = { s: "R", nota: null, o: "", f: reg.fecha };
    }
    if (e) out.push({ code: g.code, nombre: g.nombre, e });
  }
  return out;
}

// Para comparar nombres de materias entre el PDF y el plan.
const STOP = new Set(["de", "la", "las", "el", "los", "y", "e", "del", "en", "a"]);
export const normName = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/\(.*?\)/g, " ").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w)).join(" ");
