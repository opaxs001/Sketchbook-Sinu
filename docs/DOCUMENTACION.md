# Sinú Quest: documentación del proyecto

Contenido:

1. Propuesta
2. Recorrido y narrativa
3. Correspondencia con la base pedagógica
4. Catálogo de actividades
5. SINU-01: mediación
6. Medición y evidencias
7. Guía para el docente
8. Modo desarrollador
9. Accesibilidad y dispositivos
10. Arquitectura técnica
11. Integración con Sketchbook

---

## 1. Propuesta

Sinú Quest convierte una semana de registros (ficticios) del nivel del río Sinú en un recorrido
por estaciones de monitoreo. Cada estación es un bloque de la base pedagógica
(`SinuQuest_Base_Pedagogica.txt`).

El recorrido es el hilo conductor y sirve para desplazarse. **La matemática ocurre en los
paneles de las estaciones**, donde el estudiante manipula los datos:

- arrastra fichas;
- coloca puntos en el plano;
- repara tramos del puente;
- mueve los niveles del laboratorio con controles deslizantes;
- ajusta parámetros de funciones y lee el limnímetro.

Se prefieren la manipulación y la experimentación a la lectura extensa.

**Principios de diseño:**

- **Exactitud matemática.** Las respuestas se comprueban con aritmética decimal exacta
  (`src/sinu/data/mathcore.ts`), sin errores de coma flotante. Se aceptan coma o punto decimal,
  el signo «+» opcional, el signo menos tipográfico (−) y la unidad escrita.
- **Primero el intento.** Ninguna solución se muestra antes de que el estudiante responda.
- **La destreza de juego no es dominio.** Conducir, volar, la velocidad o los reflejos no
  cuentan para ningún indicador. Ningún indicador usa tiempos.
- **Retroalimentación específica.** Cada error típico tiene su propio mensaje. Hay 26
  categorías, entre ellas: signo, magnitud, cambio frente a tasa, máximo frente a mayor
  aumento, rango frente a cambio neto, coordenadas invertidas e intervalo mal contado. Ningún
  mensaje revela la respuesta.

## 2. Recorrido y narrativa

> «La última creciente descalibró los sensores. Para recalibrarlos necesitamos entender una
> semana de registros del nivel del río». *SINU-01*

| # | Estación | Bloque | Se desbloquea al completar |
|---|---|---|---|
| 1 | **Base Sinú** | Diagnóstico y lectura de registros | — (inicio) |
| 2 | **Muelle de las Coordenadas** | Ejes, puntos y gráfica | Base Sinú |
| 3 | **Puente de las Variaciones** | Variaciones, extremos y tasas (el puente se repara tramo a tramo, también en el mundo 3D) | Muelle |
| 4 | **Laboratorio del Caudal** | Cinco experimentos y exploración libre | Puente |
| 5 | **Torre de Calibración** | Cinco desafíos de aplicación | Laboratorio |
| 6 | **Mirador del Consenso** | Argumentación, explicación, verificación final e informe | Torre |
| ★ | **Observatorio de Modelos** (opcional) | Modelación en cinco niveles (P→O→E→A) | Puente |
| ★ | **Casa de los Saberes** (siempre abierta) | 8 temas con demostración y práctica, más 3 ejercicios de refuerzo | — |

Ayudas para orientarse:

- Un haz dorado señala la siguiente estación.
- El mapa (M) permite viajar rápido a cualquier estación desbloqueada.
- El automóvil aparece junto al jugador cuando lo pide.
- El helicóptero espera en su helipuerto, junto al Observatorio.
- Caer al río devuelve al personaje a la última orilla segura, sin penalización.

## 3. Correspondencia con la base pedagógica

| Sección | Contenido exigido | Implementación |
|---|---|---|
| **01** Datos y principios | Series de referencia, final y práctica; tabla de cambios; resultados de referencia; aviso de datos ficticios | `data/series.ts` (series inmutables), `data/keys.ts` (cambios, extremos y tasas calculados a partir de las series). El aviso aparece en cada actividad con datos. Prueba unitaria `01 ·` |
| **02** Diagnóstico y verificación final | 5 retos por fase con series distintas; respuesta única; sin pistas, reintentos ni corrección hasta terminar; registro de exposición previa; evidencia del reto 5 igual al conjunto requerido | `activities/assessment.ts`: confirmación doble, sin botón de pista, resultados solo al final y comparación por habilidad (avance, mantenida, reforzar). Registra los contenidos consultados antes y la autodeclaración. Seleccionar todos los días no se acepta (`all-selected`) |
| **03** Lectura, organización y coordenadas | Comparación de niveles, limnímetro (divisiones de 0,1 m, escala de 1,5 a 4,5), fichas revueltas, terminal de registros; ejes, unidades y punto; construir la gráfica | Base Sinú (`activities/base.ts`) y Muelle (`activities/coords.ts`). El limnímetro es un tubo graduado manipulable; las fichas se ordenan arrastrando o con botones; los puntos se colocan tocando el plano o con un teclado alternativo |
| **04** Variaciones, extremos y tasas | Seis tramos con signo; mayor aumento, mayor disminución y cambio neto; tres tasas medias; trazador transversal | Puente (`activities/variations.ts`): cada tramo resuelto repara el puente en el panel y en el mundo 3D. El trazador (T) superpone la serie de referencia, la experimental, la de práctica y la del modelo |
| **05** Experimentación | 5 experimentos (siempre creciente, cima el miércoles, dos cimas iguales, un tramo quieto, vuelta al inicio) y exploración libre; niveles de 1,5 a 4,5 m en pasos de 0,1; restaurar la referencia | Laboratorio (`activities/lab.ts`): siete controles deslizantes con predicción → experimento → comprobación automática de la condición → explicación. La referencia nunca se modifica |
| **06** Cinco desafíos | Máximo, mínimo, mayor incremento, dato perdido y calibración del rango, cada uno con acción y registro | Torre (`activities/challenges.ts`): acción en la gráfica (tocar punto o tramo, ajustar el tubo) más un registro con día y valor |
| **07** Argumentación e informe | Argumentación guiada; explicación propia (≥ 40 caracteres, ≥ 2 evidencias, autoevaluación de 4 puntos); rúbrica de 4 criterios (0–2) puntuada por una persona; informe | Mirador (`activities/final.ts`, `ui/report.ts`). La explicación no se califica automáticamente: el docente la puntúa con la rúbrica en su panel |
| **08–10** Profundización | Nivel 1 constante, 2 afín, 3 por tramos (interpolación), 4 cuadrática (vértice, pendiente instantánea, simetría) y 5 modelación crítica (EAM, interpolación frente a extrapolación, límites del modelo y reflexión) | Observatorio (`activities/modeling.ts`): ciclo **P**redecir → **O**bservar → **E**xplicar → **A**plicar en cada nivel, con controles para a, b y c y cálculo del EAM en vivo. Se registra por separado del recorrido principal |
| **11** Contenidos complementarios | 8 temas con explicación, demostración manipulable y práctica; biblioteca de 3 refuerzos; recursos externos opcionales (PhET, GeoGebra); registrar si se consultaron antes del diagnóstico | Casa de los Saberes (`activities/contents.ts`), accesible también desde el menú principal (práctica independiente). Los recursos externos son enlaces opcionales |
| **12** Evaluación, seguimiento y mediación | 24 hitos y 19 actividades de práctica; distinguir completada, primer intento, errores, reintentos, ayudas, autonomía y evaluación final; informe con habilidades (necesita apoyo, en desarrollo, seguro); mediación escalonada de SINU-01 | `game/progress.ts` (prueba unitaria: 24 hitos y 19 de práctica), `ui/report.ts`, `ui/assistant.ts`; ver las secciones 5 y 6 |

Las claves de cada sección se verifican en `tests/pedagogy.test.ts`: series, cambios, rangos,
tasas, condiciones de los experimentos, desafíos, modelos y EAM.

## 4. Catálogo de actividades

Hay 42 actividades en total; el catálogo está en `src/sinu/data/catalog.ts`.

| Estación | Actividades |
|---|---|
| Base Sinú | Diagnóstico inicial · Comparación de niveles · Lectura del limnímetro · Fichas revueltas · Terminal de registros |
| Muelle | Ejes, unidades y un punto · Construye la gráfica |
| Puente | Repara los seis tramos · Extremos y cambio semanal · Tres tasas medias · Trazador matemático (herramienta transversal, tecla T) |
| Laboratorio | Experimentos 1–5 · Exploración libre |
| Torre | Desafíos 1–5 |
| Mirador | Argumentación guiada · Tu explicación con evidencias · Verificación final · Informe científico |
| Observatorio (opcional) | Niveles 1–5 |
| Casa de los Saberes | Temas 1–8 (lectura, plano, gráficas, variaciones, extremos y rango, tasa media, argumentación, modelación) · Refuerzo: ordenar, relacionar, completar |

## 5. SINU-01: mediación

SINU-01 es un pequeño dron que acompaña al estudiante con mensajes breves y subtítulos.

- **Ayuda escalonada por tarea** (botón «Pista»):
  1. Una pregunta orientadora.
  2. Una pista conceptual.
  3. Un ejemplo guiado *con otros números*. Este nivel solo se habilita **después de un
     intento propio**.
- **Nunca da la respuesta.** Los ejemplos usan otros datos; las soluciones solo aparecen
  después de resolver. En el diagnóstico y en la verificación final el asistente no ofrece
  ayuda.
- **Narración por voz** con la síntesis de voz del navegador (voz en español si existe). Se
  puede activar o desactivar y ajustar su velocidad. Los subtítulos siempre están disponibles
  y también se pueden desactivar. La frecuencia de mensajes es configurable.
- **H** abre el menú del asistente: «¿Qué hago ahora?», repetir el último mensaje, activar o
  silenciar la voz y ver los controles.

## 6. Medición y evidencias

Todo se registra por **comprobación**: cada tarea dentro de una actividad guarda sus intentos
con hora, respuesta, acierto y categoría de error, más las pistas pedidas.

| Indicador | Definición |
|---|---|
| Completada | Todas las comprobaciones obligatorias resueltas |
| Primer intento correcto | Completada y **todas** sus comprobaciones acertadas en el primer intento |
| Respuestas incorrectas | Número de intentos fallidos |
| Reintentos | Intentos después del primero en cada comprobación |
| Ayudas | Pistas recibidas |
| Resolución autónoma | Primer intento correcto **y** sin ayudas |
| Habilidades | 8 habilidades. Por comprobación resuelta: 1 punto (primer intento y sin ayuda), 0,5 (un reintento o una ayuda) o 0. Nivel: ≥ 0,8 seguro, ≥ 0,5 en desarrollo, < 0,5 necesita apoyo |
| Evaluación | Diagnóstico y verificación final (de 0 a 5), con comparación por reto |

Reglas que protegen la medición:

- Los intentos posteriores a resolver una comprobación (al repasar) no alteran los indicadores.
- Los tiempos se guardan solo como marcas de fecha; no se usan como medida.
- Si se consultaron contenidos antes del diagnóstico, el informe lo advierte.

## 7. Guía para el docente

1. **Preparación.** Sirve el juego desde un computador del aula (`JUGAR-Windows.bat` o
   `node tools/serve.js`) y comparte la dirección de red local que aparece en la consola.
2. **Durante la clase.** Cada estudiante crea su partida con nombre y grupo. El progreso se
   guarda en el navegador de su dispositivo (`localStorage`). Puede continuar en otra sesión
   desde «Continuar partida».
3. **Revisión.** Abre el **Panel docente** desde el menú principal. Allí puedes:
   - ver las partidas del dispositivo, con su avance, puntajes e hitos;
   - abrir el informe completo de cada estudiante: evaluaciones, habilidades, actividades,
     textos y registros de laboratorio;
   - **puntuar la rúbrica** de la explicación (cuatro criterios de 0 a 2);
   - **exportar** el informe en JSON o CSV, o **imprimirlo / guardarlo como PDF**;
   - **importar** los JSON entregados por los estudiantes desde sus propios dispositivos (el
     botón «Entregar informe» del Mirador descarga ese archivo).
4. **Interpretación.** Los indicadores describen el proceso. No son una nota ni miden la
   velocidad.

## 8. Modo desarrollador

Se activa en Configuración → «Activar modo desarrollador» y recarga la aplicación. Una insignia
lo indica en el menú. Mientras está activo:

- **Las partidas se guardan aparte** (`sinuquest.dev.v2`) y nunca se mezclan con el progreso
  académico (`sinuquest.save.v2`).
- Todas las estaciones y actividades quedan desbloqueadas. Cada tarea muestra su clave
  («solo modo desarrollador»).
- El **panel de desarrollo** (tecla `) tiene estas secciones:
  - **Navegación:** saltar a cualquier actividad o estación, simular una estación completa y
    reiniciar la partida de prueba.
  - **Gráficos:** perfil, sombras y depuración de la física de cannon.
  - **Cámara:** cámara libre (Shift + C), distancia y escala de tiempo.
  - **Animaciones** del personaje.
  - **Vehículos:** traer el automóvil, ir al automóvil, ir al helipuerto.
  - **Prueba de controles:** muestra las acciones activas del receptor actual.
  - **Pedagogía.**
- La rueda del ratón cambia la escala de tiempo, como en el Sketchbook original.

## 9. Accesibilidad y dispositivos

- **Tipografía Atkinson Hyperlegible**, diseñada para baja visión. Tamaño de texto ajustable y
  modo de **alto contraste**.
- **Reducir movimiento**: menos animaciones en la interfaz y en el mapa 2D.
- **Teclado completo** en los paneles: foco visible, botones alternativos para arrastrar y
  colocar puntos, y regiones `aria-live` para la retroalimentación.
- **Subtítulos** del asistente y narración opcional.
- **Controles táctiles**: joystick, zona de cámara y botones contextuales (a pie, automóvil,
  helicóptero). Los botones principales miden al menos 44 px de alto y los secundarios, 36 px.
- **Pantalla completa** con alternativas: en iOS, donde Safari no la permite, se explica cómo
  usar «Agregar a pantalla de inicio». En celulares se intenta fijar la orientación
  horizontal.
- **Perfil Bajo 2D** para equipos sin WebGL o lentos.
- Sensibilidad de cámara e inversión del eje vertical configurables.

## 10. Arquitectura técnica

```
main.ts (App) ─ menú, configuración, almacenamiento, superposiciones, asistente, audio
   └─ Game.ts ─ estado del recorrido, desbloqueos, HUD, teclas, apertura de estaciones y actividades
        ├─ world3d/RiverWorld.ts  (perfiles Alto y Medio) ─ usa World de Sketchbook
        ├─ world2d/Map2D.ts       (perfil Bajo) ─ SVG/DOM, sin WebGL
        └─ activities/*           ─ Runner (framework.ts): tareas, comprobación, pistas, registro
data/   series · mathcore (decimal exacto) · check (verificación tolerante con categorías de error)
        keys (claves derivadas de las series) · catalog · layout (mapa compartido 2D/3D)
game/progress.ts  modelo de datos de la partida, indicadores, desbloqueos, habilidades, rúbrica
```

- **Compilación:** webpack 5 + TypeScript 5.9, en un solo paquete `dist/js/sinuquest.js`
  (unos 1,4 MB minificado, con las fuentes incluidas). Los modelos `.glb` de Sketchbook están
  en `dist/assets/models/`.
- **Almacenamiento:**
  - `localStorage`: `sinuquest.settings.v2`, `sinuquest.save.v2` y, en modo desarrollador,
    `sinuquest.dev.v2`;
  - `sessionStorage`: `sinuquest.resume` (reanudar tras cambiar el perfil gráfico).
- **Audio:** ambiente del río y efectos sintetizados con Web Audio. No hay archivos de audio.

## 11. Integración con Sketchbook

Sinú Quest no reimplementa el motor: crea un `World` de Sketchbook y le agrega su escenario.
Los archivos del motor que se modificaron lo indican en su primera línea; el detalle completo
se obtiene con `git diff 0cbaf02 -- src/ts`.

- **Mundo y física.**
  - El terreno es un `CANNON.Trimesh` generado a partir de la misma función de altura que usa
    el mapa 2D (`data/layout.ts`). cannon.js no tiene colisión de esfera contra *Heightfield*.
  - El puente, el muelle y los objetos son cajas estáticas.
  - La consulta de triángulos del terreno no usa el octree de cannon (devolvía ~1000
    triángulos por consulta en un terreno casi plano). Se resuelve por celdas de la cuadrícula
    y devuelve 4 triángulos (`buildTerrain`).
  - El paso de tiempo se limita a 1/20 s, con un máximo de 3 subpasos de física por cuadro.
    Así se evita que los cuerpos atraviesen el terreno con pocos fps y que la física se
    acumule en equipos lentos.
  - Los límites del mundo devuelven al jugador al punto de inicio.
- **Personaje:** el *boxman* de Sketchbook con su máquina de estados completa (caminar,
  correr, saltar, caer, subir y bajar de vehículos).
- **Vehículos:** el `Car` (con `RaycastVehicle`) y el `Helicopter` de Sketchbook.
  - **Automóvil.** Se pide junto al jugador en un lugar plano y despejado (`freeSpot`) y
    aparece en reposo y nivelado (`placeBody`). Estacionado y sin conductor queda frenado para
    que no ruede por las pendientes.
  - **Bajar.** Una pulsación breve de F basta: el automóvil frena hasta detenerse y el
    personaje baja.
  - **Viaje rápido en vehículo.** El personaje baja al instante; el helicóptero vuelve a su
    helipuerto.
- **Cámara:** la cámara en tercera persona de Sketchbook, con dos ajustes:
  - un límite vertical de −35°;
  - en cada cuadro se acerca al personaje si un objeto estático se interpone (por ejemplo, la
    baranda del puente) y nunca baja del terreno ni del agua.
- **Entrada:** el `InputManager` de Sketchbook recibe además pulsaciones virtuales de los
  controles táctiles, se deshabilita mientras hay paneles abiertos y suelta las teclas al
  perder el foco de la ventana.
- **Perfiles:**
  - **Alto:** `MeshStandardMaterial`, sombras en cascada (three-csm, 2 cascadas de 1024 px,
    PCF), FXAA, cuadrícula de terreno de 2 m y más vegetación. Resolución entre ×0,7 y ×1,5.
  - **Medio:** `MeshLambertMaterial`, sin sombras dinámicas, cuadrícula de 4 m. Resolución
    entre ×0,5 y ×1.
  - **Resolución adaptativa (Alto y Medio):** cada segundo se miden los fps. La resolución
    baja con menos de 45 fps y sube con más de 56. Si al mínimo sigue por debajo de 24 fps,
    SINU-01 sugiere cambiar de perfil.
  - **Vegetación instanciada en bloques de 80 m** con esfera envolvente propia, para que se
    descarten los bloques fuera de cámara (también en las sombras) y los cubiertos por la
    niebla.
  - **Bajo:** no crea ningún `World` ni contexto WebGL.
