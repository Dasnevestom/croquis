# Croquis

App para iPad y Apple Pencil para hacer croquis y plantas con medidas.

**Abrirla:** https://dasnevestom.github.io/croquis/

En el iPad: abrila en Safari → botón Compartir → **Agregar a pantalla de inicio**.
Queda como una app y, después de abrirla una vez con internet, funciona sin conexión.

## Publicar cambios
Desde esta carpeta, en PowerShell:

```
.\publicar.ps1 "qué cambió"
```

En uno o dos minutos está en línea. El iPad toma la versión nueva la próxima vez que abre la app con internet.

## Probarla en la computadora

### En la computadora
Abrí una terminal en esta carpeta y corré:

```
python -m http.server 8000 --bind 0.0.0.0
```

Después abrí http://localhost:8000 en el navegador.

### En el iPad (misma red Wi-Fi que la PC)
1. Con el servidor de arriba corriendo, en el iPad abrí Safari y entrá a `http://<IP de la PC>:8000`
   (por ejemplo `http://192.168.1.5:8000`). Si Windows pregunta por el firewall, permití Python en redes privadas.
2. Para tenerla como app: botón Compartir → **Agregar a pantalla de inicio**.

Por esta vía (http) no funciona sin conexión: para eso usá la dirección de GitHub Pages de arriba.

## Cómo se usa

| Herramienta | Qué hace |
|---|---|
| Elegir | Tocá algo para seleccionarlo y arrastralo para moverlo. En una línea, arrastrá un extremo para estirarla. |
| Lápiz | Boceto con presión. Terminá un trazo y dejá el lápiz quieto: se vuelve una recta con medida. |
| Estilógrafo | Ancho fijo (0,1 a 0,8 mm a la escala elegida). También convierte trazos en rectas. |
| Línea | Arrastrá y ves la medida en vivo. Tocá un punto sin arrastrar para escribir la medida y la dirección. |
| Muro | Como la línea, pero con espesor (10, 15, 20 o 30 cm). Se dibuja y se acota por el eje. |
| Superficie | Tocá adentro de un ambiente cerrado: muestra sus m² a cara interior de muro y le ponés nombre. Si después cambiás las paredes, los m² se actualizan solos. |
| Goma | Borra el trazo entero o solo por donde pasa (modo Parcial; en un muro abre un hueco). |

- **Tocar una cota** abre el panel para cambiarla. Si es una pared de un ambiente, el ambiente se estira y sigue recto.
- **Imán**: engancha a la cuadrícula, a los extremos y a los puntos medios. **Ángulos**: engancha a 90°, 45° y 15°.
- **Dos dedos**: mover y hacer zoom. **Toque con dos dedos**: deshacer. **Con tres**: rehacer.
- Todo se guarda solo en el iPad.

- La barra de abajo suma la superficie de todos los ambientes rotulados.

Atajos con teclado: V, P, B, L, M, S, E (herramientas), Ctrl/Cmd+Z, Supr para borrar, F para ver todo.

## Para quien programa
Leer `croquis_cerebro.md` (decisiones y estructura) y `croquis_mapa.md` (funciones y relaciones).
