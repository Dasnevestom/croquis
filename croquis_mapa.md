# Mapa de código: Croquis

Generado el 2026-12-15 (v0.2). Un bloque por archivo de js/.

## app.js

- huella: `4be358d6fc` | líneas: 492 | funciones: 24

### Secciones
- L33: Arranque
- L55: Herramientas
- L111: Barra superior
- L180: Estado y avisos
- L203: Barra de selección
- L234: Panel de medida
- L399: Panel del ambiente (nombre)
- L450: Teclado (iPad con teclado o computadora)
- L476: Inicio

### Constantes
- `HINTS` L17
- `PEN_WIDTHS` L27
- `WALL_THICK` L28
- `ROOM_NAMES` L29
- `PENCIL_WIDTHS` L30
- `ERASER_SIZES` L31

### Funciones (línea · la llaman · llama a)
- `$` L14-14 · ← — · → —
- `$$` L15-55 · ← — · → closeRoomPanel, closeSheet, showHint, updateSelbar, updateUndo
- `setTool` L56-68 · ← setRoomName · → renderToolOptions, showHint
- `renderToolOptions` L69-72 · ← opt, setTool · → —
- `opt` L73-111 · ← — · → renderToolOptions
- `updateToggles` L112-141 · ← setRoomName · → showHint
- `updateUndo` L142-146 · ← $$, setRoomName · → —
- `fitView` L147-162 · ← setRoomName · → —
- `exportPng` L163-181 · ← — · → showHint
- `updateStatus` L182-194 · ← — · → —
- `showHint` L195-203 · ← $$, applySheet, exportPng, setRoomName, setTool, updateToggles · → —
- `updateSelbar` L204-225 · ← $$ · → openRoomPanel, openSheet
- `deleteSelected` L226-238 · ← setRoomName · → —
- `openSheet` L239-262 · ← updateSelbar · → closeRoomPanel, renderSheet
- `closeSheet` L263-270 · ← $$, applySheet, openRoomPanel, setRoomName · → —
- `renderSheet` L271-285 · ← applySheet, openSheet, setRoomName, sheetKey, stretchEnd · → previewSheet
- `sheetGeometry` L286-300 · ← applySheet, previewSheet · → —
- `previewSheet` L301-310 · ← renderSheet · → sheetGeometry
- `sheetKey` L311-329 · ← setRoomName, stretchEnd · → renderSheet
- `applySheet` L330-360 · ← setRoomName, stretchEnd · → closeSheet, renderSheet, sheetGeometry, showHint, stretchEnd
- `stretchEnd` L361-401 · ← applySheet · → applySheet, renderSheet, sheetKey
- `openRoomPanel` L402-415 · ← updateSelbar · → closeSheet
- `closeRoomPanel` L416-420 · ← $$, openSheet, setRoomName · → —
- `setRoomName` L421-492 · ← — · → applySheet, closeRoomPanel, closeSheet, deleteSelected, fitView, renderSheet, setTool, sheetKey, showHint, updateToggles, updateUndo

## doc.js

- huella: `5f7a148755` | líneas: 156 | funciones: 17

### Secciones
- L111: Guardado local (queda en el iPad, también sin internet)

### Constantes
- `KEY_DOC` L12
- `KEY_SET` L13
- `KEY_CAM` L14
- `MAX_HISTORY` L15

### Funciones (línea · la llaman · llama a)
- `snapshot` L45-47 · ← begin, commit, redo, undo · → —
- `isSeg` L48-49 · ← — · → —
- `findEl` L50-54 · ← redo, undo · → —
- `begin` L55-59 · ← newDoc · → snapshot
- `commit` L60-73 · ← newDoc · → saveDoc, snapshot
- `cancel` L74-80 · ← — · → —
- `undo` L81-90 · ← — · → findEl, saveDoc, snapshot
- `redo` L91-100 · ← — · → findEl, saveDoc, snapshot
- `canUndo` L101-101 · ← — · → —
- `canRedo` L102-103 · ← — · → —
- `newDoc` L104-112 · ← — · → begin, commit
- `writeDoc` L113-118 · ← flush · → —
- `saveDoc` L119-124 · ← commit, redo, undo · → —
- `flush` L125-128 · ← — · → writeDoc
- `saveSettings` L129-133 · ← — · → —
- `saveCam` L134-140 · ← — · → —
- `load` L141-156 · ← — · → —

## geom.js

- huella: `730caad13e` | líneas: 153 | funciones: 23

### Secciones
- L62: Polígonos
- L119: Formato (coma decimal, como en Argentina)

### Constantes
- `DEG` L4
- `L1` L106

### Funciones (línea · la llaman · llama a)
- `dist` L6-7 · ← — · → —
- `lerp` L8-9 · ← insetPoly · → —
- `roundTo` L10-12 · ← — · → —
- `clean` L13-13 · ← cleanPt · → —
- `cleanPt` L14-16 · ← — · → clean
- `distToSeg` L17-25 · ← maxDeviation · → —
- `segCircle` L26-41 · ← — · → —
- `angleOf` L42-48 · ← — · → —
- `dirFromAngle` L49-54 · ← — · → —
- `maxDeviation` L55-62 · ← — · → distToSeg
- `cross` L63-65 · ← segIntersect · → —
- `signedArea` L66-74 · ← — · → —
- `pointInPoly` L75-84 · ← — · → —
- `segIntersect` L85-94 · ← insetPoly · → cross
- `insetPoly` L95-112 · ← — · → lerp, segIntersect
- `centroid` L113-119 · ← — · → —
- `fmtLen` L120-123 · ← — · → —
- `fmtArea` L124-127 · ← — · → —
- `fmtAng` L128-132 · ← — · → —
- `fmtStep` L133-137 · ← — · → fmtNum
- `fmtNum` L138-141 · ← fmtStep · → —
- `parseNum` L142-148 · ← — · → —
- `uid` L149-153 · ← — · → —

## input.js

- huella: `cfbd705023` | líneas: 598 | funciones: 35

### Secciones
- L59: Eventos
- L157: Navegación con los dedos
- L191: Gestos de herramienta
- L371: Trazo a mano -> recta con medida
- L396: Enganches (imán)
- L457: Goma
- L528: Seleccionar

### Constantes
- `HOLD_MS` L24
- `MIN_ZOOM` L25
- `ROOM_R` L467

### Funciones (línea · la llaman · llama a)
- `initInput` L34-47 · ← — · → —
- `isBusy` L48-49 · ← — · → —
- `local` L50-54 · ← gestureMove, onDown, onMove, onWheel · → —
- `capture` L55-59 · ← onDown · → —
- `onDown` L60-94 · ← — · → abortGesture, capture, local, startGesture
- `onMove` L95-123 · ← — · → camChanged, gestureMove, local, navMove
- `onUp` L124-143 · ← — · → endGesture
- `onWheel` L144-157 · ← — · → camChanged, local, zoomAbout
- `pair` L158-164 · ← navMove · → —
- `navMove` L165-176 · ← onMove · → camChanged, pair, zoomAbout
- `zoomAbout` L177-184 · ← navMove, onWheel · → —
- `camChanged` L185-191 · ← gestureMove, navMove, onMove, onWheel · → —
- `startGesture` L192-231 · ← onDown · → addPoint, armHold, eraseAlong, labelAt, select, selectDown, snapPoint
- `gestureMove` L232-286 · ← onMove · → addPoint, armHold, camChanged, eraseAlong, local, moveFrom, snapPoint
- `endGesture` L287-340 · ← onUp · → addRoom
- `addRoom` L341-355 · ← endGesture · → select
- `abortGesture` L356-365 · ← onDown · → —
- `addPoint` L366-371 · ← gestureMove, startGesture · → —
- `armHold` L372-377 · ← gestureMove, startGesture · → straighten
- `straighten` L378-398 · ← armHold · → snapPoint
- `snapPoint` L399-446 · ← gestureMove, startGesture, straighten · → —
- `linkedEnds` L447-457 · ← selectDown · → —
- `eraseAlong` L458-465 · ← gestureMove, startGesture · → eraseCircle
- `P` L466-467 · ← at, eraseCircle, hits · → —
- `halfW` L468-473 · ← eraseCircle, hitTest · → —
- `eraseCircle` L474-496 · ← eraseAlong · → P, clipPolyline, halfW, hits, select
- `hits` L497-506 · ← eraseCircle, hitTest · → P
- `clipPolyline` L507-509 · ← eraseCircle · → —
- `inside` L510-510 · ← at · → —
- `at` L511-528 · ← — · → P, inside
- `select` L529-535 · ← addRoom, eraseCircle, selectDown, startGesture · → —
- `selectDown` L536-572 · ← startGesture · → hitTest, labelAt, linkedEnds, select
- `moveFrom` L573-583 · ← gestureMove · → —
- `hitTest` L584-593 · ← selectDown · → halfW, hits
- `labelAt` L594-598 · ← selectDown, startGesture · → —

## render.js

- huella: `d76a036ff1` | líneas: 484 | funciones: 35

### Secciones
- L67: Conversión pantalla <-> mundo
- L93: Ciclo de dibujo
- L121: Cuadrícula
- L145: Elementos
- L318: Capa activa
- L455: Exportar

### Constantes
- `COLORS` L9
- `GRID_STEPS` L25

### Funciones (línea · la llaman · llama a)
- `initRender` L47-55 · ← — · → resize
- `resize` L56-67 · ← initRender · → invalidate
- `w2s` L68-68 · ← drawDim, drawLineEl, drawOverlay, drawRoomLabel, drawSelection, drawSnap · → —
- `s2w` L69-71 · ← drawGrid · → —
- `gridSpacing` L72-80 · ← drawGrid, snapStep · → —
- `snapStep` L81-86 · ← — · → gridSpacing
- `strokePx` L87-93 · ← drawLineEl, drawOverlay, drawSelection, sy · → —
- `invalidate` L94-95 · ← resize · → request
- `request` L96-100 · ← drawOverlay, invalidate · → —
- `draw` L101-121 · ← — · → drawElements, drawGrid, drawOverlay
- `drawGrid` L122-124 · ← draw · → gridSpacing, s2w
- `lines` L125-146 · ← — · → —
- `drawElements` L147-173 · ← draw, renderExport · → drawDim, drawLineEl, drawRoomLabel, drawStroke, drawWalls, fillPoly
- `drawWalls` L174-175 · ← drawElements, drawOverlay · → —
- `key` L176-199 · ← — · → —
- `fillPoly` L200-211 · ← drawElements · → —
- `drawRoomLabel` L212-216 · ← drawElements · → w2s
- `line` L217-229 · ← — · → —
- `totalArea` L230-239 · ← — · → —
- `drawStroke` L240-243 · ← drawElements, drawOverlay · → —
- `sx` L244-244 · ← sy · → —
- `sy` L245-271 · ← — · → strokePx, sx
- `drawLineEl` L272-283 · ← drawElements · → strokePx, w2s
- `drawDim` L284-293 · ← drawElements, drawOverlay · → w2s
- `toW` L294-318 · ← — · → —
- `drawOverlay` L319-366 · ← draw · → dot, drawBubble, drawDim, drawSelection, drawSnap, drawStroke, drawWalls, request, strokePx, w2s
- `drawSelection` L367-391 · ← drawOverlay · → handle, strokePx, w2s
- `handle` L392-401 · ← drawSelection · → —
- `dot` L402-409 · ← drawOverlay · → —
- `drawSnap` L410-428 · ← drawOverlay · → w2s
- `drawBubble` L429-444 · ← drawOverlay · → roundRect
- `roundRect` L445-456 · ← drawBubble · → —
- `bounds` L457-458 · ← renderExport · → —
- `add` L459-467 · ← — · → —
- `renderExport` L468-484 · ← — · → bounds, drawElements

## rooms.js

- huella: `7ce2a5ebfb` | líneas: 144 | funciones: 7

### Constantes
- `EPS` L13

### Funciones (línea · la llaman · llama a)
- `keyOf` L18-19 · ← vert · → —
- `segments` L20-24 · ← faces · → —
- `faces` L25-34 · ← roomAt · → computeFaces, segments
- `roomAt` L35-42 · ← — · → faces
- `computeFaces` L43-77 · ← faces · → —
- `vert` L78-142 · ← — · → ang, keyOf
- `ang` L143-144 · ← vert · → —

