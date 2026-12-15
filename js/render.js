// Dibujo en pantalla: cuadrícula, elementos, cotas y capa de "lo que estás haciendo ahora".
// La escena fija (cuadrícula + elementos) se guarda en un lienzo aparte y solo se rehace cuando cambia,
// así el trazo en curso se dibuja rápido aunque el plano tenga muchos elementos.

import { doc, settings, cam, view, findEl, isSeg } from './doc.js';
import { fmtLen, fmtAng, fmtArea, angleOf, dist, pointInPoly } from './geom.js';
import { roomAt, faces } from './rooms.js';

export const COLORS = {
  pencil: '#5d636c',
  pen: '#16181b',
  preview: '#2563eb',
  wallFill: '#5b616b',
  wallLine: '#16181b',
  roomFill: 'rgba(37, 99, 235, 0.07)',
  roomText: '#1d2127',
  warn: '#b45309',
  gridMinor: '#eceef1',
  gridMajor: '#d6dbe2',
  dim: '#1f4fbf',
  sel: 'rgba(37, 99, 235, 0.28)',
  accent: '#2563eb',
};

const GRID_STEPS = [0.01, 0.05, 0.1, 0.5, 1, 5, 10, 50, 100, 500];

export const R = {
  canvas: null, ctx: null,
  scene: null, sctx: null,
  w: 0, h: 0, dpr: 1,
  sceneDirty: true,
  frame: 0,
  labels: [],       // zonas tocables de las cotas: { id, x, y, r } en px de pantalla
  onFrame: null,    // callback para refrescar textos de estado
};

// Lo que dibuja la herramienta activa (lo completa input.js).
export const overlay = {
  stroke: null,     // trazo en curso
  line: null,       // { a, b, tool, w } línea en curso
  snap: null,       // { p, kind } indicador de enganche
  eraser: null,     // { x, y, r } en pantalla
  measure: false,   // mostrar globo con la medida de overlay.line
  flash: 0,         // momento en que un trazo se convirtió en recta (para un destello)
};

export function initRender(canvas) {
  R.canvas = canvas;
  R.ctx = canvas.getContext('2d');
  R.scene = document.createElement('canvas');
  R.sctx = R.scene.getContext('2d');
  resize();
  new ResizeObserver(resize).observe(canvas);
}

export function resize() {
  const r = R.canvas.getBoundingClientRect();
  R.dpr = Math.min(window.devicePixelRatio || 1, 3);
  R.w = r.width; R.h = r.height;
  for (const c of [R.canvas, R.scene]) {
    c.width = Math.max(1, Math.round(r.width * R.dpr));
    c.height = Math.max(1, Math.round(r.height * R.dpr));
  }
  invalidate();
}

// ---------- Conversión pantalla <-> mundo ----------
export const w2s = (p, c = cam) => ({ x: p.x * c.z + c.ox, y: p.y * c.z + c.oy });
export const s2w = (x, y, c = cam) => ({ x: (x - c.ox) / c.z, y: (y - c.oy) / c.z });

// Cuadrícula adaptada al zoom: la línea fina más chica que quede a 14 px o más.
export function gridSpacing(z = cam.z) {
  let minor = GRID_STEPS[GRID_STEPS.length - 1];
  for (const s of GRID_STEPS) { if (s * z >= 14) { minor = s; break; } }
  // Línea gruesa: 10 cm, 1 m, 10 m... la primera más grande que la fina.
  let major = minor * 10;
  for (const s of [0.1, 1, 10, 100, 1000]) { if (s > minor + 1e-9) { major = s; break; } }
  return { minor, major };
}

export function snapStep() {
  if (settings.snapStep !== 'auto') return Number(settings.snapStep);
  return gridSpacing().minor;
}

// Grosor en pantalla de un elemento (mm de papel * escala * zoom), con un mínimo visible.
export function strokePx(el, z, pressure = 0.5) {
  const base = (el.w / 1000) * doc.scale * z;
  if (el.tool === 'pencil') return Math.max(0.5, base * (0.35 + pressure * 1.1));
  return Math.max(0.7, base);
}

// ---------- Ciclo de dibujo ----------
export function invalidate() { R.sceneDirty = true; request(); }

export function request() {
  if (R.frame) return;
  R.frame = requestAnimationFrame(draw);
}

function draw() {
  R.frame = 0;
  const { ctx, dpr } = R;
  if (R.sceneDirty) {
    R.sceneDirty = false;
    const s = R.sctx;
    s.setTransform(dpr, 0, 0, dpr, 0, 0);
    s.fillStyle = '#fbfbf9';
    s.fillRect(0, 0, R.w, R.h);
    if (settings.grid) drawGrid(s);
    R.labels = [];
    drawElements(s, cam, { labels: R.labels, w: R.w, h: R.h });
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(R.scene, 0, 0);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawOverlay(ctx);
  if (R.onFrame) R.onFrame();
}

// ---------- Cuadrícula ----------
function drawGrid(ctx) {
  const { minor, major } = gridSpacing();
  const tl = s2w(0, 0), br = s2w(R.w, R.h);
  const lines = (step, color, width) => {
    ctx.beginPath();
    const x0 = Math.floor(tl.x / step) * step;
    const y0 = Math.floor(tl.y / step) * step;
    for (let x = x0; x <= br.x; x += step) {
      const sx = Math.round(x * cam.z + cam.ox) + 0.5;
      ctx.moveTo(sx, 0); ctx.lineTo(sx, R.h);
    }
    for (let y = y0; y <= br.y; y += step) {
      const sy = Math.round(y * cam.z + cam.oy) + 0.5;
      ctx.moveTo(0, sy); ctx.lineTo(R.w, sy);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  lines(minor, COLORS.gridMinor, 1);
  lines(major, COLORS.gridMajor, 1);
}

// ---------- Elementos ----------
// c = cámara a usar (la de pantalla o la de exportación). opts.labels recibe las zonas tocables de las cotas.
export function drawElements(ctx, c, opts = {}) {
  const font = opts.fontPx || 12;
  // Orden: fondo de ambientes, muros, trazos y líneas, y arriba de todo cotas y rótulos para que se lean.
  const rooms = doc.elements.filter((e) => e.type === 'room').map((r) => ({ r, f: roomAt(r.p) }));
  for (const { f } of rooms) if (f) fillPoly(ctx, f.inner, c, COLORS.roomFill);
  drawWalls(ctx, doc.elements.filter((e) => e.type === 'wall'), c);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const el of doc.elements) {
    if (el.type === 'stroke') drawStroke(ctx, el, c);
    else if (el.type === 'line') drawLineEl(ctx, el, c);
  }
  const fs = faces();
  const inside = fs.length ? (p) => fs.some((f) => pointInPoly(p, f.pts)) : null;
  for (const el of doc.elements) {
    if (isSeg(el) && el.dim !== false) {
      const wall = el.type === 'wall';
      const box = drawDim(ctx, el.a, el.b, c, font, opts, wall ? (el.t / 2) * c.z : 0, wall ? inside : null);
      if (box && opts.labels) opts.labels.push({ id: el.id, ...box });
    }
  }
  for (const { r, f } of rooms) drawRoomLabel(ctx, r, f, c, font);
}

// Muros: primero todos los contornos y después todos los rellenos, así los encuentros
// (en L, en T, en cruz) quedan limpios, sin líneas por dentro.
// En los extremos unidos a otro muro se alarga medio espesor para cerrar la esquina.
export function drawWalls(ctx, walls, c, joinEnds = true) {
  if (!walls.length) return;
  const key = (p) => `${Math.round(p.x * 1e4)},${Math.round(p.y * 1e4)}`;
  const count = new Map();
  if (joinEnds) for (const w of walls) for (const p of [w.a, w.b]) count.set(key(p), (count.get(key(p)) || 0) + 1);
  const ow = Math.max(1, (0.35 / 1000) * doc.scale * c.z); // contorno de 0,35 mm a escala
  ctx.lineCap = 'butt';
  for (const pass of [0, 1]) {
    ctx.strokeStyle = pass ? COLORS.wallFill : COLORS.wallLine;
    for (const w of walls) {
      const len = dist(w.a, w.b);
      if (len < 1e-9) continue;
      const ux = (w.b.x - w.a.x) / len, uy = (w.b.y - w.a.y) / len;
      const edge = pass ? 0 : ow / c.z;
      const ea = (count.get(key(w.a)) > 1 ? w.t / 2 : 0) + edge;
      const eb = (count.get(key(w.b)) > 1 ? w.t / 2 : 0) + edge;
      ctx.lineWidth = Math.max(1, w.t * c.z + (pass ? 0 : 2 * ow));
      ctx.beginPath();
      ctx.moveTo((w.a.x - ux * ea) * c.z + c.ox, (w.a.y - uy * ea) * c.z + c.oy);
      ctx.lineTo((w.b.x + ux * eb) * c.z + c.ox, (w.b.y + uy * eb) * c.z + c.oy);
      ctx.stroke();
    }
  }
  ctx.lineCap = 'round';
}

function fillPoly(ctx, pts, c, color) {
  ctx.beginPath();
  pts.forEach((p, i) => {
    const x = p.x * c.z + c.ox, y = p.y * c.z + c.oy;
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

// Rótulo del ambiente: nombre y superficie (o "sin cerrar" si las paredes no forman un recinto).
function drawRoomLabel(ctx, room, f, c, font) {
  const s = w2s(room.p, c);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const line = (text, y, weight, size, color) => {
    ctx.font = `${weight} ${size}px -apple-system, "Segoe UI", Roboto, sans-serif`;
    ctx.lineWidth = size * 0.3;
    ctx.strokeStyle = 'rgba(251,251,249,0.95)';
    ctx.strokeText(text, s.x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, s.x, y);
  };
  line(room.name || 'Ambiente', s.y - font * 0.7, 700, Math.round(font * 1.15), COLORS.roomText);
  line(f ? `${fmtArea(f.area)} m²` : 'sin cerrar', s.y + font * 0.75, 500, font, f ? COLORS.dim : COLORS.warn);
}

// Suma de las superficies de todos los ambientes rotulados.
export function totalArea() {
  let t = 0, n = 0;
  for (const el of doc.elements) {
    if (el.type !== 'room') continue;
    const f = roomAt(el.p);
    if (f) { t += f.area; n++; }
  }
  return { total: t, count: n };
}

export function drawStroke(ctx, el, c) {
  const pts = el.pts;
  if (!pts.length) return;
  ctx.strokeStyle = ctx.fillStyle = COLORS[el.tool] || COLORS.pen;
  const sx = (p) => p[0] * c.z + c.ox;
  const sy = (p) => p[1] * c.z + c.oy;
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(sx(pts[0]), sy(pts[0]), strokePx(el, c.z, pts[0][2]) / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (el.tool === 'pen') {
    // Estilógrafo: ancho constante, un solo camino.
    ctx.lineWidth = strokePx(el, c.z);
    ctx.beginPath();
    ctx.moveTo(sx(pts[0]), sy(pts[0]));
    for (let i = 1; i < pts.length; i++) ctx.lineTo(sx(pts[i]), sy(pts[i]));
    ctx.stroke();
    return;
  }
  // Lápiz: el grosor sigue la presión, tramo por tramo.
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1], q = pts[i];
    ctx.lineWidth = strokePx(el, c.z, (p[2] + q[2]) / 2);
    ctx.beginPath();
    ctx.moveTo(sx(p), sy(p));
    ctx.lineTo(sx(q), sy(q));
    ctx.stroke();
  }
}

function drawLineEl(ctx, el, c) {
  const a = w2s(el.a, c), b = w2s(el.b, c);
  ctx.strokeStyle = COLORS[el.tool] || COLORS.pen;
  ctx.lineWidth = strokePx(el, c.z, 0.6);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

// Cota: el número sobre la línea, girado para que se lea, del lado de arriba o de la izquierda.
// inside(p): si se pasa, la cota va del lado que queda fuera de los ambientes (muros exteriores: afuera).
export function drawDim(ctx, wa, wb, c, fontPx = 12, opts = {}, extra = 0, inside = null) {
  const a = w2s(wa, c), b = w2s(wb, c);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 26) return null;
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  if (opts.w && (mx < -60 || my < -60 || mx > opts.w + 60 || my > opts.h + 60)) return null;
  let nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
  if (ny > 0.0001 || (Math.abs(ny) <= 0.0001 && nx > 0)) { nx = -nx; ny = -ny; }
  const off = fontPx * 0.95 + extra;
  if (inside) {
    const toW = (sx, sy) => ({ x: (sx - c.ox) / c.z, y: (sy - c.oy) / c.z });
    if (inside(toW(mx + nx * off, my + ny * off)) && !inside(toW(mx - nx * off, my - ny * off))) { nx = -nx; ny = -ny; }
  }
  const x = mx + nx * off, y = my + ny * off;
  let ang = Math.atan2(b.y - a.y, b.x - a.x);
  if (ang > Math.PI / 2 + 1e-6) ang -= Math.PI;
  if (ang < -Math.PI / 2 + 1e-6) ang += Math.PI;
  const text = fmtLen(dist(wa, wb));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.font = `600 ${fontPx}px -apple-system, "Segoe UI", Roboto, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = fontPx * 0.3;
  ctx.strokeStyle = 'rgba(251,251,249,0.95)';
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(text, 0, 0);
  const tw = ctx.measureText(text).width;
  ctx.restore();
  return { x, y, r: Math.max(18, tw / 2 + 8) };
}

// ---------- Capa activa ----------
function drawOverlay(ctx) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Selección
  const sel = view.sel && findEl(view.sel);
  if (sel) drawSelection(ctx, sel);

  if (overlay.stroke) drawStroke(ctx, overlay.stroke, cam);

  const L = overlay.line;
  if (L) {
    const a = w2s(L.a), b = w2s(L.b);
    const since = performance.now() - overlay.flash;
    if (since < 350) {
      ctx.strokeStyle = `rgba(37,99,235,${0.35 * (1 - since / 350)})`;
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      request();
    }
    if (L.type === 'wall') {
      drawWalls(ctx, [L], cam, false);
      ctx.lineCap = 'round';
      drawDim(ctx, L.a, L.b, cam, 12, {}, (L.t / 2) * cam.z);
    } else {
      ctx.strokeStyle = COLORS[L.tool] || COLORS.pen;
      ctx.lineWidth = strokePx(L, cam.z, 0.6);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      drawDim(ctx, L.a, L.b, cam, 12);
    }
    dot(ctx, a, 3.5, COLORS.accent);
    if (overlay.measure) drawBubble(ctx, b, `${fmtLen(dist(L.a, L.b))} m · ${fmtAng(angleOf(L.a, L.b))}°`);
  }

  if (overlay.snap) drawSnap(ctx, overlay.snap);

  if (overlay.eraser) {
    const e = overlay.eraser;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(220,38,38,0.06)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,38,38,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawSelection(ctx, el) {
  ctx.strokeStyle = COLORS.sel;
  if (isSeg(el)) {
    const a = w2s(el.a), b = w2s(el.b);
    ctx.lineWidth = (el.type === 'wall' ? el.t * cam.z : strokePx(el, cam.z)) + 10;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    handle(ctx, a); handle(ctx, b);
  } else if (el.type === 'room') {
    const s = w2s(el.p);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, 54, 30, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.lineWidth = strokePx(el, cam.z) + 10;
    ctx.beginPath();
    el.pts.forEach((p, i) => {
      const s = w2s({ x: p[0], y: p[1] });
      if (i) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y);
    });
    if (el.pts.length === 1) { const s = w2s({ x: el.pts[0][0], y: el.pts[0][1] }); ctx.lineTo(s.x + 0.1, s.y); }
    ctx.stroke();
  }
}

function handle(ctx, p) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = COLORS.accent;
  ctx.stroke();
}

function dot(ctx, p, r, color) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

// Marca de enganche: cuadrado en extremos, triángulo en puntos medios, cruz en la cuadrícula.
function drawSnap(ctx, snap) {
  const p = w2s(snap.p);
  ctx.strokeStyle = COLORS.accent;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (snap.kind === 'end') {
    ctx.rect(p.x - 7, p.y - 7, 14, 14);
  } else if (snap.kind === 'mid') {
    ctx.moveTo(p.x, p.y - 8); ctx.lineTo(p.x + 7, p.y + 5); ctx.lineTo(p.x - 7, p.y + 5); ctx.closePath();
  } else if (snap.kind === 'grid') {
    ctx.moveTo(p.x - 6, p.y); ctx.lineTo(p.x + 6, p.y);
    ctx.moveTo(p.x, p.y - 6); ctx.lineTo(p.x, p.y + 6);
  } else {
    return;
  }
  ctx.stroke();
}

// Globo con la medida en vivo, al lado del lápiz.
function drawBubble(ctx, p, text) {
  ctx.font = '600 15px -apple-system, "Segoe UI", Roboto, sans-serif';
  const tw = ctx.measureText(text).width;
  const w = tw + 20, h = 30;
  let x = p.x + 18, y = p.y - 48;
  if (x + w > R.w - 6) x = p.x - 18 - w;
  if (y < 6) y = p.y + 22;
  ctx.fillStyle = 'rgba(29,33,39,0.88)';
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 10, y + h / 2 + 0.5);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------- Exportar ----------
// Límites del dibujo en metros, o null si está vacío.
export function bounds() {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const el of doc.elements) {
    if (isSeg(el)) { add(el.a.x, el.a.y); add(el.b.x, el.b.y); }
    else if (el.type === 'room') add(el.p.x, el.p.y);
    else for (const p of el.pts) add(p[0], p[1]);
  }
  return x0 === Infinity ? null : { x0, y0, x1, y1 };
}

export function renderExport(maxPx = 4000) {
  const b = bounds();
  if (!b) return null;
  const margin = 0.5;
  const ww = b.x1 - b.x0 + margin * 2, wh = b.y1 - b.y0 + margin * 2;
  const z = Math.min(maxPx / ww, maxPx / wh, 600);
  const c = { z, ox: (margin - b.x0) * z, oy: (margin - b.y0) * z };
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(ww * z);
  canvas.height = Math.ceil(wh * z);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawElements(ctx, c, { fontPx: Math.max(12, Math.round(canvas.width / 110)) });
  return canvas;
}
