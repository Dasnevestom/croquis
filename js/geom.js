// Geometría y formato. Todo el dibujo está en METROS (x hacia la derecha, y hacia abajo, como la pantalla).
// Los ángulos que ve el usuario están en grados, con 0° = derecha y 90° = arriba (convención de dibujo).

export const DEG = Math.PI / 180;

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

export const roundTo = (v, step) => Math.round(v / step) * step;

// Limpia errores de coma flotante (ej. 3.4000000000000004) a la centésima de milímetro.
export const clean = (v) => Math.round(v * 1e5) / 1e5;
export const cleanPt = (p) => ({ x: clean(p.x), y: clean(p.y) });

// Distancia de un punto a un segmento.
export function distToSeg(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

// Tramo [t0, t1] (entre 0 y 1) del segmento a-b que queda dentro del círculo (c, r). null si no lo toca.
export function segCircle(a, b, c, r) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const fx = a.x - c.x, fy = a.y - c.y;
  const A = dx * dx + dy * dy;
  const B = 2 * (fx * dx + fy * dy);
  const C = fx * fx + fy * fy - r * r;
  if (A < 1e-18) return C < 0 ? [0, 1] : null;
  const disc = B * B - 4 * A * C;
  if (disc <= 0) return null;
  const s = Math.sqrt(disc);
  const t0 = Math.max(0, (-B - s) / (2 * A));
  const t1 = Math.min(1, (-B + s) / (2 * A));
  return t0 < t1 ? [t0, t1] : null;
}

// Ángulo de a hacia b en grados (0° = derecha, 90° = arriba), entre 0 y 360.
export function angleOf(a, b) {
  let d = Math.atan2(-(b.y - a.y), b.x - a.x) / DEG;
  if (d < 0) d += 360;
  if (d >= 359.9995) d = 0;
  return d;
}

export function dirFromAngle(deg) {
  const r = deg * DEG;
  return { x: Math.cos(r), y: -Math.sin(r) };
}

// Mide cuánto se aparta un trazo de la recta entre su primer y último punto (en las mismas unidades).
export function maxDeviation(pts) {
  const a = pts[0], b = pts[pts.length - 1];
  let m = 0;
  for (const p of pts) m = Math.max(m, distToSeg(p, a, b));
  return m;
}

// ---------- Formato (coma decimal, como en Argentina) ----------
export function fmtLen(m) {
  return m.toFixed(2).replace('.', ',');
}

export function fmtAng(deg) {
  const r = Math.round(deg * 10) / 10;
  return (Number.isInteger(r) ? String(r) : r.toFixed(1)).replace('.', ',');
}

export function fmtStep(m) {
  if (m >= 1) return `${fmtNum(m)} m`;
  return `${fmtNum(m * 100)} cm`;
}

function fmtNum(v) {
  return String(Math.round(v * 100) / 100).replace('.', ',');
}

export function parseNum(s) {
  const t = String(s).trim().replace(',', '.');
  if (t === '' || t === '.') return NaN;
  return Number(t);
}

let counter = 0;
export function uid() {
  counter = (counter + 1) % 1e6;
  return Date.now().toString(36) + counter.toString(36) + Math.random().toString(36).slice(2, 5);
}
