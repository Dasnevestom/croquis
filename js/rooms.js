// Ambientes: encuentra el recinto cerrado que rodea un punto y calcula su superficie.
//
// Cómo funciona:
//   1. Junta muros y líneas, y los corta donde se cruzan o donde uno termina sobre otro (encuentro en T).
//   2. Arma un grafo (puntos y tramos) y saca los tramos sueltos que no cierran nada.
//   3. Recorre las "caras" del grafo: cada cara positiva es un recinto cerrado.
//   4. Para la superficie, corre cada lado hacia adentro medio espesor de muro (cara interior, no eje).
// El resultado se guarda y solo se recalcula cuando cambian los muros o las líneas.

import { doc, isSeg } from './doc.js';
import { dist, distToSeg, lerp, signedArea, pointInPoly, segIntersect, insetPoly } from './geom.js';

const EPS = 1e-4; // 0,1 mm: dos puntos más cerca que esto son el mismo

let cacheKey = '';
let cacheFaces = [];

const keyOf = (p) => `${Math.round(p.x / EPS)},${Math.round(p.y / EPS)}`;

function segments() {
  return doc.elements.filter(isSeg).map((e) => ({ a: e.a, b: e.b, t: e.type === 'wall' ? e.t : 0 }));
}

// Todas las caras cerradas del dibujo: [{ pts (eje), inner (cara interior), area }]
export function faces() {
  const segs = segments();
  const key = segs.map((s) => `${s.a.x},${s.a.y},${s.b.x},${s.b.y},${s.t}`).join(';');
  if (key === cacheKey) return cacheFaces;
  cacheKey = key;
  cacheFaces = computeFaces(segs);
  return cacheFaces;
}

// El recinto más chico que contiene el punto p, o null si p no está en un lugar cerrado.
export function roomAt(p) {
  let best = null;
  for (const f of faces()) {
    if (pointInPoly(p, f.pts) && (!best || f.raw < best.raw)) best = f;
  }
  return best;
}

function computeFaces(segs) {
  // 1. Cortes de cada segmento (posiciones de 0 a 1)
  const cuts = segs.map(() => [0, 1]);
  for (let i = 0; i < segs.length; i++) {
    const A = segs[i];
    const lenA = dist(A.a, A.b);
    if (lenA < EPS) continue;
    for (let j = i + 1; j < segs.length; j++) {
      const B = segs[j];
      const lenB = dist(B.a, B.b);
      if (lenB < EPS) continue;
      const hit = segIntersect(A.a, A.b, B.a, B.b);
      if (hit) {
        const ea = EPS / lenA, eb = EPS / lenB;
        if (hit.t > -ea && hit.t < 1 + ea && hit.u > -eb && hit.u < 1 + eb) {
          cuts[i].push(Math.min(1, Math.max(0, hit.t)));
          cuts[j].push(Math.min(1, Math.max(0, hit.u)));
        }
      } else {
        // Paralelos: si un extremo cae sobre el otro, se corta ahí.
        for (const [S, T, k] of [[A, B, i], [B, A, j]]) {
          const len = dist(S.a, S.b);
          for (const p of [T.a, T.b]) {
            if (distToSeg(p, S.a, S.b) < EPS) {
              const t = ((p.x - S.a.x) * (S.b.x - S.a.x) + (p.y - S.a.y) * (S.b.y - S.a.y)) / (len * len);
              cuts[k].push(Math.min(1, Math.max(0, t)));
            }
          }
        }
      }
    }
  }

  // 2. Grafo
  const verts = new Map(); // clave -> { p, nb: Map(clave vecino -> espesor) }
  const vert = (p) => {
    const k = keyOf(p);
    if (!verts.has(k)) verts.set(k, { k, p, nb: new Map() });
    return verts.get(k);
  };
  segs.forEach((s, i) => {
    const ts = [...new Set(cuts[i].map((t) => Math.round(t * 1e7) / 1e7))].sort((x, y) => x - y);
    for (let n = 1; n < ts.length; n++) {
      const u = vert(lerp(s.a, s.b, ts[n - 1])), v = vert(lerp(s.a, s.b, ts[n]));
      if (u === v) continue;
      u.nb.set(v.k, Math.max(u.nb.get(v.k) || 0, s.t));
      v.nb.set(u.k, Math.max(v.nb.get(u.k) || 0, s.t));
    }
  });

  // Sacar tramos sueltos (puntas que no cierran nada), repetidamente.
  let pruned = true;
  while (pruned) {
    pruned = false;
    for (const v of verts.values()) {
      if (v.nb.size <= 1) {
        for (const k of v.nb.keys()) verts.get(k).nb.delete(v.k);
        verts.delete(v.k);
        pruned = true;
      }
    }
  }

  // Vecinos ordenados por ángulo
  for (const v of verts.values()) {
    v.order = [...v.nb.keys()].sort((x, y) => ang(v, verts.get(x)) - ang(v, verts.get(y)));
  }

  // 3. Recorrer caras: desde u->v, seguir por el vecino anterior a u alrededor de v.
  const used = new Set();
  const out = [];
  for (const u of verts.values()) {
    for (const vk of u.order) {
      if (used.has(u.k + '>' + vk)) continue;
      const cyc = [];
      let a = u, b = verts.get(vk);
      let guard = 0;
      while (!used.has(a.k + '>' + b.k) && guard++ < 10000) {
        used.add(a.k + '>' + b.k);
        cyc.push(a);
        const i = b.order.indexOf(a.k);
        const nk = b.order[(i - 1 + b.order.length) % b.order.length];
        a = b;
        b = verts.get(nk);
      }
      if (cyc.length < 3) continue;
      const pts = cyc.map((v) => v.p);
      const raw = signedArea(pts);
      if (raw <= 1e-9) continue; // cara exterior o degenerada
      // 4. Cara interior: cada lado se corre medio espesor de su muro.
      const d = cyc.map((v, i) => v.nb.get(cyc[(i + 1) % cyc.length].k) / 2);
      let inner = d.some((x) => x > 0) ? insetPoly(pts, d) : pts;
      let area = signedArea(inner);
      if (!(area > 0) || area > raw) { inner = pts; area = raw; }
      out.push({ pts, inner, raw, area });
    }
  }
  return out;
}

const ang = (v, w) => Math.atan2(w.p.y - v.p.y, w.p.x - v.p.x);
