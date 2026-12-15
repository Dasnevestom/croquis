// Entrada: Apple Pencil, dedos, mouse y rueda. Cada herramienta es un "gesto" que empieza, se mueve y termina.
//
// Reglas de los gestos:
//   - El lápiz (Apple Pencil) o el mouse dibujan con la herramienta elegida.
//   - Uno o dos dedos mueven y hacen zoom (salvo que esté activado "Dibujar con dedo").
//   - Mientras el Pencil dibuja se ignoran los toques: así la palma apoyada no molesta.
//   - Toque con dos dedos = deshacer; con tres = rehacer.

import { doc, settings, cam, view, begin, commit, cancel, undo, redo, findEl, saveCam, isSeg } from './doc.js';
import { roomAt } from './rooms.js';
import { R, overlay, s2w, w2s, invalidate, request, snapStep, strokePx } from './render.js';
import { dist, distToSeg, segCircle, lerp, roundTo, cleanPt, dirFromAngle, maxDeviation, uid, DEG } from './geom.js';

// Funciones que completa app.js (para no tener dependencias circulares).
export const ui = {
  openLineDialog: () => {},
  openRoomPanel: () => {},
  closeSheet: () => {},
  selectionChanged: () => {},
  camChanged: () => {},
  notify: () => {},
};

const HOLD_MS = 450;       // tiempo quieto al final de un trazo para convertirlo en recta
const MIN_ZOOM = 4, MAX_ZOOM = 20000;

let g = null;              // gesto activo
let penSeen = false;
const touches = new Map(); // dedos apoyados: id -> { x, y, sx, sy }
let multiTap = null;       // para detectar toque con dos o tres dedos
let mousePan = null;
let spaceDown = false;

export function initInput(canvas) {
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('pointerleave', () => { if (!g && overlay.eraser) { overlay.eraser = null; request(); } });
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // Safari: que el pellizco no haga zoom a la página entera.
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => { if (e.code === 'Space' && !e.repeat) spaceDown = true; });
  window.addEventListener('keyup', (e) => { if (e.code === 'Space') spaceDown = false; });
}

export const isBusy = () => g !== null;

function local(e) {
  const r = R.canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

function capture(e) {
  try { R.canvas.setPointerCapture(e.pointerId); } catch (_) { /* puntero ya liberado */ }
}

// ---------- Eventos ----------
function onDown(e) {
  const p = local(e);

  if (e.pointerType === 'pen') {
    penSeen = true;
    // Si la palma ya estaba apoyada, deja de mover la vista.
    touches.clear();
    multiTap = null;
  }

  if (e.pointerType === 'touch') {
    if (g && g.ptype !== 'touch') return; // palma mientras dibuja el Pencil
    touches.set(e.pointerId, { x: p.x, y: p.y, sx: p.x, sy: p.y });
    capture(e);
    if (touches.size >= 2) {
      if (g && g.ptype === 'touch') abortGesture();
      if (touches.size === 2 && !multiTap) multiTap = { t: performance.now(), moved: false, n: 2 };
      else if (multiTap) multiTap.n = Math.max(multiTap.n, touches.size);
      return;
    }
    if (settings.fingerDraw && !g) startGesture(e, p);
    return;
  }

  if (e.pointerType === 'mouse' && (e.button === 1 || e.button === 2 || spaceDown)) {
    mousePan = { id: e.pointerId, x: p.x, y: p.y };
    capture(e);
    return;
  }
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (g) return;
  capture(e);
  startGesture(e, p);
}

function onMove(e) {
  const p = local(e);

  if (mousePan && e.pointerId === mousePan.id) {
    cam.ox += p.x - mousePan.x;
    cam.oy += p.y - mousePan.y;
    mousePan.x = p.x; mousePan.y = p.y;
    camChanged();
    return;
  }

  if (g && g.id === e.pointerId) {
    if (touches.has(e.pointerId)) Object.assign(touches.get(e.pointerId), p);
    gestureMove(e, p);
    return;
  }

  if (e.pointerType === 'touch') {
    if (touches.has(e.pointerId)) navMove(e.pointerId, p);
    return;
  }

  // Lápiz flotando (iPad con hover) o mouse sin apretar: mostrar la goma.
  if (!g && settings.tool === 'eraser') {
    overlay.eraser = { x: p.x, y: p.y, r: settings.eraserR };
    request();
  }
}

function onUp(e) {
  if (mousePan && e.pointerId === mousePan.id) { mousePan = null; return; }

  if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
    touches.delete(e.pointerId);
    if (g && g.id === e.pointerId) endGesture(e);
    if (touches.size === 0 && multiTap) {
      const quick = performance.now() - multiTap.t < 350;
      if (quick && !multiTap.moved) {
        if (multiTap.n >= 3) { if (redo()) ui.notify('Rehacer'); }
        else if (undo()) ui.notify('Deshacer');
      }
      multiTap = null;
    }
    return;
  }

  if (g && g.id === e.pointerId) endGesture(e);
}

function onWheel(e) {
  e.preventDefault();
  const p = local(e);
  if (e.ctrlKey) {
    zoomAbout(p.x, p.y, Math.exp(-e.deltaY * 0.01));        // pellizco en trackpad
  } else if (e.deltaMode !== 0 || (Math.abs(e.deltaY) >= 40 && e.deltaX === 0)) {
    zoomAbout(p.x, p.y, Math.exp(-e.deltaY * 0.0015));      // rueda del mouse
  } else {
    cam.ox -= e.deltaX; cam.oy -= e.deltaY;                 // dos dedos en trackpad
  }
  camChanged();
}

// ---------- Navegación con los dedos ----------
function pair() {
  const it = touches.values();
  const a = it.next().value, b = it.next().value;
  if (!b) return { x: a.x, y: a.y, d: 0 };
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
}

function navMove(id, p) {
  const t = touches.get(id);
  const before = pair();
  t.x = p.x; t.y = p.y;
  if (multiTap && Math.hypot(p.x - t.sx, p.y - t.sy) > 10) multiTap.moved = true;
  const after = pair();
  if (before.d > 0 && after.d > 0) zoomAbout(before.x, before.y, after.d / before.d);
  cam.ox += after.x - before.x;
  cam.oy += after.y - before.y;
  camChanged();
}

export function zoomAbout(sx, sy, k) {
  const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, cam.z * k));
  const f = z / cam.z;
  cam.ox = sx - (sx - cam.ox) * f;
  cam.oy = sy - (sy - cam.oy) * f;
  cam.z = z;
}

function camChanged() {
  saveCam();
  invalidate();
  ui.camChanged();
}

// ---------- Gestos de herramienta ----------
function startGesture(e, p) {
  ui.closeSheet();
  const w = s2w(p.x, p.y);
  const tool = settings.tool;
  g = { id: e.pointerId, ptype: e.pointerType, tool, start: p, maxMove: 0, kind: null };

  if (tool === 'pencil' || tool === 'pen') {
    begin();
    g.kind = 'draw';
    g.stroke = { id: uid(), type: 'stroke', tool, w: tool === 'pen' ? settings.penW : settings.pencilW, pts: [] };
    g.screenPts = [p];
    g.holdRef = p;
    addPoint(e, w);
    overlay.stroke = g.stroke;
    armHold();
  } else if (tool === 'eraser') {
    begin();
    g.kind = 'erase';
    g.prevW = w;
    eraseAlong(w, w);
    overlay.eraser = { x: p.x, y: p.y, r: settings.eraserR };
  } else if (tool === 'line' || tool === 'wall') {
    const lab = labelAt(p);
    if (lab) { g = null; select(lab.id); ui.openLineDialog({ mode: 'edit', id: lab.id }); return; }
    const s = snapPoint(w, null);
    g.kind = 'line';
    g.fromLineTool = true;
    overlay.line = tool === 'wall'
      ? { type: 'wall', t: settings.wallT, a: s.p, b: s.p }
      : { a: s.p, b: s.p, tool: 'pen', w: settings.penW };
    overlay.measure = true;
    overlay.snap = s.kind === 'free' ? null : s;
  } else if (tool === 'room') {
    g.kind = 'room-tap';
  } else if (tool === 'select') {
    selectDown(p, w);
  }
  request();
}

function gestureMove(e, p) {
  g.maxMove = Math.max(g.maxMove, Math.hypot(p.x - g.start.x, p.y - g.start.y));
  const w = s2w(p.x, p.y);

  switch (g.kind) {
    case 'draw': {
      const evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
      for (const ce of evs.length ? evs : [e]) {
        const cp = local(ce);
        const last = g.screenPts[g.screenPts.length - 1];
        if (Math.hypot(cp.x - last.x, cp.y - last.y) < 0.8) continue;
        g.screenPts.push(cp);
        addPoint(ce, s2w(cp.x, cp.y));
      }
      if (Math.hypot(p.x - g.holdRef.x, p.y - g.holdRef.y) > 4) { g.holdRef = p; armHold(); }
      break;
    }
    case 'line': {
      const s = snapPoint(w, overlay.line.a);
      overlay.line.b = s.p;
      overlay.snap = s.kind === 'end' || s.kind === 'mid' ? s : null;
      break;
    }
    case 'erase':
      eraseAlong(g.prevW, w);
      g.prevW = w;
      overlay.eraser = { x: p.x, y: p.y, r: settings.eraserR };
      break;
    case 'handle': {
      const s = snapPoint(w, g.anchor, g.exclude);
      const np = cleanPt(s.p);
      Object.assign(g.el[g.end], np);
      for (const lp of g.linked) Object.assign(lp, np);
      overlay.line = { type: g.el.type, t: g.el.t, a: g.anchor, b: g.el[g.end], tool: g.el.tool, w: g.el.w };
      overlay.snap = s.kind === 'end' || s.kind === 'mid' ? s : null;
      invalidate();
      break;
    }
    case 'move': {
      let dx = w.x - g.startW.x, dy = w.y - g.startW.y;
      if (settings.snap) { const st = snapStep(); dx = roundTo(dx, st); dy = roundTo(dy, st); }
      moveFrom(g.el, g.orig, dx, dy);
      invalidate();
      break;
    }
    case 'pan':
      cam.ox += p.x - g.last.x;
      cam.oy += p.y - g.last.y;
      g.last = p;
      camChanged();
      break;
  }
  request();
}

function endGesture() {
  const gg = g;
  g = null;
  clearTimeout(gg.holdTimer);
  overlay.snap = null;
  overlay.measure = false;

  switch (gg.kind) {
    case 'draw':
      overlay.stroke = null;
      if (gg.stroke.pts.length) doc.elements.push(gg.stroke);
      commit();
      break;
    case 'line': {
      const L = overlay.line;
      overlay.line = null;
      const lenPx = dist(L.a, L.b) * cam.z;
      if (gg.fromLineTool && gg.maxMove < 8) {
        // Toque sin arrastrar: escribir la medida a mano desde ese punto.
        cancel();
        ui.openLineDialog({ mode: 'new', a: L.a, type: L.type === 'wall' ? 'wall' : 'line' });
      } else if (lenPx >= 3) {
        begin();
        const base = { id: uid(), a: cleanPt(L.a), b: cleanPt(L.b), dim: true };
        doc.elements.push(L.type === 'wall'
          ? { ...base, type: 'wall', t: L.t }
          : { ...base, type: 'line', tool: L.tool, w: L.w });
        commit();
      } else {
        cancel();
      }
      break;
    }
    case 'erase':
      if (gg.ptype !== 'mouse') overlay.eraser = null; // el Pencil con hover la vuelve a mostrar
      commit();
      break;
    case 'handle':
      overlay.line = null;
      commit();
      break;
    case 'move':
      commit();
      // Toque sobre el rótulo de un ambiente (sin arrastrar): cambiar el nombre.
      if (gg.el.type === 'room' && gg.maxMove < 8) ui.openRoomPanel(gg.el.id);
      break;
    case 'room-tap':
      if (gg.maxMove < 12) addRoom(s2w(gg.start.x, gg.start.y));
      break;
  }
  invalidate();
}

// Herramienta Superficie: rotula el ambiente cerrado donde se tocó.
function addRoom(w) {
  if (!roomAt(w)) {
    ui.notify('Ese lugar no está cerrado. Tocá adentro de un ambiente con todas sus paredes unidas.', 4000);
    return;
  }
  const n = doc.elements.filter((e) => e.type === 'room').length + 1;
  const room = { id: uid(), type: 'room', p: cleanPt(w), name: `Ambiente ${n}` };
  begin();
  doc.elements.push(room);
  commit();
  select(room.id);
  ui.openRoomPanel(room.id, true);
}

// Un segundo dedo llegó mientras se dibujaba con el dedo: era un pellizco, no un trazo.
function abortGesture() {
  if (!g) return;
  clearTimeout(g.holdTimer);
  overlay.stroke = overlay.line = overlay.snap = overlay.eraser = null;
  overlay.measure = false;
  cancel();
  g = null;
  invalidate();
}

function addPoint(e, w) {
  const pr = e.pointerType === 'pen' ? (e.pressure || 0.5) : 0.5;
  g.stroke.pts.push([w.x, w.y, Math.round(pr * 100) / 100]);
}

// ---------- Trazo a mano -> recta con medida ----------
function armHold() {
  clearTimeout(g.holdTimer);
  const mine = g;
  g.holdTimer = setTimeout(() => straighten(mine), HOLD_MS);
}

function straighten(mine) {
  if (g !== mine || g.kind !== 'draw') return;
  const pts = g.screenPts;
  if (pts.length < 3) return;
  const a = pts[0], b = pts[pts.length - 1];
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 30) return;
  if (maxDeviation(pts) > Math.max(7, len * 0.07)) return; // no era una recta
  const s0 = snapPoint(s2w(a.x, a.y), null);
  const s1 = snapPoint(s2w(b.x, b.y), s0.p);
  g.kind = 'line';
  overlay.stroke = null;
  overlay.line = { a: s0.p, b: s1.p, tool: g.stroke.tool, w: g.stroke.w };
  overlay.measure = true;
  overlay.flash = performance.now();
  request();
}

// ---------- Enganches (imán) ----------
// Devuelve { p, kind } con kind: 'end' (extremo), 'mid' (punto medio), 'grid', 'ortho', 'angle' o 'free'.
// Con ancla (el otro extremo de la línea): engancha el ángulo y redondea la LONGITUD al paso del imán.
export function snapPoint(w, anchor, exclude) {
  if (settings.snap) {
    const tolEnd = 14 / cam.z, tolMid = 10 / cam.z;
    let best = null, bd = tolEnd;
    for (const el of doc.elements) {
      if (!isSeg(el)) continue;
      for (const pt of [el.a, el.b]) {
        if (exclude && exclude.has(pt)) continue;
        const d = dist(w, pt);
        if (d < bd) { bd = d; best = { p: { x: pt.x, y: pt.y }, kind: 'end' }; }
      }
    }
    if (best) return best;
    bd = tolMid;
    for (const el of doc.elements) {
      if (!isSeg(el) || (exclude && (exclude.has(el.a) || exclude.has(el.b)))) continue;
      const m = lerp(el.a, el.b, 0.5);
      const d = dist(w, m);
      if (d < bd) { bd = d; best = { p: m, kind: 'mid' }; }
    }
    if (best) return best;
  }

  if (anchor) {
    const dx = w.x - anchor.x, dy = w.y - anchor.y;
    let L = Math.hypot(dx, dy);
    if (L < 1e-9) return { p: { x: anchor.x, y: anchor.y }, kind: 'free' };
    let ang = Math.atan2(-dy, dx) / DEG;
    let kind = 'free';
    if (settings.angles) {
      const a90 = Math.round(ang / 90) * 90;
      const a15 = Math.round(ang / 15) * 15;
      if (Math.abs(ang - a90) < 7) { ang = a90; kind = 'ortho'; }
      else if (Math.abs(ang - a15) < 3.5) { ang = a15; kind = 'angle'; }
    }
    if (settings.snap) L = roundTo(L, snapStep());
    const d = dirFromAngle(ang);
    return { p: cleanPt({ x: anchor.x + d.x * L, y: anchor.y + d.y * L }), kind };
  }

  if (settings.snap) {
    const st = snapStep();
    return { p: cleanPt({ x: roundTo(w.x, st), y: roundTo(w.y, st) }), kind: 'grid' };
  }
  return { p: w, kind: 'free' };
}

// Extremos de OTRAS líneas que están en el mismo lugar que pt (paredes conectadas).
export function linkedEnds(pt, self) {
  const out = [];
  for (const el of doc.elements) {
    if (el === self || !isSeg(el)) continue;
    if (dist(el.a, pt) < 1e-6) out.push(el.a);
    if (dist(el.b, pt) < 1e-6) out.push(el.b);
  }
  return out;
}

// ---------- Goma ----------
function eraseAlong(w0, w1) {
  const r = settings.eraserR / cam.z;
  const n = Math.max(1, Math.ceil(dist(w0, w1) / (r * 0.5)));
  let changed = false;
  for (let i = 1; i <= n; i++) if (eraseCircle(lerp(w0, w1, i / n), r)) changed = true;
  if (changed) invalidate();
}

const P = (p) => ({ x: p[0], y: p[1] });
const ROOM_R = 30; // radio tocable del rótulo de un ambiente, en px
const halfW = (el) => {
  if (el.type === 'wall') return el.t / 2;
  if (el.type === 'room') return ROOM_R / cam.z;
  return strokePx(el, cam.z, 1) / 2 / cam.z;
};

function eraseCircle(c, r) {
  let changed = false;
  const out = [];
  for (const el of doc.elements) {
    const rr = r + halfW(el);
    if (!hits(el, c, rr)) { out.push(el); continue; }
    changed = true;
    if (view.sel === el.id) select(null);
    if (settings.eraserMode === 'stroke' || el.type === 'room') continue;
    if (el.type === 'stroke') {
      if (el.pts.length < 2) continue;
      for (const piece of clipPolyline(el.pts, c, rr)) out.push({ ...el, id: uid(), pts: piece });
    } else {
      for (const piece of clipPolyline([[el.a.x, el.a.y, 0.5], [el.b.x, el.b.y, 0.5]], c, rr)) {
        const a = P(piece[0]), b = P(piece[piece.length - 1]);
        if (dist(a, b) * cam.z > 1) out.push({ ...el, id: uid(), a: cleanPt(a), b: cleanPt(b) });
      }
    }
  }
  if (changed) doc.elements = out;
  return changed;
}

function hits(el, c, r) {
  if (isSeg(el)) return distToSeg(c, el.a, el.b) < r;
  if (el.type === 'room') return dist(c, el.p) < r;
  const pts = el.pts;
  if (pts.length === 1) return dist(c, P(pts[0])) < r;
  for (let i = 1; i < pts.length; i++) if (distToSeg(c, P(pts[i - 1]), P(pts[i])) < r) return true;
  return false;
}

// Corta una polilínea [[x, y, presión], ...] sacando lo que queda dentro del círculo. Devuelve los pedazos.
function clipPolyline(pts, c, r) {
  const pieces = [];
  let cur = [];
  const inside = (p) => (p[0] - c.x) ** 2 + (p[1] - c.y) ** 2 < r * r;
  const at = (q, p, t) => [q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t, q[2] + (p[2] - q[2]) * t];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (i === 0) { if (!inside(p)) cur.push(p); continue; }
    const q = pts[i - 1];
    const iv = segCircle(P(q), P(p), c, r);
    if (!iv) { cur.push(p); continue; }
    const [t0, t1] = iv;
    if (t0 > 0) cur.push(at(q, p, t0));
    if (cur.length >= 2) pieces.push(cur);
    cur = [];
    if (t1 < 1) cur.push(at(q, p, t1), p);
  }
  if (cur.length >= 2) pieces.push(cur);
  return pieces;
}

// ---------- Seleccionar ----------
export function select(id) {
  if (view.sel === id) return;
  view.sel = id;
  ui.selectionChanged();
  request();
}

function selectDown(p, w) {
  const lab = labelAt(p);
  if (lab) { g = null; select(lab.id); ui.openLineDialog({ mode: 'edit', id: lab.id }); return; }

  const sel = view.sel && findEl(view.sel);
  if (sel && isSeg(sel)) {
    for (const end of ['a', 'b']) {
      const s = w2s(sel[end]);
      if (Math.hypot(s.x - p.x, s.y - p.y) < 24) {
        begin();
        g.kind = 'handle';
        g.el = sel;
        g.end = end;
        g.anchor = sel[end === 'a' ? 'b' : 'a'];
        g.linked = linkedEnds(sel[end], sel);
        g.exclude = new Set([sel[end], ...g.linked]);
        overlay.measure = true;
        return;
      }
    }
  }

  const hit = hitTest(p);
  if (hit) {
    select(hit.id);
    begin();
    g.kind = 'move';
    g.el = hit;
    g.startW = w;
    g.orig = JSON.parse(JSON.stringify(hit));
    return;
  }
  select(null);
  g.kind = 'pan';
  g.last = p;
}

function moveFrom(el, orig, dx, dy) {
  if (isSeg(el)) {
    el.a = cleanPt({ x: orig.a.x + dx, y: orig.a.y + dy });
    el.b = cleanPt({ x: orig.b.x + dx, y: orig.b.y + dy });
  } else if (el.type === 'room') {
    el.p = cleanPt({ x: orig.p.x + dx, y: orig.p.y + dy });
  } else {
    el.pts = orig.pts.map((q) => [q[0] + dx, q[1] + dy, q[2]]);
  }
}

function hitTest(p) {
  const w = s2w(p.x, p.y);
  const tol = 12 / cam.z;
  for (let i = doc.elements.length - 1; i >= 0; i--) {
    const el = doc.elements[i];
    if (hits(el, w, tol + halfW(el))) return el;
  }
  return null;
}

function labelAt(p) {
  for (const l of R.labels) if (Math.hypot(l.x - p.x, l.y - p.y) < l.r) return l;
  return null;
}
