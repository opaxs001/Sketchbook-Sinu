# Reporte de validación · Sinú Quest v2.0.0

**Fecha:** 29 de noviembre de 2026.

El detalle de cada comprobación automatizada, con sus valores medidos, está en
[`validation/RESULTADOS_E2E.md`](validation/RESULTADOS_E2E.md). Las capturas tomadas durante
las pruebas están en [`validation/screenshots/`](validation/screenshots/): 19 escenas más una
por cada una de las 42 actividades.

## 1. Resumen

| Verificación | Resultado |
|---|---|
| Compilación TypeScript (`tsc --noEmit`) y webpack de producción | Sin errores |
| Pruebas unitarias (`npm test`): base pedagógica y modelo de progreso | **21 / 21** |
| Pruebas de extremo a extremo (`npm run test:e2e`), 9 grupos | **161 / 161** |
| Actividades del catálogo que abren, aceptan «Comprobar» vacío y ofrecen pistas sin errores de JavaScript | **42 / 42** |
| Errores de JavaScript en consola durante todas las pruebas | 0 |

## 2. Entorno

- Linux (Debian 12) y Node.js 22.
- **Chromium 131 sin interfaz** (puppeteer-core + @sparticuz/chromium), con **WebGL por
  software (SwiftShader)**. No hay GPU disponible.
- **Escritorio:** ventana de 1280 × 800.
- **Celular o tableta:** emulación de 844 × 390 horizontal con pantalla táctil y agente de
  usuario Android.
- El juego se sirve desde `dist/` con `tools/serve.js`, igual que en la entrega.

## 3. Método

### 3.1 Pruebas unitarias (`tests/`)

- **`pedagogy.test.ts`** recorre las secciones 01 a 11 de la base pedagógica:
  - las series y sus valores;
  - la tabla de cambios, los extremos, el rango, el cambio neto y las tasas;
  - la aceptación de coma o punto decimal, signos y unidades;
  - las claves del diagnóstico y de la verificación;
  - las condiciones de los 5 experimentos (validadas con los ejemplos de la base y con
    contraejemplos);
  - los desafíos, la argumentación y los niveles 1 a 5 de modelación (incluidos vértice,
    simetría y EAM);
  - las prácticas de los 8 temas y de la biblioteca de refuerzo.
- **`progress.test.ts`** cubre la evidencia de aprendizaje:
  - inventario de 24 hitos y 19 actividades de práctica;
  - indicadores de primer intento, reintentos, ayudas y autonomía;
  - los intentos posteriores a resolver no alteran los indicadores;
  - desbloqueo progresivo;
  - registro de contenidos consultados antes del diagnóstico;
  - respuesta única en las evaluaciones;
  - la rúbrica solo da un total con sus cuatro criterios;
  - las habilidades se calculan sin tiempos.

### 3.2 Pruebas de extremo a extremo (`tools/e2e.js`)

Las pruebas manejan el juego como lo haría un usuario: clics, teclado, toques y escritura en
los campos. Cada grupo empieza con almacenamiento limpio.

| Grupo | Qué se verifica |
|---|---|
| Menú (26) | Los seis botones del inicio. «Continuar» deshabilitado sin partidas. Créditos completos: autor, universidad, programa, curso, docente, Sketchbook/MIT y bibliotecas. Configuración. «Contenidos» abre la práctica independiente. Pantalla completa con alternativa |
| Mundo 3D, perfil Medio (38) | Carga. El personaje reposa sobre el terreno, camina y salta. Estación bloqueada con explicación. E abre el panel y suspende el mundo. Diagnóstico completo por la interfaz (5 de 5, resultados solo al final). Caer al río devuelve a la orilla. Colisión del tablero del puente. Pedir el automóvil, subir, conducir y bajar con F. Subir al helicóptero y elevarse. Mapa con viaje rápido (baja del vehículo y el helicóptero vuelve al helipuerto). El personaje responde después |
| Perfil Alto (3) | Carga con las sombras activas y sin errores |
| Perfil Bajo 2D (6) | Se muestra el mapa 2D y no se crea ningún `<canvas>` WebGL. Tocar la Base abre su panel. Enter sobre una estación (con foco de teclado) la abre. Una estación bloqueada explica el requisito |
| Móvil/tableta (6) | Capa táctil con joystick y botones. El joystick mueve al personaje. Cerca de una estación aparece «Entrar» y al tocarlo se abre |
| Modo desarrollador (49) | Almacenamiento separado del académico. Las 42 actividades tienen implementación, abren, toleran «Comprobar» sin respuesta y dan pistas. Saltar a una actividad desde el panel de desarrollo |
| Resolver actividades (16) | **Tasas**: correcta al primer intento con punto decimal; error típico (tasa = cambio) con su mensaje y reintento con coma; elección de rapidez. **Puente**: seis tramos reparados con una pista registrada. **Desafío 1**: tocar el máximo en la gráfica; confundir máximo con mayor incremento tiene su mensaje; acepta «3,6 m». Comprueba los registros de intentos e indicadores y que el progreso persiste al recargar |
| Evaluaciones e informe (14) | Diagnóstico con un error deliberado: sin corrección entre retos, «4 de 5» al final, sin repetición. Verificación final con la serie final: 5 de 5 y comparación por habilidad. Explicación: exige 2 evidencias, 40 caracteres y la autoevaluación; queda sin calificación automática y con la rúbrica pendiente. Entrega del informe |
| Panel docente (3) | El panel lista la partida (tras recargar). El informe incluye la rúbrica y los botones de exportación JSON/CSV e impresión |

### 3.3 Revisión visual

Después de cada ejecución se revisaron las capturas. Así se detectaron los problemas de
cámara y de vehículos descritos en la sección 5.

## 4. Cobertura de requisitos

| Requisito | Evidencia | Estado |
|---|---|---|
| Construido sobre Sketchbook (motor, física, personaje, vehículos, cámara, controles) | Grupo Mundo 3D; `docs/DOCUMENTACION.md` §11 | ✔ |
| Contenido completo de la base pedagógica | Pruebas unitarias 01–12; las 42 actividades abren | ✔ |
| Diagnóstico y verificación con respuesta única, sin pistas ni corrección hasta el final | Grupo Evaluaciones | ✔ |
| Soluciones ocultas antes de responder | «Antes de responder no se muestra la solución»; las pistas nunca contienen el valor | ✔ |
| Pistas escalonadas: pregunta → concepto → ejemplo diferente tras un intento | Grupo Resolver; revisión de los ejemplos de cada pista (sección 5) | ✔ |
| Primer intento, reintentos y ayudas diferenciados; velocidad y conducción no cuentan | `progress.test.ts`; grupo Resolver | ✔ |
| Guardar y continuar | «El progreso persiste después de recargar»; botón «Continuar» | ✔ |
| Evidencia docente: informe, rúbrica, exportación JSON/CSV e impresión | Grupos Panel docente y Evaluaciones | ✔ |
| Tres perfiles gráficos con la misma partida; Bajo sin 3D | Grupos Alto, Mundo 3D y Bajo | ✔ |
| Escritorio, celular y tableta; controles táctiles | Grupo Móvil (emulado) | ✔ (ver limitación L1) |
| Pantalla completa con alternativa | Grupo Menú | ✔ |
| SINU-01 con subtítulos y narración desactivable | Configuración; asistente | ✔ (ver limitación L3) |
| Modo desarrollador separado del progreso académico | Grupo Modo desarrollador | ✔ |
| Créditos y licencias de terceros | Grupo Menú; `THIRD_PARTY_LICENSES.md` | ✔ |

## 5. Problemas encontrados y corregidos durante la validación

| Problema observado | Causa | Corrección |
|---|---|---|
| El automóvil pedido aparecía volcado o salía despedido | Se movía solo la posición; conservaba la rotación y la velocidad anteriores | `placeBody`: posición, orientación vertical y velocidades en cero |
| El automóvil estacionado rodaba cuesta abajo y el personaje no podía alcanzar la puerta | Sketchbook no frena los autos sin conductor | Freno de estacionamiento automático y búsqueda de un lugar plano y despejado (`freeSpot`) |
| Una pulsación breve de F no bajaba del automóvil | Sketchbook cancelaba la solicitud al soltar la tecla antes de que el auto se detuviera | La solicitud persiste hasta detenerse; acelerar la cancela |
| El viaje rápido en helicóptero dejaba al personaje volando lejos de la estación | Se teletransportaba la aeronave | El viaje rápido baja al personaje y devuelve el helicóptero a su helipuerto |
| La cámara quedaba bajo el tablero del puente mirando hacia arriba | La cámara orbital de Sketchbook no colisiona con el escenario | Límite vertical de −35° y acercamiento ante objetos estáticos; nunca baja del terreno ni del agua |
| Teclas «pegadas» al cambiar de ventana | No llega el `keyup` | Se sueltan todas al perder el foco (`blur`) |
| La pista de nivel 3 de «Refuerzo · Relacionar» usaba +0,4, que es una de las respuestas | Ejemplo mal elegido | Ejemplo con +0,3 y −0,3 |
| El ejemplo de la tarea a1 (Observatorio, nivel 4) era una respuesta válida de esa misma tarea | Ejemplo mal elegido | Vértice en x = 1, fuera del intervalo pedido. Los ejemplos de apoyo que define la sección 12 de la base para SINU-01 se conservan textualmente |
| «Verificación final terminado» | Concordancia de género | «terminada» |
| `.gitignore` con dos entradas fusionadas en una línea | Error de edición | Corregido |

## 6. Rendimiento

| Medida | Valor | Observación |
|---|---|---|
| Paquete JavaScript | 1,39 MB minificado (fuentes incluidas) | Un solo archivo; los modelos .glb pesan 2,3 MB |
| Carga del mundo 3D (servidor local) | ≈ 2,2 s | Medida en la prueba |
| Fotogramas, perfil Medio | ≈ 9 fps | **Solo referencia**: renderizado por software (SwiftShader) sin GPU. No representa un equipo real |

### 6.1 Corrección de rendimiento (informe de «lag» en PC y celulares)

Tras la primera entrega se informó que el juego iba muy lento en PC y en celulares. Se perfiló
el mundo 3D caminando 8 s con una sonda (tiempo por subsistema y perfil de CPU con Chrome
DevTools Protocol) y se encontró la causa principal en la física, no en los gráficos:

- **Colisión con el terreno.** El octree de cannon.js funciona mal con un terreno casi plano:
  cada consulta de la cápsula del personaje o del automóvil devolvía **966 triángulos**, en
  varios subpasos por cuadro. Como el terreno es una cuadrícula regular, la consulta se
  resuelve ahora directamente por celdas y devuelve **4 triángulos**. El mismo atajo sirve a
  los rayos de las ruedas, de los pies y de la cámara.
- **Subpasos.** Máximo 3 subpasos de física por cuadro (antes, el valor por defecto de cannon,
  10). El límite del paso pasa de 1/30 s a 1/20 s, así que el juego se ralentiza solo por
  debajo de 20 fps.
- **Resolución adaptativa.** En ventanas de 1 s se miden los fps. Por debajo de 45 fps se
  baja la resolución interna, hasta el 50 % en Medio y el 70 % en Alto; cuando sobra
  rendimiento, vuelve a subir. Si aun al mínimo no llega a 24 fps, SINU-01 sugiere (una vez)
  cambiar de perfil. El panel de desarrollo muestra los fps y la escala.
- **Vegetación.** Los árboles y la caña flecha (instanciados) se reparten en bloques de 80 m
  con su esfera envolvente. three.js 0.113 desactiva el descarte por cámara en `InstancedMesh`,
  así que antes se dibujaban todas las instancias en cada cuadro y en cada cascada de sombra.
  Además, los bloques que la niebla cubre por completo se ocultan.
- **Sombras (Alto).** 2 cascadas de 1024 px (antes 3 de 2048), `PCFShadowMap` en lugar de
  `PCFSoftShadowMap` y resolución máxima ×1,5 (antes ×1,75).
- **Minimapa.** Se redibuja a 20 Hz en lugar de en cada cuadro.

Medidas en el mismo entorno (SwiftShader, 1280×800). Los valores absolutos no representan
una GPU real; sirve la comparación:

| Medida | Antes | Después |
|---|---|---|
| Física por cuadro, perfil Medio (CPU) | ≈ 69 ms | ≈ 3 ms |
| Triángulos por consulta de colisión con el terreno | 966 | 4 |
| Fotogramas, perfil Medio | 4,4 fps | ≈ 9 fps (6 fps a resolución fija) |
| Fotogramas, perfil Alto | 1,6 fps | ≈ 2,9 fps |
| Triángulos de vegetación dibujados en el punto de inicio (Medio) | ≈ 36 000 | ≈ 8 000 |

Las capturas del perfil Medio en `docs/validation/screenshots/` se ven pixeladas porque, sin
GPU, la resolución adaptativa baja al 50 %. En un equipo que alcance 45 fps se mantiene la
resolución completa.

Con 69 ms de física por cuadro, el juego no podía pasar de unos 14 fps en este entorno aunque
la GPU fuera infinitamente rápida. Eso explica que fuera lento también en equipos con buena
tarjeta gráfica. Ahora la física es una fracción pequeña del cuadro y el hilo principal pasa
la mayor parte del tiempo esperando a la GPU.

El paso de simulación se limita a 1/20 s. Con menos de 20 fps el juego se ve más lento en
lugar de saltar, para que los cuerpos no atraviesen el terreno. Por eso, en las pruebas sin
GPU el tiempo de juego avanza más despacio que el real, y las pruebas esperan condiciones (no
tiempos fijos).

## 7. Limitaciones conocidas

- **L1. Sin pruebas en dispositivos físicos.** Celulares, tabletas y los controles táctiles se
  probaron con emulación de Chromium. No se probó en Safari (iOS/iPadOS), Firefox ni equipos
  reales. Recomendación: una sesión piloto con los dispositivos del aula antes de usarlo con
  un grupo completo.
- **L2. Rendimiento real sin medir con GPU.** El cuello de botella principal (física, §6.1) se
  corrigió y se midió en CPU, pero los fps de Alto y Medio no se midieron en equipos con GPU ni
  en celulares reales. La resolución adaptativa compensa los equipos lentos. Si aun así va
  lento, SINU-01 lo sugiere y el perfil Bajo (2D) ofrece todas las actividades.
- **L3. La narración depende del navegador.** La voz usa la síntesis del sistema. Si no hay una
  voz en español, el navegador usa otra o no habla; los subtítulos siempre funcionan. El
  navegador de pruebas no tiene voces, así que la narración no se verificó de forma audible.
- **L4. Progreso local, sin servidor.** Cada navegador guarda sus partidas. Borrar los datos
  del navegador elimina el progreso; para conservarlo hay que exportar. No hay
  sincronización entre dispositivos.
- **L5. Panel docente sin contraseña.** Cualquiera con acceso al dispositivo puede verlo y
  editar la rúbrica. Es un panel pensado para uso en el aula, no un sistema de calificaciones.
- **L6. Cobertura de interfaz parcial en la resolución.** Por la interfaz y con respuestas se
  resolvieron siete actividades: diagnóstico, verificación final, tasas, puente, desafío 1,
  explicación e informe. Las otras 35 se abren, se comprueban sin respuesta y se les piden
  pistas de forma automática. Sus claves y funciones de verificación están cubiertas por las
  pruebas unitarias, pero la interacción con cada componente no se automatizó una por una.
- **L7. Física de Sketchbook y cannon.js.**
  - Hay mitigaciones (freno, lugar despejado, límite de paso), pero conducir sin cuidado por
    pendientes fuertes puede volcar el automóvil. «Shift + R» o el viaje rápido lo resuelven.
  - La cámara solo esquiva objetos estáticos: puede atravesar momentáneamente un vehículo.
  - El helicóptero es difícil para principiantes. No es necesario usarlo: todas las
    estaciones se alcanzan a pie, en automóvil o con el viaje rápido.
  - El avión de Sketchbook se conserva en el motor, pero no aparece en el mapa.
- **L8. Accesibilidad sin auditoría formal.** Hay teclado completo, regiones `aria-live`,
  contraste alto y una tipografía legible. No se hizo una prueba con lectores de pantalla
  (NVDA, VoiceOver) ni una auditoría WCAG. El mundo 3D en sí no es accesible para lectores de
  pantalla; el perfil 2D y los paneles sí son navegables.
- **L9. Recursos externos opcionales.** No se verificó desde este entorno la disponibilidad de
  los enlaces a PhET y GeoGebra (sección 11 de la base).
- **L10. Datos ficticios.** Las series del río son simuladas con fines educativos, como indica
  la base pedagógica. No describen la hidrología real del Sinú.

## 8. Cómo reproducir

```bash
npm install
npm test
npm run build
npm run test:e2e                  # unos 6 minutos sin GPU; capturas en docs/validation/screenshots
node tools/validation-report.js   # regenera validation/RESULTADOS_E2E.md
```
