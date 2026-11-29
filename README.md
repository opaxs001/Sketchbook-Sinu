# Sinú Quest · La ruta de los datos

Videojuego educativo de matemáticas para **grado décimo**, ambientado en el río Sinú
(Córdoba, Colombia). Durante una semana simulada, el estudiante recorre a pie, en automóvil o
en helicóptero las estaciones de monitoreo del río y trabaja con los registros del limnímetro:

- lectura y organización de datos;
- coordenadas y gráficas;
- variaciones, extremos y tasas medias de cambio;
- experimentación con condiciones;
- argumentación con evidencias;
- de forma opcional, modelación con funciones.

El juego está construido **directamente sobre el motor [Sketchbook](https://github.com/swift502/Sketchbook)**
(three.js + cannon.js, MIT, de swift502). Usa su mundo físico, su personaje, sus vehículos, su
cámara en tercera persona y su sistema de controles.

<p align="center">
  <img src="docs/validation/screenshots/01-menu.jpg" width="49%" alt="Menú de inicio">
  <img src="docs/validation/screenshots/15-puente.jpg" width="49%" alt="Puente de las Variaciones en 3D">
  <img src="docs/validation/screenshots/20-mapa-2d.jpg" width="49%" alt="Perfil Bajo: mapa 2D">
  <img src="docs/validation/screenshots/12-panel-base.jpg" width="49%" alt="Panel de la Base Sinú">
</p>

> Los niveles del río son **ficticios**, simulados con fines educativos, y no corresponden a
> mediciones reales del río Sinú. El juego lo recuerda en cada actividad que usa los datos.

## Créditos

- **Autor:** Acosprimi Polo Romero
- **Institución:** Universidad de Córdoba · Licenciatura en Informática
- **Curso:** Inteligencia Artificial Aplicada a la Educación
- **Docente:** Ing. MsC. Víctor Castro Pérez
- **Motor:** Sketchbook v0.4, de Jan Bláha (swift502) y colaboradores. Licencia MIT,
  © 2020 swift502. El README original está en [`docs/SKETCHBOOK_README.md`](docs/SKETCHBOOK_README.md).
- **Bibliotecas y fuentes:** three.js, cannon.js, three-csm, lodash, dat.GUI, Fraunces y
  Atkinson Hyperlegible. Las licencias completas están en [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md).

## Jugar

### Desde el ZIP de entrega

La carpeta `dist/` ya contiene el juego compilado. Solo hace falta **Node.js 18 o superior**
(https://nodejs.org):

- **Windows:** doble clic en `JUGAR-Windows.bat`.
- **macOS / Linux:** ejecuta `sh jugar.sh`.
- **Cualquier sistema:** ejecuta `node tools/serve.js 8080` y abre http://localhost:8080.

Si no tienes Node.js, sirve la carpeta `dist/` con cualquier servidor estático, por ejemplo
`python3 -m http.server 8080 --directory dist`. Abrir `dist/index.html` con doble clic
(`file://`) no está soportado: el navegador bloquea la carga de los modelos 3D.

**En el aula:** `tools/serve.js` escucha en toda la red local y muestra la dirección
(`http://192.168.x.x:8080`). Los celulares y tabletas conectados a la misma red Wi-Fi pueden
abrir el juego en esa dirección, sin internet. Cada dispositivo guarda su propio progreso en
el navegador.

### Navegadores

- **Escritorio:** Chrome, Edge y Firefox recientes.
- **Celulares y tabletas:** Chrome para Android y Safari para iPadOS/iOS.

El perfil **Bajo** (2D) no necesita WebGL y funciona en equipos modestos.

## Perfiles gráficos

Los tres perfiles comparten la misma partida. Se pueden cambiar en cualquier momento desde
Configuración. En Alto y Medio la resolución se ajusta sola según los fps del equipo, y si
aun así va lento, SINU-01 sugiere cambiar de perfil.

| Perfil | Qué dibuja | Para qué equipos |
|---|---|---|
| **Alto** | 3D con sombras en cascada, materiales PBR, más vegetación y FXAA | Computadores con tarjeta gráfica |
| **Medio** | 3D optimizado: sin sombras dinámicas, menos vegetación y menor distancia de dibujo | Portátiles, tabletas y celulares recientes |
| **Bajo** | Mapa **2D** ilustrado y navegable, sin ningún renderizado 3D ni WebGL | Equipos modestos o lentos |

## Controles

**Teclado y ratón**

| Acción | Tecla |
|---|---|
| Caminar / correr / saltar | W A S D · Shift · Espacio |
| Cámara | Ratón (clic para capturar el puntero) · rueda: acercar o alejar |
| Interactuar con una estación | E |
| Subir o bajar del vehículo | F (conductor) · G (pasajero) |
| Automóvil | W/S acelerar o frenar · A/D dirección · Espacio freno de mano · V vista |
| Helicóptero | Shift subir · Espacio bajar · W/S inclinar · Q/E girar · A/D ladear |
| Mapa y viaje rápido | M |
| Trazador matemático | T |
| Casa de los Saberes (contenidos) | B |
| Mi avance | P |
| Asistente SINU-01 | H |
| Volver a la última estación | Shift + R |
| Pausa | Esc |
| Panel de desarrollo (solo en modo desarrollador) | ` (acento grave) |

**Pantallas táctiles.** Los controles táctiles aparecen automáticamente y también se pueden
activar en Configuración:

- **A pie:** joystick a la izquierda, cámara arrastrando a la derecha y botones para saltar,
  correr, interactuar y subir al vehículo.
- **En el automóvil:** freno, vista y bajar.
- **En el helicóptero:** subir, bajar, girar y salir.

**Teclado sin ratón.** Todos los paneles se pueden usar con Tab, Enter y Espacio. Las gráficas
tienen botones alternativos para colocar puntos sin arrastrar.

## Desarrollo

```bash
npm install            # dependencias (Node 18+)
npm run dev            # servidor de desarrollo en http://localhost:8080 (0.0.0.0)
npm run build          # compilación de producción en dist/
npm test               # pruebas unitarias de la base pedagógica y del progreso
npm run test:e2e       # pruebas de extremo a extremo con Chromium sin interfaz (requiere build)
node tools/validation-report.js   # regenera docs/validation/RESULTADOS_E2E.md
npm run zip            # empaqueta la entrega en release/SinuQuest-v2.0.0.zip
```

### Estructura

```
src/ts/          Motor Sketchbook (MIT). Cada archivo modificado lo indica en su encabezado.
src/lib/         Bibliotecas incluidas por Sketchbook (cannon.js, shaders, dat.GUI…)
src/sinu/
  data/          Series de datos, matemática exacta, verificación de respuestas, claves,
                 catálogo de actividades y trazado del mapa
  game/          Progreso y evidencias (progress.ts) y orquestación del juego (Game.ts)
  world3d/       El río en 3D sobre Sketchbook: terreno, río, puente, estaciones, vehículos
  world2d/       Perfil Bajo: mapa 2D navegable
  activities/    Todas las actividades pedagógicas
  screens/       Menú, HUD, controles táctiles, configuración, créditos, panel docente, desarrollo
  ui/            Asistente SINU-01, paneles, componentes interactivos, gráficas e informes
  core/          Almacenamiento, configuración, audio y pantalla completa
public/          index.html, modelos .glb de Sketchbook, textos de licencias
tests/           Pruebas unitarias (node:test)
tools/           Servidor estático, pruebas e2e, reporte de validación y empaquetado
docs/            Documentación y validación
SinuQuest_Base_Pedagogica.txt   Base pedagógica (fuente de verdad del contenido)
```

En el repositorio se conservan, sin usar, algunos archivos de la demostración original de
Sketchbook: `build/`, `src/blend/`, `src/css/`, `index.html` en la raíz y
`src/ts/sketchbook.ts`. El ZIP de entrega no los incluye para no duplicar 77 MB; siguen
disponibles en el repositorio original.

## Publicar en Vercel (u otro hosting estático)

El juego es un sitio estático: lo que se publica es la carpeta **`dist/`** que genera
`npm run build`, no `public/` (esa carpeta solo tiene la plantilla, sin el JavaScript compilado).

El repositorio incluye `vercel.json`, que configura Vercel solo:

- instalación con `npm ci`;
- build con `npm run build`;
- publicación de `dist/`.

Basta con importar el repositorio en Vercel y desplegar. En otro hosting, ejecuta
`npm run build` y sube el contenido de `dist/`.

Si la página se queda en «Cargando…» o muestra «No se encontró js/sinuquest.js», el hosting
está publicando una carpeta equivocada.

## Documentación

- [`docs/DOCUMENTACION.md`](docs/DOCUMENTACION.md): diseño del juego, correspondencia con la
  base pedagógica (secciones 01–12), asistente SINU-01, evidencias para el docente, modo
  desarrollador, accesibilidad y arquitectura técnica.
- [`docs/VALIDACION.md`](docs/VALIDACION.md): reporte de validación, con método, cobertura,
  resultados, rendimiento y **limitaciones conocidas**.
- [`docs/validation/RESULTADOS_E2E.md`](docs/validation/RESULTADOS_E2E.md): detalle de cada
  comprobación automatizada, con capturas en `docs/validation/screenshots/`.

## Licencia

El motor Sketchbook y las modificaciones hechas sobre él se distribuyen bajo la licencia MIT
(ver [`LICENSE`](LICENSE)). Cada componente de terceros conserva su propia licencia (ver
[`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md)).
