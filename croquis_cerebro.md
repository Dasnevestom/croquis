# Cerebro: Croquis
Actualizado: 2026-12-15 · versión v0.2 · mapa: `croquis_mapa.md` (huellas por archivo)

## Qué es
App web instalable (PWA) para iPad con Apple Pencil: croquis y plantas a mano alzada con medidas, muros y superficies.
HTML + CSS + JavaScript puro con módulos ES, sin librerías ni compilación. Se sirve como archivos estáticos.
El dibujo se guarda en localStorage del navegador (queda en el iPad). Funciona sin internet si se sirve por https.

Publicada en https://dasnevestom.github.io/croquis/ (GitHub Pages, repo público Dasnevestom/croquis, rama main, raíz).
Para publicar: `.\publicar.ps1 "mensaje"` (commit + push; Pages tarda 1-2 min).

## Mapa de zonas
| Zona | Qué hace | Archivo y funciones clave |
|---|---|---|
| Modelo y deshacer | elementos, ajustes, cámara, historial, guardado | `js/doc.js`: isSeg, begin/commit/cancel, undo/redo, saveDoc, load |
| Geometría | distancias, ángulos, polígonos, formato con coma decimal | `js/geom.js`: distToSeg, segCircle, segIntersect, signedArea, pointInPoly, insetPoly, fmtLen, fmtArea |
| Ambientes | recintos cerrados y su superficie a cara interior | `js/rooms.js`: faces (con caché), roomAt, computeFaces |
| Dibujo | cuadrícula, muros, elementos, cotas, rótulos, capa activa, exportar | `js/render.js`: draw, drawElements, drawWalls, drawDim, drawRoomLabel, totalArea, drawOverlay, renderExport |
| Entrada y herramientas | Pencil/dedos/mouse, gestos, imán, goma, seleccionar, rotular | `js/input.js`: startGesture/gestureMove/endGesture, snapPoint, eraseCircle, straighten, addRoom |
| Pantalla | barras, opciones, panel de medida, panel del ambiente, atajos | `js/app.js`: setTool, renderToolOptions, openSheet/applySheet, stretchEnd, openRoomPanel, exportPng |
| Offline | caché de la app | `sw.js` (lista FILES + CACHE versionado), `manifest.webmanifest`, `icons/` |

## Flujos principales
- Trazo: startGesture('draw') → begin → addPoint (eventos coalescidos) → armHold → endGesture → push → commit.
- Trazo → recta: armHold (450 ms quieto) → straighten (desvío < 7 % del largo) → gesto pasa a 'line' → endGesture crea la línea.
- Línea / muro: startGesture('line'|'wall') → snapPoint → gestureMove snapPoint(ancla) → endGesture crea según overlay.line.type. Toque → ui.openLineDialog('new', type).
- Editar cota: toque en la cota (R.labels) → openSheet('edit') → applySheet → stretchEnd.
- Superficie: herramienta 'room' → toque → addRoom → roomAt(p) → crea { type:'room', p, name } → openRoomPanel. Los m² se recalculan al dibujar (roomAt con caché).
- Deshacer: commit guarda el JSON anterior de doc.elements en la pila; undo/redo intercambian.

## Datos
- `croquis.doc.v1` = { scale, elements[] }. Coordenadas en METROS, y hacia abajo.
- Trazo: { id, type:'stroke', tool:'pencil'|'pen', w (mm de papel), pts:[[x,y,presión]] }.
- Línea: { id, type:'line', tool, w, a:{x,y}, b:{x,y}, dim:bool }.
- Muro: { id, type:'wall', t (espesor en m), a, b (eje), dim:bool }.
- Ambiente: { id, type:'room', p:{x,y} (rótulo), name }. La superficie NO se guarda: se calcula.
- `croquis.settings.v1` (herramienta, grosores, wallT, interruptores) y `croquis.cam.v1` (z = px por metro, ox, oy).

## Reglas y decisiones
- 2026-12-15 · Web/PWA en vez de Swift · se desarrolla desde Windows y se prueba directo en el iPad; nativo queda para después.
- 2026-12-15 · Unidades internas en metros y grosor en mm de papel × escala · las medidas son reales y el PDF/PNG a escala sale directo.
- 2026-12-15 · El dedo mueve y el Pencil dibuja; mientras el Pencil dibuja se ignoran los toques · evita trazos con la palma.
- 2026-12-15 · Teclado numérico propio en el panel de medida · el teclado del iPad tapaba medio plano.
- 2026-12-15 · Cambiar una cota estira el ambiente (stretchEnd) · un rectángulo de 3×2 pasa a 4,25×2 y sigue recto.
- 2026-12-15 · Hosting en GitHub Pages · elegido por el usuario; gratis y https. El repo tiene que ser público en la cuenta gratis.
- 2026-12-15 · Service worker "primero la red" · con conexión siempre carga la versión nueva; sin conexión usa la guardada.
- 2026-12-15 · Muros por eje, la cota mide el eje · se dibujan y editan igual que las líneas (isSeg).
- 2026-12-15 · Superficie a cara interior de muro (insetPoly corre cada lado medio espesor) · es lo que se usa para locales; las líneas cuentan con espesor 0.
- 2026-12-15 · El ambiente guarda solo un punto (p) y el área se calcula siempre · si cambian las paredes, los m² se actualizan solos.
- 2026-12-15 · Muros dibujados en dos pasadas (contornos y después rellenos) · los encuentros en L, T y cruz quedan limpios sin calcular ingletes.
- 2026-12-15 · Cotas de muros exteriores van del lado de afuera de los ambientes · se leen sin chocar con tabiques.

## Relaciones no obvias
- `doc.elements` se reemplaza entero (undo, goma): nunca guardar una referencia al array, siempre leer `doc.elements`.
- Las cotas tocables (`R.labels`) se calculan al redibujar la escena; si la escena no se dibujó (pestaña oculta) están vacías.
- Conectividad = extremos a menos de 1e-6 m (`linkedEnds`, `stretchEnd`); en rooms.js, puntos a menos de 0,1 mm. `cleanPt` redondea para que coincidan.
- Para que un ambiente cierre, las paredes tienen que tocarse en extremos, cruzarse o terminar sobre otra (T). Los tramos sueltos se ignoran.
- Lo que sea "elemento con extremos a y b" usa `isSeg`: si se agrega otro tipo así (p. ej. baranda), sumarlo ahí.
- Arrastrar un extremo con "Elegir" mueve solo ese vértice (y los unidos); cambiar la cota traslada la pared vecina entera.
- Agregar un archivo JS nuevo → sumarlo a FILES de `sw.js` y subir CACHE.
- Rutas siempre relativas (sin `/` inicial): la app vive en `/croquis/`, no en la raíz del dominio.
- El navegador interno de Claude no registra service workers de sitios remotos y no corre requestAnimationFrame en pestañas ocultas (sacar una captura lo destraba).

## Historial
- 2026-12-15 · v0.1 · Prototipo: lápiz, estilógrafo, goma, línea con medida, imán, trazo→recta, panel de medida, estirar ambiente, seleccionar, deshacer, guardado, PNG, PWA. Publicada en GitHub Pages con publicar.ps1.
- 2026-12-15 · v0.2 · Muros con espesor (10/15/20/30 cm) y herramienta Superficie con nombre y m² a cara interior; total en la barra de estado; cotas de muros exteriores afuera. Nuevo rooms.js; tocados isSeg en doc/input/app/render, drawWalls, drawRoomLabel, addRoom, openRoomPanel.

## Pendientes y bugs conocidos
- [ ] Probar en un iPad real con Pencil (latencia, presión, rechazo de palma, hover) y el modo sin conexión en Safari.
- [ ] Puertas y ventanas sobre los muros.
- [ ] Opción de cota a cara interior (hoy los muros se acotan al eje).
- [ ] Capas, varios dibujos guardados con nombre.
- [ ] Exportar PDF a escala (A4/A3) y DXF.
- [ ] Cotas con líneas de cota (flechas/ticks) y cotas acumuladas.
- [ ] Rendimiento con miles de trazos (hoy se redibuja la escena entera al mover la vista).
