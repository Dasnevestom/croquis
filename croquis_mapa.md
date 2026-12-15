# Mapa de código: Croquis

Generado el 2026-12-15. Un bloque por archivo de js/.

## app.js

- huella: `61315864b4` | líneas: 412 | funciones: 21

### Secciones
- L26: Arranque
- L47: Herramientas
- L96: Barra superior
- L165: Estado y avisos
- L186: Barra de selección
- L215: Panel de medida
- L370: Teclado (iPad con teclado o computadora)
- L396: Inicio

### Constantes
- `HINTS` L14
- `PEN_WIDTHS` L22
- `PENCIL_WIDTHS` L23
- `ERASER_SIZES` L24

### Funciones (línea · la llaman · llama a)
- `$` L11-11 · ← — · → —
- `$$` L12-47 · ← — · → closeSheet, showHint, updateSelbar, updateUndo
- `setTool` L48-60 · ← stretchEnd · → renderToolOptions, showHint
- `renderToolOptions` L61-64 · ← opt, setTool · → —
- `opt` L65-96 · ← — · → renderToolOptions
- `updateToggles` L97-126 · ← stretchEnd · → showHint
- `updateUndo` L127-131 · ← $$, stretchEnd · → —
- `fitView` L132-147 · ← stretchEnd · → —
- `exportPng` L148-166 · ← — · → showHint
- `updateStatus` L167-177 · ← — · → —
- `showHint` L178-186 · ← $$, applySheet, exportPng, setTool, stretchEnd, updateToggles · → —
- `updateSelbar` L187-206 · ← $$ · → openSheet
- `deleteSelected` L207-219 · ← stretchEnd · → —
- `openSheet` L220-240 · ← updateSelbar · → renderSheet
- `closeSheet` L241-248 · ← $$, applySheet, stretchEnd · → —
- `renderSheet` L249-263 · ← applySheet, openSheet, sheetKey, stretchEnd · → previewSheet
- `sheetGeometry` L264-278 · ← applySheet, previewSheet · → —
- `previewSheet` L279-284 · ← renderSheet · → sheetGeometry
- `sheetKey` L285-303 · ← stretchEnd · → renderSheet
- `applySheet` L304-331 · ← stretchEnd · → closeSheet, renderSheet, sheetGeometry, showHint, stretchEnd
- `stretchEnd` L332-412 · ← applySheet · → applySheet, closeSheet, deleteSelected, fitView, renderSheet, setTool, sheetKey, showHint, updateToggles, updateUndo

## doc.js

- huella: `6508a199a5` | líneas: 150 | funciones: 16

### Secciones
- L105: Guardado local (queda en el iPad, también sin internet)

### Constantes
- `KEY_DOC` L10
- `KEY_SET` L11
- `KEY_CAM` L12
- `MAX_HISTORY` L13

### Funciones (línea · la llaman · llama a)
- `snapshot` L42-43 · ← begin, commit, redo, undo · → —
- `findEl` L44-48 · ← redo, undo · → —
- `begin` L49-53 · ← newDoc · → snapshot
- `commit` L54-67 · ← newDoc · → saveDoc, snapshot
- `cancel` L68-74 · ← — · → —
- `undo` L75-84 · ← — · → findEl, saveDoc, snapshot
- `redo` L85-94 · ← — · → findEl, saveDoc, snapshot
- `canUndo` L95-95 · ← — · → —
- `canRedo` L96-97 · ← — · → —
- `newDoc` L98-106 · ← — · → begin, commit
- `writeDoc` L107-112 · ← flush · → —
- `saveDoc` L113-118 · ← commit, redo, undo · → —
- `flush` L119-122 · ← — · → writeDoc
- `saveSettings` L123-127 · ← — · → —
- `saveCam` L128-134 · ← — · → —
- `load` L135-150 · ← — · → —

## geom.js

- huella: `dddd096784` | líneas: 92 | funciones: 16

### Secciones
- L62: Formato (coma decimal, como en Argentina)

### Constantes
- `DEG` L4

### Funciones (línea · la llaman · llama a)
- `dist` L6-7 · ← — · → —
- `lerp` L8-9 · ← — · → —
- `roundTo` L10-12 · ← — · → —
- `clean` L13-13 · ← cleanPt · → —
- `cleanPt` L14-16 · ← — · → clean
- `distToSeg` L17-25 · ← maxDeviation · → —
- `segCircle` L26-41 · ← — · → —
- `angleOf` L42-48 · ← — · → —
- `dirFromAngle` L49-54 · ← — · → —
- `maxDeviation` L55-62 · ← — · → distToSeg
- `fmtLen` L63-66 · ← — · → —
- `fmtAng` L67-71 · ← — · → —
- `fmtStep` L72-76 · ← — · → fmtNum
- `fmtNum` L77-80 · ← fmtStep · → —
- `parseNum` L81-87 · ← — · → —
- `uid` L88-92 · ← — · → —

## input.js

- huella: `cac33cbee0` | líneas: 561 | funciones: 34

### Secciones
- L57: Eventos
- L155: Navegación con los dedos
- L189: Gestos de herramienta
- L342: Trazo a mano -> recta con medida
- L367: Enganches (imán)
- L428: Goma
- L493: Seleccionar

### Constantes
- `HOLD_MS` L22
- `MIN_ZOOM` L23

### Funciones (línea · la llaman · llama a)
- `initInput` L32-45 · ← — · → —
- `isBusy` L46-47 · ← — · → —
- `local` L48-52 · ← gestureMove, onDown, onMove, onWheel · → —
- `capture` L53-57 · ← onDown · → —
- `onDown` L58-92 · ← — · → abortGesture, capture, local, startGesture
- `onMove` L93-121 · ← — · → camChanged, gestureMove, local, navMove
- `onUp` L122-141 · ← — · → endGesture
- `onWheel` L142-155 · ← — · → camChanged, local, zoomAbout
- `pair` L156-162 · ← navMove · → —
- `navMove` L163-174 · ← onMove · → camChanged, pair, zoomAbout
- `zoomAbout` L175-182 · ← navMove, onWheel · → —
- `camChanged` L183-189 · ← gestureMove, navMove, onMove, onWheel · → —
- `startGesture` L190-225 · ← onDown · → addPoint, armHold, eraseAlong, labelAt, select, selectDown, snapPoint
- `gestureMove` L226-280 · ← onMove · → addPoint, armHold, camChanged, eraseAlong, local, moveFrom, snapPoint
- `endGesture` L281-326 · ← onUp · → —
- `abortGesture` L327-336 · ← onDown · → —
- `addPoint` L337-342 · ← gestureMove, startGesture · → —
- `armHold` L343-348 · ← gestureMove, startGesture · → straighten
- `straighten` L349-369 · ← armHold · → snapPoint
- `snapPoint` L370-417 · ← gestureMove, startGesture, straighten · → —
- `linkedEnds` L418-428 · ← selectDown · → —
- `eraseAlong` L429-436 · ← gestureMove, startGesture · → eraseCircle
- `P` L437-437 · ← at, eraseCircle, hits · → —
- `halfW` L438-439 · ← eraseCircle, hitTest · → —
- `eraseCircle` L440-462 · ← eraseAlong · → P, clipPolyline, halfW, hits, select
- `hits` L463-471 · ← eraseCircle, hitTest · → P
- `clipPolyline` L472-474 · ← eraseCircle · → —
- `inside` L475-475 · ← at · → —
- `at` L476-493 · ← — · → P, inside
- `select` L494-500 · ← eraseCircle, selectDown, startGesture · → —
- `selectDown` L501-537 · ← startGesture · → hitTest, labelAt, linkedEnds, select
- `moveFrom` L538-546 · ← gestureMove · → —
- `hitTest` L547-556 · ← selectDown · → halfW, hits
- `labelAt` L557-561 · ← selectDown, startGesture · → —

## render.js

- huella: `01fa16e3bf` | líneas: 384 | funciones: 28

### Secciones
- L61: Conversión pantalla <-> mundo
- L87: Ciclo de dibujo
- L115: Cuadrícula
- L139: Elementos
- L231: Capa activa
- L356: Exportar

### Constantes
- `COLORS` L8
- `GRID_STEPS` L19

### Funciones (línea · la llaman · llama a)
- `initRender` L41-49 · ← — · → resize
- `resize` L50-61 · ← initRender · → invalidate
- `w2s` L62-62 · ← drawDim, drawLineEl, drawOverlay, drawSelection, drawSnap · → —
- `s2w` L63-65 · ← drawGrid · → —
- `gridSpacing` L66-74 · ← drawGrid, snapStep · → —
- `snapStep` L75-80 · ← — · → gridSpacing
- `strokePx` L81-87 · ← drawLineEl, drawOverlay, drawSelection, sy · → —
- `invalidate` L88-89 · ← resize · → request
- `request` L90-94 · ← drawOverlay, invalidate · → —
- `draw` L95-115 · ← — · → drawElements, drawGrid, drawOverlay
- `drawGrid` L116-118 · ← draw · → gridSpacing, s2w
- `lines` L119-140 · ← — · → —
- `drawElements` L141-157 · ← draw, renderExport · → drawDim, drawLineEl, drawStroke
- `drawStroke` L158-161 · ← drawElements, drawOverlay · → —
- `sx` L162-162 · ← sy · → —
- `sy` L163-189 · ← — · → strokePx, sx
- `drawLineEl` L190-200 · ← drawElements · → strokePx, w2s
- `drawDim` L201-231 · ← drawElements, drawOverlay · → w2s
- `drawOverlay` L232-273 · ← draw · → dot, drawBubble, drawDim, drawSelection, drawSnap, drawStroke, request, strokePx, w2s
- `drawSelection` L274-292 · ← drawOverlay · → handle, strokePx, w2s
- `handle` L293-302 · ← drawSelection · → —
- `dot` L303-310 · ← drawOverlay · → —
- `drawSnap` L311-329 · ← drawOverlay · → w2s
- `drawBubble` L330-345 · ← drawOverlay · → roundRect
- `roundRect` L346-357 · ← drawBubble · → —
- `bounds` L358-359 · ← renderExport · → —
- `add` L360-367 · ← — · → —
- `renderExport` L368-384 · ← — · → bounds, drawElements

