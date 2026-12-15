// Arranque y pantalla: barra de herramientas, opciones, panel de medida, exportar y atajos de teclado.

import {
  doc, settings, cam, view, hooks, load, begin, commit, undo, redo, canUndo, canRedo,
  newDoc, saveSettings, saveDoc, saveCam, findEl, isSeg,
} from './doc.js';
import {
  R, overlay, initRender, invalidate, request, gridSpacing, snapStep, bounds, renderExport, totalArea,
} from './render.js';
import { initInput, ui, select, zoomAbout, isBusy } from './input.js';
import { roomAt } from './rooms.js';
import { fmtLen, fmtAng, fmtArea, fmtStep, parseNum, angleOf, dirFromAngle, dist, cleanPt, uid } from './geom.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const HINTS = {
  select: 'Tocá un elemento para elegirlo y arrastralo para moverlo. En una línea, arrastrá sus extremos para estirarla. Tocá una medida para cambiarla.',
  pencil: 'Lápiz para bocetar: la presión cambia el trazo. Si terminás un trazo y dejás el lápiz quieto, se convierte en una recta con medida.',
  pen: 'Estilógrafo de ancho fijo. Si terminás un trazo y dejás el lápiz quieto, se convierte en una recta con medida.',
  line: 'Arrastrá para trazar una línea y ver su medida. Tocá un punto sin arrastrar para escribir la medida. Tocá una cota para cambiarla.',
  wall: 'Muro: se dibuja por el eje y la cota mide el eje. Tocá un punto sin arrastrar para escribir la medida; con "Crear y seguir" armás el ambiente entero.',
  room: 'Superficie: tocá adentro de un ambiente cerrado para ver sus m² (a cara interior de muros). Se actualiza sola si cambiás las paredes.',
  eraser: 'Goma: borra el trazo entero o, en modo parcial, solo por donde pasás (en un muro abre un hueco).',
};

const PEN_WIDTHS = [0.1, 0.2, 0.3, 0.5, 0.8];
const WALL_THICK = [0.1, 0.15, 0.2, 0.3];
const ROOM_NAMES = ['Living', 'Comedor', 'Cocina', 'Dormitorio', 'Baño', 'Toilette', 'Lavadero', 'Pasillo', 'Estar', 'Estudio', 'Garage', 'Galería'];
const PENCIL_WIDTHS = [[0.3, 'Fino'], [0.5, 'Medio'], [0.9, 'Grueso']];
const ERASER_SIZES = [[8, 'Chica'], [14, 'Media'], [28, 'Grande']];

// ---------- Arranque ----------
load();
const canvas = $('#canvas');
initRender(canvas);
initInput(canvas);
if (!cam.ready) { cam.ox = R.w / 2; cam.oy = R.h / 2; cam.ready = true; }

hooks.changed = () => {
  invalidate();
  updateUndo();
  updateSelbar();
};

ui.openLineDialog = openSheet;
ui.openRoomPanel = openRoomPanel;
ui.closeSheet = () => { closeSheet(); closeRoomPanel(); };
ui.selectionChanged = updateSelbar;
ui.camChanged = () => {};
ui.notify = (t, ms = 900) => showHint(t, ms);

R.onFrame = updateStatus;

// ---------- Herramientas ----------
function setTool(t) {
  settings.tool = t;
  saveSettings();
  if (t !== 'select') select(null);
  overlay.eraser = null;
  $$('.tool').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
  renderToolOptions();
  showHint(HINTS[t]);
  request();
}

$$('.tool').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));

function renderToolOptions() {
  const box = $('#tool-options');
  const t = settings.tool;
  let html = '';
  const opt = (attr, val, on, inner) => `<button class="opt${on ? ' on' : ''}" ${attr}="${val}">${inner}</button>`;
  if (t === 'pen' || t === 'line') {
    html += '<div class="opt-title">Grosor mm</div>';
    for (const w of PEN_WIDTHS) {
      html += opt('data-penw', w, settings.penW === w,
        `<span class="swatch" style="height:${Math.max(1, w * 6)}px"></span>${String(w).replace('.', ',')}`);
    }
  } else if (t === 'wall') {
    html += '<div class="opt-title">Espesor</div>';
    for (const w of WALL_THICK) {
      html += opt('data-wallt', w, settings.wallT === w,
        `<span class="swatch" style="height:${Math.round(w * 40)}px;width:8px"></span>${Math.round(w * 100)} cm`);
    }
  } else if (t === 'pencil') {
    html += '<div class="opt-title">Trazo</div>';
    for (const [w, name] of PENCIL_WIDTHS) html += opt('data-pencilw', w, settings.pencilW === w, name);
  } else if (t === 'eraser') {
    html += '<div class="opt-title">Borra</div>';
    html += opt('data-emode', 'stroke', settings.eraserMode === 'stroke', 'Trazo');
    html += opt('data-emode', 'partial', settings.eraserMode === 'partial', 'Parcial');
    html += '<div class="opt-title">Tamaño</div>';
    for (const [r, name] of ERASER_SIZES) html += opt('data-er', r, settings.eraserR === r, name);
  }
  box.innerHTML = html;
}

$('#tool-options').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.penw) settings.penW = Number(b.dataset.penw);
  if (b.dataset.pencilw) settings.pencilW = Number(b.dataset.pencilw);
  if (b.dataset.wallt) settings.wallT = Number(b.dataset.wallt);
  if (b.dataset.emode) settings.eraserMode = b.dataset.emode;
  if (b.dataset.er) settings.eraserR = Number(b.dataset.er);
  saveSettings();
  renderToolOptions();
});

// ---------- Barra superior ----------
function updateToggles() {
  $$('[data-toggle]').forEach((b) => b.classList.toggle('on', !!settings[b.dataset.toggle]));
}

$$('[data-toggle]').forEach((b) => b.addEventListener('click', () => {
  const k = b.dataset.toggle;
  settings[k] = !settings[k];
  saveSettings();
  updateToggles();
  invalidate();
  if (k === 'fingerDraw') showHint(settings.fingerDraw
    ? 'Ahora un dedo dibuja. Con dos dedos seguís moviendo y haciendo zoom.'
    : 'Un dedo mueve el plano; el Apple Pencil dibuja.');
}));

const selStep = $('#sel-step');
const selScale = $('#sel-scale');

selStep.addEventListener('change', () => { settings.snapStep = selStep.value; saveSettings(); request(); });
selScale.addEventListener('change', () => { doc.scale = Number(selScale.value); saveDoc(); invalidate(); });

$('#btn-undo').addEventListener('click', () => undo());
$('#btn-redo').addEventListener('click', () => redo());
$('#btn-fit').addEventListener('click', fitView);
$('#btn-export').addEventListener('click', exportPng);
$('#btn-new').addEventListener('click', () => {
  if (!doc.elements.length) return;
  if (confirm('¿Empezar un dibujo nuevo? Se puede recuperar con Deshacer.')) newDoc();
});

function updateUndo() {
  $('#btn-undo').disabled = !canUndo();
  $('#btn-redo').disabled = !canRedo();
}

function fitView() {
  const b = bounds();
  if (!b) {
    cam.z = 160; cam.ox = R.w / 2; cam.oy = R.h / 2;
  } else {
    const pad = 60;
    const bw = Math.max(b.x1 - b.x0, 0.5), bh = Math.max(b.y1 - b.y0, 0.5);
    cam.z = Math.min((R.w - pad * 2) / bw, (R.h - pad * 2) / bh);
    zoomAbout(0, 0, 1); // respeta los límites de zoom
    cam.ox = R.w / 2 - ((b.x0 + b.x1) / 2) * cam.z;
    cam.oy = R.h / 2 - ((b.y0 + b.y1) / 2) * cam.z;
  }
  saveCam();
  invalidate();
}

async function exportPng() {
  const c = renderExport();
  if (!c) { showHint('Todavía no hay nada para exportar.'); return; }
  const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
  const name = `croquis-${new Date().toISOString().slice(0, 10)}.png`;
  const file = new File([blob], name, { type: 'image/png' });
  // En el iPad abre el menú Compartir (Guardar imagen, Archivos, Mail...).
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Croquis' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// ---------- Estado y avisos ----------
let lastStatus = '';
function updateStatus() {
  const { minor } = gridSpacing();
  const parts = [];
  if (settings.grid) parts.push(`Cuadro ${fmtStep(minor)}`);
  if (settings.snap) parts.push(`Imán ${fmtStep(snapStep())}`);
  parts.push(`1:${doc.scale}`);
  const { total, count } = totalArea();
  if (count) parts.push(`${count === 1 ? '1 ambiente' : `${count} ambientes`}: ${fmtArea(total)} m²`);
  const s = parts.join(' · ');
  if (s !== lastStatus) { $('#status').textContent = s; lastStatus = s; }
}

let hintTimer = 0;
function showHint(text, ms = 6000) {
  const h = $('#hint');
  h.textContent = text;
  h.classList.remove('fade');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => h.classList.add('fade'), ms);
}

// ---------- Barra de selección ----------
function updateSelbar() {
  const el = view.sel && findEl(view.sel);
  $('#selbar').classList.toggle('hidden', !el);
  if (!el) return;
  const seg = isSeg(el);
  $('#sel-edit').classList.toggle('hidden', !seg);
  $('#sel-dim').classList.toggle('hidden', !seg);
  $('#sel-name').classList.toggle('hidden', el.type !== 'room');
  if (seg) $('#sel-dim').textContent = el.dim === false ? 'Mostrar cota' : 'Ocultar cota';
}

$('#sel-edit').addEventListener('click', () => view.sel && openSheet({ mode: 'edit', id: view.sel }));
$('#sel-name').addEventListener('click', () => view.sel && openRoomPanel(view.sel));
$('#sel-dim').addEventListener('click', () => {
  const el = findEl(view.sel);
  if (!el) return;
  begin();
  el.dim = el.dim === false;
  commit();
});
$('#sel-delete').addEventListener('click', deleteSelected);

function deleteSelected() {
  if (!view.sel) return;
  begin();
  doc.elements = doc.elements.filter((e) => e.id !== view.sel);
  view.sel = null;
  commit();
}

// ---------- Panel de medida ----------
// Con teclado propio: el del iPad taparía medio plano.
const sheet = { open: false, mode: 'new', type: 'line', a: null, id: null, field: 'len', fresh: true, end: 'b', vals: { len: '', ang: '0' } };
let lastNew = { len: '', ang: '0' };

function openSheet(o) {
  closeRoomPanel();
  sheet.open = true;
  sheet.mode = o.mode;
  sheet.field = 'len';
  sheet.fresh = true;
  sheet.end = 'b';
  if (o.mode === 'new') {
    sheet.a = o.a;
    sheet.type = o.type || 'line';
    sheet.vals = { ...lastNew };
  } else {
    const el = findEl(o.id);
    if (!el || !isSeg(el)) return;
    sheet.id = o.id;
    sheet.type = el.type;
    sheet.vals = { len: fmtLen(dist(el.a, el.b)), ang: fmtAng(angleOf(el.a, el.b)) };
  }
  $('#sheet').className = `mode-${o.mode}`;
  $('#sheet-title').textContent = o.mode === 'edit' ? 'Cambiar medida' : sheet.type === 'wall' ? 'Nuevo muro' : 'Nueva línea';
  $('#sheet-ok').textContent = o.mode === 'new' ? 'Crear' : 'Aplicar';
  renderSheet();
}

function closeSheet() {
  if (!sheet.open) return;
  sheet.open = false;
  $('#sheet').classList.add('hidden');
  overlay.line = null;
  request();
}

function renderSheet() {
  $('#f-len').textContent = sheet.vals.len || '—';
  $('#f-ang').textContent = sheet.vals.ang || '0';
  $$('.field').forEach((f) => {
    const on = f.dataset.field === sheet.field;
    f.classList.toggle('active', on);
    f.classList.toggle('fresh', on && sheet.fresh);
  });
  const ang = parseNum(sheet.vals.ang);
  $$('.dirs [data-ang]').forEach((b) => b.classList.toggle('on', Number(b.dataset.ang) === ang));
  $$('.seg [data-end]').forEach((b) => b.classList.toggle('on', b.dataset.end === sheet.end));
  previewSheet();
}

// Geometría que resultaría de lo escrito (o null si la longitud no es válida).
function sheetGeometry() {
  const L = parseNum(sheet.vals.len);
  const A = parseNum(sheet.vals.ang);
  if (!(L > 0) || L > 100000) return null;
  const d = dirFromAngle(Number.isFinite(A) ? A : 0);
  if (sheet.mode === 'new') {
    const a = sheet.a;
    return { a, b: cleanPt({ x: a.x + d.x * L, y: a.y + d.y * L }) };
  }
  const el = findEl(sheet.id);
  if (!el) return null;
  if (sheet.end === 'b') return { a: el.a, b: cleanPt({ x: el.a.x + d.x * L, y: el.a.y + d.y * L }) };
  return { a: cleanPt({ x: el.b.x - d.x * L, y: el.b.y - d.y * L }), b: el.b };
}

function previewSheet() {
  const geo = sheetGeometry();
  const el = sheet.mode === 'edit' && findEl(sheet.id);
  const t = el ? el.t : settings.wallT;
  overlay.line = !geo ? null
    : sheet.type === 'wall' ? { type: 'wall', t, a: geo.a, b: geo.b }
    : { a: geo.a, b: geo.b, tool: 'preview', w: settings.penW };
  request();
}

function sheetKey(k) {
  const f = sheet.field;
  let v = sheet.vals[f];
  if (k === 'back') {
    v = sheet.fresh ? '' : v.slice(0, -1);
  } else if (k === ',') {
    if (sheet.fresh) v = '0,';
    else if (!v.includes(',')) v = (v || '0') + ',';
  } else if (/^\d$/.test(k)) {
    v = sheet.fresh ? k : (v === '0' ? k : v + k);
  } else {
    return;
  }
  if (v.length > 9) return;
  sheet.vals[f] = v;
  sheet.fresh = false;
  renderSheet();
}

function applySheet(keepGoing) {
  const geo = sheetGeometry();
  if (!geo) { showHint('Escribí una longitud mayor que cero.', 2500); return; }
  if (sheet.mode === 'new') {
    begin();
    const base = { id: uid(), a: cleanPt(geo.a), b: geo.b, dim: true };
    doc.elements.push(sheet.type === 'wall'
      ? { ...base, type: 'wall', t: settings.wallT }
      : { ...base, type: 'line', tool: 'pen', w: settings.penW });
    commit();
    lastNew = { len: sheet.vals.len, ang: sheet.vals.ang };
    if (keepGoing) {
      // La próxima línea arranca donde terminó esta (ideal para ir cerrando un ambiente).
      sheet.a = geo.b;
      sheet.field = 'len';
      sheet.fresh = true;
      renderSheet();
      return;
    }
  } else {
    const el = findEl(sheet.id);
    begin();
    stretchEnd(el, sheet.end, sheet.end === 'b' ? geo.b : geo.a);
    commit();
  }
  closeSheet();
}

// Cambiar la medida de una pared estira el ambiente: las paredes unidas a ese extremo se trasladan
// enteras (siguen rectas) y lo que está unido a su otra punta se alarga para no despegarse.
// Ej.: rectángulo de 3,00 x 2,00, se cambia arriba a 4,25 -> queda de 4,25 x 2,00.
function stretchEnd(el, endKey, target) {
  const old = { ...el[endKey] };
  const dx = target.x - old.x, dy = target.y - old.y;
  const moved = new Set([el]);
  for (const other of doc.elements) {
    if (!isSeg(other) || other === el) continue;
    const k = dist(other.a, old) < 1e-6 ? 'a' : dist(other.b, old) < 1e-6 ? 'b' : null;
    if (!k) continue;
    const far = k === 'a' ? 'b' : 'a';
    const farOld = { ...other[far] };
    other[k] = cleanPt(target);
    other[far] = cleanPt({ x: farOld.x + dx, y: farOld.y + dy });
    moved.add(other);
    for (const third of doc.elements) {
      if (!isSeg(third) || moved.has(third)) continue;
      for (const kk of ['a', 'b']) if (dist(third[kk], farOld) < 1e-6) third[kk] = { ...other[far] };
    }
  }
  el[endKey] = cleanPt(target);
}

$('#sheet').addEventListener('pointerdown', (e) => e.stopPropagation());
$$('.field').forEach((f) => f.addEventListener('click', () => {
  sheet.field = f.dataset.field;
  sheet.fresh = true;
  renderSheet();
}));
$$('.keypad button').forEach((b) => b.addEventListener('click', () => sheetKey(b.dataset.key)));
$$('.dirs [data-ang]').forEach((b) => b.addEventListener('click', () => {
  sheet.vals.ang = b.dataset.ang;
  if (sheet.field === 'ang') sheet.fresh = true;
  renderSheet();
}));
$$('.seg [data-end]').forEach((b) => b.addEventListener('click', () => { sheet.end = b.dataset.end; renderSheet(); }));
$('#sheet-ok').addEventListener('click', () => applySheet(false));
$('#sheet-next').addEventListener('click', () => applySheet(true));
$('#sheet-close').addEventListener('click', closeSheet);

// ---------- Panel del ambiente (nombre) ----------
const roomPanel = { id: null };

function openRoomPanel(id, isNew = false) {
  const el = findEl(id);
  if (!el || el.type !== 'room') return;
  closeSheet();
  roomPanel.id = id;
  const f = roomAt(el.p);
  $('#room-area').textContent = f ? `${fmtArea(f.area)} m²` : 'sin cerrar';
  $('#room-name').value = el.name || '';
  $('#room-chips').innerHTML = ROOM_NAMES
    .map((n) => `<button data-name="${n}" class="${n === el.name ? 'on' : ''}">${n}</button>`).join('');
  $('#roompanel').classList.remove('hidden');
  $('#room-title').textContent = isNew ? 'Ambiente nuevo' : 'Ambiente';
}

function closeRoomPanel() {
  roomPanel.id = null;
  $('#roompanel').classList.add('hidden');
}

function setRoomName(name) {
  const el = findEl(roomPanel.id);
  if (!el) return;
  const clean = name.trim().slice(0, 40) || 'Ambiente';
  if (clean === el.name) return;
  begin();
  el.name = clean;
  commit();
}

$('#roompanel').addEventListener('pointerdown', (e) => e.stopPropagation());
$('#room-chips').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  setRoomName(b.dataset.name);
  closeRoomPanel();
});
$('#room-name').addEventListener('change', (e) => setRoomName(e.target.value));
$('#room-name').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { setRoomName(e.target.value); e.target.blur(); closeRoomPanel(); }
});
$('#room-ok').addEventListener('click', () => { setRoomName($('#room-name').value); closeRoomPanel(); });
$('#room-close').addEventListener('click', closeRoomPanel);
$('#room-delete').addEventListener('click', () => {
  view.sel = roomPanel.id;
  deleteSelected();
  closeRoomPanel();
});

// ---------- Teclado (iPad con teclado o computadora) ----------
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  if (mod) return;

  if (sheet.open) {
    if (/^\d$/.test(e.key)) sheetKey(e.key);
    else if (e.key === ',' || e.key === '.') sheetKey(',');
    else if (e.key === 'Backspace') sheetKey('back');
    else if (e.key === 'Tab') { e.preventDefault(); sheet.field = sheet.field === 'len' ? 'ang' : 'len'; sheet.fresh = true; renderSheet(); }
    else if (e.key === 'Enter') applySheet(e.shiftKey);
    else if (e.key === 'Escape') closeSheet();
    return;
  }
  if (isBusy()) return;
  const keys = { v: 'select', p: 'pencil', b: 'pen', l: 'line', m: 'wall', s: 'room', e: 'eraser' };
  const t = keys[e.key.toLowerCase()];
  if (t) { setTool(t); return; }
  if (e.key === 'Delete' || e.key === 'Backspace') deleteSelected();
  else if (e.key === 'Escape') select(null);
  else if (e.key === 'f') fitView();
});

// ---------- Inicio ----------
selStep.value = settings.snapStep;
selScale.value = String(doc.scale);
updateToggles();
updateUndo();
setTool(settings.tool);
showHint(`${HINTS[settings.tool]}  ·  Dos dedos: mover y zoom. Toque con dos dedos: deshacer.`, 9000);
invalidate();

// Acceso desde la consola para depurar.
window.croquis = { doc, cam, settings, view, R };

// Funciona sin internet una vez instalada (solo en https o localhost).
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
