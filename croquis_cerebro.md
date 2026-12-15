# Cerebro: Croquis
Actualizado: 2026-12-15 · versión v0.1 (prototipo) · mapa: `croquis_mapa.md` (huellas por archivo)

## Qué es
App web instalable (PWA) para iPad con Apple Pencil: croquis y plantas a mano alzada con medidas.
HTML + CSS + JavaScript puro con módulos ES, sin librerías ni compilación. Se sirve como archivos estáticos.
El dibujo se guarda en localStorage del navegador (queda en el iPad). Funciona sin internet si se sirve por https.

Publicada en https://dasnevestom.github.io/croquis/ (GitHub Pages, repo público Dasnevestom/croquis, rama main, raíz).
Para publicar: `.\publicar.ps1 "mensaje"` (commit + push; Pages tarda 1-2 min).

## Mapa de zonas
| Zona | Qué hace | Archivo y funciones clave |
|---|---|---|
| Modelo y deshacer | elementos, ajustes, cámara, historial, guardado | `js/doc.js`: begin/commit/cancel, undo/redo, saveDoc, load |
| Geometría | distancias, ángulos, formato con coma decimal | `js/geom.js`: distToSeg, segCircle, angleOf, dirFromAngle, fmtLen, parseNum |
| Dibujo | cuadrícula adaptativa, elementos, cotas, capa activa, exportar | `js/render.js`: draw, drawGrid, drawElements, drawDim, drawOverlay, renderExport |
| Entrada y herramientas | Pencil/dedos/mouse, gestos, imán, goma, seleccionar | `js/input.js`: onDown/onMove/onUp, startGesture/gestureMove/endGesture, snapPoint, eraseCircle, straighten |
| Pantalla | barras, opciones, panel de medida con teclado propio, atajos | `js/app.js`: setTool, renderToolOptions, openSheet/applySheet, stretchEnd, exportPng |
| Offline | caché de la app | `sw.js`, `manifest.webmanifest`, `icons/` |

## Flujos principales
- Trazo: startGesture('draw') → begin → addPoint (eventos coalescidos) → armHold → endGesture → push → commit.
- Trazo → recta: armHold (450 ms quieto) → straighten (desvío < 7 % del largo) → gesto pasa a 'line' → endGesture crea la línea.
- Línea: startGesture('line') → snapPoint(sin ancla) → gestureMove snapPoint(ancla) → endGesture. Si fue un toque → ui.openLineDialog('new').
- Editar cota: toque en la cota (R.labels) → openSheet('edit') → applySheet → stretchEnd.
- Deshacer: commit guarda el JSON anterior de doc.elements en la pila; undo/redo intercambian.

## Datos
- `croquis.doc.v1` = { scale, elements[] }. Coordenadas en METROS, y hacia abajo.
- Trazo: { id, type:'stroke', tool:'pencil'|'pen', w (mm de papel), pts:[[x,y,presión]] }.
- Línea: { id, type:'line', tool, w, a:{x,y}, b:{x,y}, dim:bool }.
- `croquis.settings.v1` (herramienta, grosores, interruptores) y `croquis.cam.v1` (z = px por metro, ox, oy).

## Reglas y decisiones
- 2026-12-15 · Web/PWA en vez de Swift · se desarrolla desde Windows y se prueba directo en el iPad; nativo queda para después.
- 2026-12-15 · Unidades internas en metros y grosor en mm de papel × escala · las medidas son reales y el PDF/PNG a escala sale directo.
- 2026-12-15 · El dedo mueve y el Pencil dibuja; mientras el Pencil dibuja se ignoran los toques · evita trazos con la palma.
- 2026-12-15 · Teclado numérico propio en el panel de medida · el teclado del iPad tapaba medio plano.
- 2026-12-15 · Cambiar una cota estira el ambiente (stretchEnd) · un rectángulo de 3×2 pasa a 4,25×2 y sigue recto.
- 2026-12-15 · Hosting en GitHub Pages · elegido por el usuario; gratis y https. El repo tiene que ser público en la cuenta gratis.
- 2026-12-15 · Service worker "primero la red" · con conexión siempre carga la versión nueva; sin conexión usa la guardada.

## Relaciones no obvias
- `doc.elements` se reemplaza entero (undo, goma): nunca guardar una referencia al array, siempre leer `doc.elements`.
- Las cotas tocables (`R.labels`) se calculan al redibujar la escena; si la escena no se dibujó (pestaña oculta) están vacías.
- Conectividad de paredes = extremos a menos de 1e-6 m (`linkedEnds`, `stretchEnd`). `cleanPt` redondea para que coincidan.
- Arrastrar un extremo con "Elegir" mueve solo ese vértice (y los unidos); cambiar la cota traslada la pared vecina entera.
- Agregar un archivo JS nuevo → sumarlo a la lista FILES de `sw.js`.
- Rutas siempre relativas (sin `/` inicial): la app vive en `/croquis/`, no en la raíz del dominio.
- El navegador interno de Claude no registra service workers de sitios remotos (falla también en squoosh.app): el modo offline se prueba en Safari del iPad.

## Historial
- 2026-12-15 · v0.1 · Prototipo: lápiz con presión, estilógrafo 0,1–0,8, goma por trazo o parcial, línea con medida en vivo, imán a cuadrícula/extremos/puntos medios/ángulos, trazo→recta, panel de medida, estirar ambiente, seleccionar/mover, deshacer (también con dos dedos), guardado local, exportar PNG, PWA.

- 2026-12-15 · v0.1 · Publicada en GitHub Pages; se agregó publicar.ps1, .gitignore y .nojekyll.

## Pendientes y bugs conocidos
- [ ] Probar en un iPad real con Pencil (latencia, presión, rechazo de palma, hover) y el modo sin conexión en Safari.
- [ ] Muros con espesor (15/20/30 cm), puertas y ventanas.
- [ ] Superficie en m² de cada ambiente cerrado.
- [ ] Capas, varios dibujos guardados con nombre.
- [ ] Exportar PDF a escala (A4/A3) y DXF.
- [ ] Cotas con líneas de cota (flechas/ticks) y cotas acumuladas.
- [ ] Rendimiento con miles de trazos (hoy se redibuja la escena entera al mover la vista).
