// Tarjetas para compartir el progreso (se dibujan en un <canvas>, en el dispositivo).
// Formatos: historia de Instagram (9:16), imagen de WhatsApp (1:1) y computadora (16:9).

export const FORMATOS = {
  story: { w: 1080, h: 1920, nombre: "Historia", sub: "Instagram · 9:16" },
  square: { w: 1080, h: 1080, nombre: "WhatsApp", sub: "Cuadrada · 1:1" },
  wide: { w: 1920, h: 1080, nombre: "Computadora", sub: "Horizontal · 16:9" },
};

const RED = "#e5242b", INK = "#f4f5f7", MUTE = "#9aa0a9", FONT = "Poppins, system-ui, sans-serif";

function gearPath(cx, cy, n, ro, ri) {
  const step = (2 * Math.PI) / n, pts = [];
  for (let i = 0; i < n; i++) {
    const a = i * step;
    for (const [r, d] of [[ri, -0.27], [ro, -0.17], [ro, 0.17], [ri, 0.27]]) pts.push([cx + r * Math.cos(a + d * step), cy + r * Math.sin(a + d * step)]);
  }
  return new Path2D("M" + pts.map((q) => q[0].toFixed(1) + " " + q[1].toFixed(1)).join("L") + "Z");
}

let assets = null;
async function loadAssets() {
  if (assets) return assets;
  try { await Promise.all(["400", "600", "700", "800"].map((w) => document.fonts.load(`${w} 40px Poppins`))); } catch { /* usa la fuente del sistema */ }
  const logo = new Image();
  logo.src = "/icons/icon-192.png";
  try { await logo.decode(); } catch { /* sin logo */ }
  assets = { logo: logo.complete && logo.naturalWidth ? logo : null };
  return assets;
}

const font = (w, px) => `${w} ${Math.round(px)}px ${FONT}`;
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

// Parte un texto en renglones que entran en maxW; achica la letra si hacen falta más de maxLines.
function fitLines(ctx, text, maxW, size, weight, maxLines, minSize) {
  for (let s = size; s >= minSize; s -= 2) {
    ctx.font = font(weight, s);
    const words = String(text).split(/\s+/), lines = [];
    let cur = "";
    for (const w of words) {
      const t = cur ? cur + " " + w : w;
      if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxW)) return { lines, size: s };
  }
  ctx.font = font(weight, minSize);
  return { lines: [String(text)], size: minSize };
}

function background(ctx, W, H) {
  ctx.fillStyle = "#050506"; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W * 0.9, -H * 0.05, 0, W * 0.9, -H * 0.05, Math.max(W, H) * 0.75);
  g.addColorStop(0, "rgba(229,36,43,.34)"); g.addColorStop(1, "rgba(229,36,43,0)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const g2 = ctx.createRadialGradient(0, H, 0, 0, H, Math.max(W, H) * 0.6);
  g2.addColorStop(0, "rgba(229,36,43,.12)"); g2.addColorStop(1, "rgba(229,36,43,0)");
  ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(255,255,255,.035)"; ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 40) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke(); }
  const r = Math.min(W, H) * 0.42;
  ctx.fillStyle = "rgba(255,255,255,.028)"; ctx.fill(gearPath(W - r * 0.35, H - r * 0.3, 14, r, r * 0.85));
}

function header(ctx, W, s, pad, card, A) {
  const L = 84 * s, y = pad;
  if (A.logo) { ctx.save(); rrect(ctx, pad, y, L, L, 22 * s); ctx.clip(); ctx.drawImage(A.logo, pad, y, L, L); ctx.restore(); }
  ctx.textBaseline = "middle"; ctx.textAlign = "left";
  ctx.font = font(800, 44 * s); ctx.fillStyle = INK; ctx.fillText("Mi", pad + L + 22 * s, y + L / 2);
  const mw = ctx.measureText("Mi ").width;
  ctx.fillStyle = RED; ctx.fillText("Plan", pad + L + 22 * s + mw, y + L / 2);
  ctx.textAlign = "right";
  if (card.nombre) {
    ctx.font = font(700, 32 * s); ctx.fillStyle = INK; ctx.fillText(card.nombre, W - pad, y + L / 2 - 18 * s);
    ctx.font = font(400, 24 * s); ctx.fillStyle = MUTE; ctx.fillText(card.carrera, W - pad, y + L / 2 + 20 * s);
  } else {
    ctx.font = font(500, 26 * s); ctx.fillStyle = MUTE; ctx.fillText(card.carrera, W - pad, y + L / 2);
  }
  return y + L;
}

function footer(ctx, W, H, s, pad) {
  ctx.textBaseline = "alphabetic"; ctx.textAlign = "center";
  ctx.font = font(500, 26 * s); ctx.fillStyle = MUTE;
  ctx.fillText("Seguí tu carrera con Mi Plan", W / 2, H - pad - 40 * s);
  ctx.font = font(700, 30 * s); ctx.fillStyle = INK;
  ctx.fillText("mi-plan-de-estudios.netlify.app", W / 2, H - pad);
  return H - pad - 80 * s;
}

// Gráfico central: anillo de avance con engranaje, círculo de nota o insignias de logros.
function graphic(ctx, cx, cy, size, gr, ico) {
  const R = size / 2;
  if (gr.type === "ring") {
    ctx.fillStyle = "#121418"; ctx.strokeStyle = "#2b2f35"; ctx.lineWidth = Math.max(2, size * 0.004);
    const gp = gearPath(cx, cy, 16, R * 0.84, R * 0.74); ctx.fill(gp); ctx.stroke(gp);
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.92, 0, Math.PI * 2); ctx.strokeStyle = "#24272c"; ctx.lineWidth = size * 0.05; ctx.stroke();
    const p = Math.max(0, Math.min(1, gr.p));
    if (p > 0) {
      const a0 = -Math.PI / 2, a1 = a0 + p * Math.PI * 2;
      const lg = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R); lg.addColorStop(0, "#ff4a50"); lg.addColorStop(1, "#b5121a");
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.92, a0, a1); ctx.strokeStyle = lg; ctx.lineCap = "round"; ctx.lineWidth = size * 0.05; ctx.stroke(); ctx.lineCap = "butt";
      const px = cx + R * 0.92 * Math.cos(a1), py = cy + R * 0.92 * Math.sin(a1);
      ctx.fillStyle = RED; ctx.fill(gearPath(px, py, 9, size * 0.06, size * 0.045));
      ctx.beginPath(); ctx.arc(px, py, size * 0.018, 0, Math.PI * 2); ctx.fillStyle = "#121418"; ctx.fill();
    }
    center(ctx, cx, cy, size, gr);
  } else if (gr.type === "nota") {
    const lg = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R); lg.addColorStop(0, "#ff3b41"); lg.addColorStop(1, "#8f0d13");
    ctx.save(); ctx.shadowColor = "rgba(229,36,43,.55)"; ctx.shadowBlur = size * 0.12;
    ctx.fillStyle = lg; ctx.fill(gearPath(cx, cy, 18, R * 0.95, R * 0.84)); ctx.restore();
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.74, 0, Math.PI * 2); ctx.fillStyle = "#121418"; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.74, 0, Math.PI * 2); ctx.strokeStyle = "rgba(255,255,255,.12)"; ctx.lineWidth = size * 0.01; ctx.stroke();
    center(ctx, cx, cy, size, gr);
  } else if (gr.type === "badges") {
    const list = gr.list.slice(0, 6), cols = list.length <= 4 ? 2 : 3, rows = Math.ceil(list.length / cols) || 1;
    const cw = size / cols, ch = Math.min(size / rows, cw * 1.25), d = Math.min(cw, ch) * 0.6;
    const top = cy - (rows * ch) / 2;
    list.forEach((b, i) => {
      const bx = cx - size / 2 + cw * (i % cols) + cw / 2, by = top + ch * Math.floor(i / cols) + d / 2 + ch * 0.04;
      const lg = ctx.createLinearGradient(bx - d / 2, by - d / 2, bx + d / 2, by + d / 2); lg.addColorStop(0, "#ff4a50"); lg.addColorStop(1, "#8f0d13");
      ctx.fillStyle = lg; ctx.fill(gearPath(bx, by, 10, d / 2, d * 0.43));
      ctx.beginPath(); ctx.arc(bx, by, d * 0.33, 0, Math.PI * 2); ctx.fillStyle = "#15171b"; ctx.fill();
      if (ico[b.icon]) {
        const k = (d * 0.36) / 24;
        ctx.save(); ctx.translate(bx - 12 * k, by - 12 * k); ctx.scale(k, k);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.lineJoin = "round";
        for (const dd of ico[b.icon]) ctx.stroke(new Path2D(dd));
        ctx.restore();
      }
      ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillStyle = INK;
      const f = fitLines(ctx, b.label, cw * 0.92, d * 0.2, 600, 2, d * 0.13);
      ctx.font = font(600, f.size);
      f.lines.forEach((l, k) => ctx.fillText(l, bx, by + d / 2 + d * 0.1 + k * f.size * 1.15));
    });
  }
}
function center(ctx, cx, cy, size, gr) {
  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = INK;
  const big = String(gr.center);
  let fs = size * (big.length > 3 ? 0.24 : 0.3);
  ctx.font = font(800, fs);
  while (ctx.measureText(big).width > size * 0.6 && fs > 20) { fs -= 4; ctx.font = font(800, fs); }
  ctx.fillText(big, cx, cy + fs * 0.28);
  if (gr.centerSub) { ctx.font = font(600, size * 0.06); ctx.fillStyle = MUTE; ctx.fillText(gr.centerSub, cx, cy + fs * 0.28 + size * 0.1); }
}

function statsRow(ctx, x, y, w, s, stats) {
  const n = stats.length, gap = 18 * s, bw = (w - gap * (n - 1)) / n, bh = 132 * s;
  stats.forEach(([label, val], i) => {
    const bx = x + i * (bw + gap);
    rrect(ctx, bx, y, bw, bh, 26 * s);
    const lg = ctx.createLinearGradient(bx, y, bx, y + bh); lg.addColorStop(0, "#1b1d22"); lg.addColorStop(1, "#121418");
    ctx.fillStyle = lg; ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.08)"; ctx.lineWidth = 2 * s; ctx.stroke();
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.font = font(500, 24 * s); ctx.fillStyle = MUTE; ctx.fillText(label, bx + 24 * s, y + 44 * s);
    let fs = 52 * s; ctx.font = font(800, fs);
    while (ctx.measureText(val).width > bw - 48 * s && fs > 20) { fs -= 2; ctx.font = font(800, fs); }
    ctx.fillStyle = i === 0 ? RED : INK; ctx.fillText(val, bx + 24 * s, y + 104 * s);
  });
  return bh;
}

// Bloque de texto (antetítulo, título, bajada). Devuelve la altura, o la dibuja si draw es true.
function textBlock(ctx, x, y, w, s, card, align, draw) {
  let h = 0;
  const put = (txt, f, color, lh) => { if (draw) { ctx.font = f; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "top"; ctx.fillText(txt, align === "center" ? x + w / 2 : x, y + h); } h += lh; };
  if (card.kicker) { ctx.font = font(800, 34 * s); put(card.kicker.toUpperCase(), font(800, 34 * s), RED, 56 * s); }
  const t = fitLines(ctx, card.title, w, 80 * s, 800, 3, 44 * s);
  t.lines.forEach((l) => put(l, font(800, t.size), INK, t.size * 1.12));
  if (card.sub) {
    h += 10 * s;
    const sb = fitLines(ctx, card.sub, w, 34 * s, 500, 2, 24 * s);
    sb.lines.forEach((l) => put(l, font(500, sb.size), MUTE, sb.size * 1.35));
  }
  return h;
}

export async function drawCard(canvas, fmtKey, card, ico) {
  const F = FORMATOS[fmtKey], W = F.w, H = F.h;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d"), A = await loadAssets();
  background(ctx, W, H);
  const s = fmtKey === "story" ? 1 : fmtKey === "square" ? 0.8 : 0.92, pad = (fmtKey === "story" ? 80 : 60) * s;
  const top = header(ctx, W, s, pad, card, A) + 30 * s, bottom = footer(ctx, W, H, s, pad) - 20 * s;
  const statsH = card.stats && card.stats.length ? 132 * s : 0;
  if (fmtKey === "wide") {
    const size = Math.min(bottom - top, 640), gx = pad + size / 2 + 40;
    graphic(ctx, gx, (top + bottom) / 2, size, card.graphic, ico);
    const x = gx + size / 2 + 90, w = W - pad - x;
    const th = textBlock(ctx, x, 0, w, s, card, "left", false), total = th + (statsH ? 50 * s + statsH : 0);
    const y = (top + bottom) / 2 - total / 2;
    textBlock(ctx, x, y, w, s, card, "left", true);
    if (statsH) statsRow(ctx, x, y + th + 50 * s, w, s, card.stats);
  } else {
    const w = W - pad * 2, gap = 50 * s;
    const th = textBlock(ctx, pad, 0, w, s, card, "center", false);
    const avail = bottom - top;
    let size = Math.min(w * (fmtKey === "story" ? 0.78 : 0.5), avail - th - statsH - gap * 2.2);
    if (card.graphic.type === "badges") size = Math.min(w * 0.92, avail - th - statsH - gap * 2.2);
    const total = size + gap + th + (statsH ? gap + statsH : 0);
    let y = top + (avail - total) / 2;
    graphic(ctx, W / 2, y + size / 2, size, card.graphic, ico); y += size + gap;
    textBlock(ctx, pad, y, w, s, card, "center", true); y += th;
    if (statsH) statsRow(ctx, pad, y + gap, w, s, card.stats);
  }
  return canvas;
}
