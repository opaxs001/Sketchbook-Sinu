# Licencias de terceros · Sinú Quest

Sinú Quest es una modificación del motor **Sketchbook**. Se conservan todos los avisos de
copyright y las licencias originales. El texto completo de cada licencia está en
[`public/licenses/`](public/licenses/). Esa carpeta también se copia a `dist/licenses/` en cada
compilación, de modo que acompaña al juego publicado. El encabezado del archivo compilado
`dist/js/sinuquest.js` resume estos avisos.

## Motor base

| Componente | Autor | Licencia | Texto |
|---|---|---|---|
| **Sketchbook** v0.4 (motor, personaje, vehículos, cámara, controles y estados de animación; modelos `boxman.glb`, `car.glb`, `heli.glb` y `airplane.glb`) | Jan Bláha (swift502) y colaboradores | MIT, Copyright (c) 2020 swift502 | [`LICENSE`](LICENSE) · [`public/licenses/Sketchbook-MIT.txt`](public/licenses/Sketchbook-MIT.txt) |

Los archivos del motor que se modificaron (`src/ts/**`) mantienen la licencia MIT de Sketchbook.
Cada archivo del motor que se modificó empieza con un comentario que resume sus cambios. El detalle completo se obtiene con `git diff 0cbaf02 -- src/ts`.

## Bibliotecas incluidas en el paquete compilado

| Biblioteca | Versión | Autor | Licencia | Texto |
|---|---|---|---|---|
| three.js | 0.113.0 | three.js authors | MIT | [`three.js-MIT.txt`](public/licenses/three.js-MIT.txt) |
| cannon.js (copia en `src/lib/cannon/cannon.js`) | 0.6.2 (compilación del 25-01-2020) | cannon.js Authors (Stefan Hedman) | MIT | [`cannon.js-MIT.txt`](public/licenses/cannon.js-MIT.txt) |
| three-csm (sombras en cascada, perfil Alto) | 1.0.2 | vtHawk | MIT | [`three-csm-MIT.txt`](public/licenses/three-csm-MIT.txt) |
| lodash | 4.17.x | OpenJS Foundation y colaboradores | MIT | [`lodash-MIT.txt`](public/licenses/lodash-MIT.txt) |
| dat.GUI (`src/lib/utils/dat.gui.js`, solo en el modo desarrollador) | 0.7.x | Data Arts Team, Google Creative Lab | Apache 2.0 | [`Apache-2.0.txt`](public/licenses/Apache-2.0.txt) |
| three-to-cannon (`src/lib/utils/three-to-cannon.js`) | adaptado en Sketchbook | Don McCurdy | MIT | aviso MIT de Sketchbook |
| QuickHull (`src/lib/utils/THREE.quickhull.js`) | — | three.js authors | MIT (aviso en el archivo) | encabezado del archivo |
| Stats.js y Detector.js (`src/lib/utils`) | — | mrdoob, alteredq | MIT | [`three.js-MIT.txt`](public/licenses/three.js-MIT.txt) |
| SkyShader (modelo de Preetham) | — | Simon Wallner, Martin Upitis, zz85 y Danila Loginov | MIT (ejemplos de three.js) | encabezado del archivo |
| WaterShader | — | Jonathan Blaire (codepen knoland), adaptado por Jan Bláha | MIT (Sketchbook) | encabezado del archivo |

## Tipografías

| Fuente | Autor | Licencia | Texto |
|---|---|---|---|
| Fraunces (títulos), distribuida mediante @fontsource/fraunces 5.x | The Fraunces Project Authors (Undercase Type) | SIL Open Font License 1.1 | [`Fraunces-OFL-1.1.txt`](public/licenses/Fraunces-OFL-1.1.txt) |
| Atkinson Hyperlegible (texto), distribuida mediante @fontsource/atkinson-hyperlegible 5.x | Braille Institute of America | SIL Open Font License 1.1 | [`Atkinson-Hyperlegible-OFL-1.1.txt`](public/licenses/Atkinson-Hyperlegible-OFL-1.1.txt) |

## Contenido propio de Sinú Quest

Estos elementos se crearon específicamente para este proyecto y no proceden de paquetes de
recursos de terceros:

- Mapa del río Sinú.
- Terreno, río, puente, estaciones, vegetación, canoas y texturas (todo generado por código).
- Iconos SVG.
- Asistente SINU-01.
- Actividades, textos e interfaz.

**No** se usó el «Ultimate Nature Pack» ni otros paquetes de modelos externos.

La narración usa la síntesis de voz del propio navegador (Web Speech API), así que no incluye
audios grabados. Los sonidos ambientales y de efectos se sintetizan en tiempo real con Web Audio.

## Herramientas de desarrollo (no se distribuyen con el juego)

Estas herramientas solo se usan para compilar y probar. Instálalas con `npm install`; se aplican
sus propias licencias:

- TypeScript (Apache 2.0).
- webpack, webpack-cli, webpack-dev-server, ts-loader, css-loader y style-loader (MIT).
- puppeteer-core (Apache 2.0).
- @sparticuz/chromium (MIT; contiene Chromium, con licencia BSD y otras).
