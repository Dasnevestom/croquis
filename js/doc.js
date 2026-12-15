// Estado del dibujo: elementos, ajustes, cámara, deshacer/rehacer y guardado local.
//
// Elementos (coordenadas en metros):
//   trazo: { id, type: 'stroke', tool: 'pencil' | 'pen', w: grosor en mm de papel, pts: [[x, y, presión], ...] }
//   línea: { id, type: 'line',   tool: 'pencil' | 'pen', w: grosor en mm de papel, a: {x, y}, b: {x, y}, dim: true }
//   muro:  { id, type: 'wall',   t: espesor en metros, a: {x, y}, b: {x, y} (eje del muro), dim: true }
//   ambiente: { id, type: 'room', p: {x, y} (dónde va el rótulo), name } — la superficie se calcula sola (rooms.js)
//
// El grosor está en mm "de papel": en pantalla se multiplica por la escala (1:50, 1:100...),
// así un estilógrafo 0,3 dibuja lo mismo que en una lámina impresa a esa escala.

const KEY_DOC = 'croquis.doc.v1';
const KEY_SET = 'croquis.settings.v1';
const KEY_CAM = 'croquis.cam.v1';
const MAX_HISTORY = 200;

export const doc = { scale: 50, elements: [] };

export const settings = {
  tool: 'pen',
  penW: 0.3,        // estilógrafo, mm
  pencilW: 0.5,     // lápiz, mm
  wallT: 0.15,      // espesor de muro, m
  eraserMode: 'stroke', // 'stroke' borra el trazo entero, 'partial' solo lo que toca
  eraserR: 14,      // radio de la goma en px de pantalla
  grid: true,
  snap: true,
  angles: true,
  fingerDraw: false,
  snapStep: 'auto',
};

// Cámara: pantalla = mundo * z + (ox, oy). z = píxeles por metro.
export const cam = { z: 160, ox: 0, oy: 0, ready: false };

// Selección actual (id de elemento o null).
export const view = { sel: null };

export const hooks = { changed: () => {} };

const undoStack = [];
const redoStack = [];
let pending = null;

const snapshot = () => JSON.stringify(doc.elements);

// Elementos con dos extremos a y b (se enganchan, se acotan y se estiran igual).
export const isSeg = (el) => el.type === 'line' || el.type === 'wall';

export function findEl(id) {
  return doc.elements.find((e) => e.id === id) || null;
}

// Empezar un cambio: se guarda cómo estaba para poder deshacer.
export function begin() {
  if (pending === null) pending = snapshot();
}

// Terminar un cambio: si algo cambió, queda en el historial.
export function commit() {
  if (pending === null) return;
  const now = snapshot();
  if (now !== pending) {
    undoStack.push(pending);
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack.length = 0;
    saveDoc();
  }
  pending = null;
  hooks.changed();
}

// Cancelar un cambio a medio hacer (vuelve todo como estaba).
export function cancel() {
  if (pending === null) return;
  doc.elements = JSON.parse(pending);
  pending = null;
  hooks.changed();
}

export function undo() {
  if (pending !== null || !undoStack.length) return false;
  redoStack.push(snapshot());
  doc.elements = JSON.parse(undoStack.pop());
  if (view.sel && !findEl(view.sel)) view.sel = null;
  saveDoc();
  hooks.changed();
  return true;
}

export function redo() {
  if (pending !== null || !redoStack.length) return false;
  undoStack.push(snapshot());
  doc.elements = JSON.parse(redoStack.pop());
  if (view.sel && !findEl(view.sel)) view.sel = null;
  saveDoc();
  hooks.changed();
  return true;
}

export const canUndo = () => undoStack.length > 0;
export const canRedo = () => redoStack.length > 0;

export function newDoc() {
  begin();
  doc.elements = [];
  view.sel = null;
  commit();
}

// ---------- Guardado local (queda en el iPad, también sin internet) ----------
let saveTimer = 0;
function writeDoc() {
  clearTimeout(saveTimer);
  saveTimer = 0;
  try { localStorage.setItem(KEY_DOC, JSON.stringify(doc)); } catch (e) { console.warn('No se pudo guardar', e); }
}

export function saveDoc() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(writeDoc, 300);
}

// Si se cierra la app o se pasa a otra justo después de un cambio, se guarda igual.
function flush() { if (saveTimer) writeDoc(); }
window.addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

export function saveSettings() {
  try { localStorage.setItem(KEY_SET, JSON.stringify(settings)); } catch (e) { /* sin espacio */ }
}

let camTimer = 0;
export function saveCam() {
  clearTimeout(camTimer);
  camTimer = setTimeout(() => {
    try { localStorage.setItem(KEY_CAM, JSON.stringify({ z: cam.z, ox: cam.ox, oy: cam.oy })); } catch (e) { /* nada */ }
  }, 400);
}

export function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY_DOC) || 'null');
    if (d && Array.isArray(d.elements)) {
      doc.elements = d.elements;
      doc.scale = d.scale || 50;
    }
    const s = JSON.parse(localStorage.getItem(KEY_SET) || 'null');
    if (s) Object.assign(settings, s);
    const c = JSON.parse(localStorage.getItem(KEY_CAM) || 'null');
    if (c && c.z > 0) { Object.assign(cam, c); cam.ready = true; }
  } catch (e) {
    console.warn('Datos guardados ilegibles, se empieza de cero', e);
  }
}
