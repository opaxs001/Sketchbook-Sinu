# Resultados de las pruebas de extremo a extremo

> Documento generado automáticamente por `tools/validation-report.js` a partir de
> `e2e-results.json` y `e2e-activities.json`. No editar a mano.

- **Fecha:** 2026-11-29T17:38:53.332Z
- **Navegador:** Chromium 131 (headless, WebGL SwiftShader)
- **Resultado:** 161 de 161 comprobaciones superadas.

| Grupo | Comprobaciones | Duración |
|---|---|---|
| ✔ Menú de inicio, créditos, configuración y contenidos | 26/26 | 9.5 s |
| ✔ Mundo 3D (perfil Medio): física, estaciones, diagnóstico, vehículos | 38/38 | 164.4 s |
| ✔ Perfil Alto (sombras y materiales PBR) | 3/3 | 10.3 s |
| ✔ Perfil Bajo (2D, sin WebGL) | 6/6 | 9.1 s |
| ✔ Móvil/tableta: controles táctiles en 3D | 6/6 | 11.1 s |
| ✔ Modo desarrollador: todas las actividades abren y responden | 49/49 | 61.0 s |
| ✔ Resolver actividades por la interfaz (correctas, errores, pistas y evidencias) | 16/16 | 6.6 s |
| ✔ Evaluaciones, explicación e informe por la interfaz | 14/14 | 13.3 s |
| ✔ Panel docente e informe | 3/3 | 4.3 s |

## ✔ Menú de inicio, créditos, configuración y contenidos

| | Comprobación | Detalle medido |
|---|---|---|
| ✔ | Botón #menu-start presente |  |
| ✔ | Botón #menu-continue presente |  |
| ✔ | Botón #menu-contents presente |  |
| ✔ | Botón #menu-credits presente |  |
| ✔ | Botón #menu-settings presente |  |
| ✔ | Botón #menu-fullscreen presente |  |
| ✔ | «Continuar partida» deshabilitado sin partidas |  |
| ✔ | Créditos mencionan «Acosprimi Polo Romero» |  |
| ✔ | Créditos mencionan «Universidad de Córdoba» |  |
| ✔ | Créditos mencionan «Licenciatura en Informática» |  |
| ✔ | Créditos mencionan «Inteligencia Artificial Aplicada a la Educación» |  |
| ✔ | Créditos mencionan «Víctor Castro Pérez» |  |
| ✔ | Créditos mencionan «Sketchbook» |  |
| ✔ | Créditos mencionan «swift502» |  |
| ✔ | Créditos mencionan «MIT» |  |
| ✔ | Créditos mencionan «three.js» |  |
| ✔ | Créditos mencionan «cannon.js» |  |
| ✔ | Configuración incluye «Perfil gráfico» |  |
| ✔ | Configuración incluye «Narración» |  |
| ✔ | Configuración incluye «Subtítulos» |  |
| ✔ | Configuración incluye «Contraste» |  |
| ✔ | Configuración incluye «Modo desarrollador» |  |
| ✔ | Pantalla completa responde (activa o explica la alternativa) |  |
| ✔ | Contenidos abre la Casa de los Saberes con tarjetas (8 temas + refuerzo) | 11 |
| ✔ | Un contenido se abre como actividad desde el menú |  |
| ✔ | Sin errores de JavaScript en la consola |  |

## ✔ Mundo 3D (perfil Medio): física, estaciones, diagnóstico, vehículos

| | Comprobación | Detalle medido |
|---|---|---|
| ✔ | El mundo 3D carga | 2298 ms |
| ✔ | HUD y minimapa visibles |  |
| ✔ | Ayuda de controles visible |  |
| ✔ | El personaje reposa sobre el terreno (no atraviesa el Trimesh) | {"y":1.969999976158142,"terreno":1.4} |
| ✔ | W mueve al personaje (> 2 m) | 2.24 |
| ✔ | Tras caminar sigue sobre el terreno | {"y":1.969999976158142,"terreno":1.4} |
| ✔ | Espacio hace saltar al personaje | {"antes":1.969999976158142,"maximo":2.3725565252412757} |
| ✔ | Cerca del Muelle se detecta la estación |  |
| ✔ | El aviso indica que está bloqueada |  |
| ✔ | E en estación bloqueada explica qué falta | Muelle de las Coordenadas · bloqueada Para abrir Muelle de las Coordenadas completa primero: Base Sinú. Entendido |
| ✔ | Cerca de la Base se detecta la estación |  |
| ✔ | E abre el panel de la Base Sinú |  |
| ✔ | El mundo se suspende con paneles abiertos |  |
| ✔ | Actividad bloqueada antes del diagnóstico |  |
| ✔ | Diagnóstico sin botón de pistas |  |
| ✔ | Diagnóstico muestra resultados solo al final: 5 de 5 | BASE SINÚ · DIAGNÓSTICO Diagnóstico inicial Diagnóstico terminado: 5 de 5 Ahora sí puedes ver las soluciones. Este resultado no es una n… |
| ✔ | Diagnóstico registrado con 5 respuestas únicas | {"fin":true,"n":5} |
| ✔ | Comparación desbloqueada tras el diagnóstico |  |
| ✔ | Caer al río devuelve al personaje a la orilla | {"x":-17.59619013089794,"y":2.757892047340662,"z":49.31319718025655,"suspended":false,"mode":"foot","state":"br","overlay":false,"t":7.83… |
| ✔ | El tablero del puente tiene colisión (el personaje se sostiene) | {"y":2.3438621332380754,"deckY":1.6} |
| ✔ | El automóvil aparece junto al jugador sin salir despedido | {"d":7.214022069968816,"v":2.2141819247645156} |
| ✔ | F sube al automóvil |  |
| ✔ | Controles de conducción en la ayuda |  |
| ✔ | El automóvil avanza con W (> 3 m) | 3.19 |
| ✔ | El automóvil rueda sobre el terreno | {"y":1.57754491237657,"terreno":1.1683074390257857} |
| ✔ | F baja del automóvil |  |
| ✔ | F sube al helicóptero |  |
| ✔ | El helicóptero se eleva con Shift | {"y":6.530533265828013,"terreno":4.5} |
| ✔ | M abre el mapa con viaje rápido |  |
| ✔ | El viaje rápido baja del helicóptero y lleva a la Base |  |
| ✔ | El helicóptero vuelve a su helipuerto | 0.00 |
| ✔ | Tras el viaje rápido el personaje responde a los controles |  |
| ✔ | P abre «Mi avance» |  |
| ✔ | Esc abre el menú de pausa |  |
| ✔ | Rendimiento medido (WebGL por software, referencia) | 5.5 fps |
| ✔ | Tras recargar, «Continuar partida» está disponible |  |
| ✔ | La partida continúa con el diagnóstico guardado |  |
| ✔ | Sin errores de JavaScript en la consola |  |

## ✔ Perfil Alto (sombras y materiales PBR)

| | Comprobación | Detalle medido |
|---|---|---|
| ✔ | El mundo 3D (Alto) carga |  |
| ✔ | Sombras activas en Alto |  |
| ✔ | Sin errores de JavaScript en la consola |  |

## ✔ Perfil Bajo (2D, sin WebGL)

| | Comprobación | Detalle medido |
|---|---|---|
| ✔ | Se muestra el mapa 2D |  |
| ✔ | No se crea ningún canvas WebGL |  |
| ✔ | Tocar la Base abre su panel |  |
| ✔ | Teclado: Enter sobre una estación la abre |  |
| ✔ | Estación bloqueada en 2D explica el requisito |  |
| ✔ | Sin errores de JavaScript en la consola |  |

## ✔ Móvil/tableta: controles táctiles en 3D

| | Comprobación | Detalle medido |
|---|---|---|
| ✔ | Capa táctil visible |  |
| ✔ | Joystick y botones |  |
| ✔ | El joystick mueve al personaje | 2.02 |
| ✔ | Aparece el botón «Entrar» cerca de una estación |  |
| ✔ | Tocar «Entrar» abre la estación |  |
| ✔ | Sin errores de JavaScript en la consola |  |

## ✔ Modo desarrollador: todas las actividades abren y responden

| | Comprobación | Detalle medido |
|---|---|---|
| ✔ | Insignia de modo desarrollador en el menú |  |
| ✔ | Partida de prueba en almacenamiento separado | {"key":"sinuquest.dev.v2","normal":0,"dev":1} |
| ✔ | Todas las actividades del catálogo tienen implementación |  |
| ✔ | Panel de desarrollo visible |  |
| ✔ | Catálogo con todas las actividades | 42 |
| ✔ | Actividad «diagnostico» abre (0 tareas) |  |
| ✔ | Actividad «comparacion» abre (3 tareas) |  |
| ✔ | Actividad «escala» abre (3 tareas) |  |
| ✔ | Actividad «organizacion» abre (1 tareas) |  |
| ✔ | Actividad «informacion» abre (2 tareas) |  |
| ✔ | Actividad «ejes» abre (2 tareas) |  |
| ✔ | Actividad «grafica» abre (2 tareas) |  |
| ✔ | Actividad «intervalos» abre (6 tareas) |  |
| ✔ | Actividad «extremosvar» abre (4 tareas) |  |
| ✔ | Actividad «tasas» abre (3 tareas) |  |
| ✔ | Actividad «trazador» abre (1 tareas) |  |
| ✔ | Actividad «exp1» abre (1 tareas) |  |
| ✔ | Actividad «exp2» abre (1 tareas) |  |
| ✔ | Actividad «exp3» abre (1 tareas) |  |
| ✔ | Actividad «exp4» abre (1 tareas) |  |
| ✔ | Actividad «exp5» abre (1 tareas) |  |
| ✔ | Actividad «explorar» abre (0 tareas) |  |
| ✔ | Actividad «des1» abre (2 tareas) |  |
| ✔ | Actividad «des2» abre (2 tareas) |  |
| ✔ | Actividad «des3» abre (2 tareas) |  |
| ✔ | Actividad «des4» abre (2 tareas) |  |
| ✔ | Actividad «des5» abre (3 tareas) |  |
| ✔ | Actividad «argumentacion» abre (3 tareas) |  |
| ✔ | Actividad «explicacion» abre (0 tareas) |  |
| ✔ | Actividad «verificacion» abre (0 tareas) |  |
| ✔ | Actividad «informe» abre (0 tareas) |  |
| ✔ | Actividad «mod1» abre (1 tareas) |  |
| ✔ | Actividad «mod2» abre (1 tareas) |  |
| ✔ | Actividad «mod3» abre (1 tareas) |  |
| ✔ | Actividad «mod4» abre (1 tareas) |  |
| ✔ | Actividad «mod5» abre (1 tareas) |  |
| ✔ | Actividad «tema1» abre (1 tareas) |  |
| ✔ | Actividad «tema2» abre (1 tareas) |  |
| ✔ | Actividad «tema3» abre (1 tareas) |  |
| ✔ | Actividad «tema4» abre (1 tareas) |  |
| ✔ | Actividad «tema5» abre (1 tareas) |  |
| ✔ | Actividad «tema6» abre (1 tareas) |  |
| ✔ | Actividad «tema7» abre (1 tareas) |  |
| ✔ | Actividad «tema8» abre (1 tareas) |  |
| ✔ | Actividad «lib-ordenar» abre (1 tareas) |  |
| ✔ | Actividad «lib-relacionar» abre (1 tareas) |  |
| ✔ | Actividad «lib-completar» abre (1 tareas) |  |
| ✔ | El panel de desarrollo salta a una actividad |  |
| ✔ | Sin errores de JavaScript en la consola |  |

## ✔ Resolver actividades por la interfaz (correctas, errores, pistas y evidencias)

| | Comprobación | Detalle medido |
|---|---|---|
| ✔ | Antes de responder no se muestra la solución |  |
| ✔ | Tasas e1 correcta al primer intento (punto decimal) |  |
| ✔ | Error típico (tasa = cambio) recibe retroalimentación específica, sin la respuesta | Parece que escribiste el cambio total. La tasa media reparte ese cambio entre los días transcurridos. |
| ✔ | Tasas e2 correcta en el reintento (coma decimal) |  |
| ✔ | Tasas e3 (comparar rapidez) correcta |  |
| ✔ | Evidencia: e1 primer intento, e2 un error + reintento, actividad completada | {"status":"completed","e1":1,"e2":[false,true]} |
| ✔ | Indicadores: no cuenta como primer intento global; 1 reintento | {"completed":true,"checks":3,"firstAttemptCorrect":false,"wrong":1,"retries":1,"hints":0,"autonomous":false} |
| ✔ | La primera pista es una pregunta orientadora, sin el valor | SINU-01 · PREGUNTA ORIENTADORA ¿El nivel del martes es mayor o menor que el del lunes? |
| ✔ | Los seis tramos del puente quedan reparados | 0.4 0.5 -0.3 0.6 -0.4 -0.5 |
| ✔ | La pista quedó registrada como ayuda |  |
| ✔ | Puente marcado como reparado en el progreso |  |
| ✔ | Desafío 1: el punto máximo se selecciona tocando la gráfica |  |
| ✔ | Confundir máximo con mayor incremento tiene retroalimentación propia | Cuidado: el nivel máximo no es lo mismo que el mayor aumento entre dos días. |
| ✔ | Desafío 1 completado (acepta la unidad escrita) |  |
| ✔ | El progreso persiste después de recargar | ["completed","completed","completed"] |
| ✔ | Sin errores de JavaScript en la consola |  |

## ✔ Evaluaciones, explicación e informe por la interfaz

| | Comprobación | Detalle medido |
|---|---|---|
| ✔ | Durante el diagnóstico no hay corrección ni pistas entre retos |  |
| ✔ | Diagnóstico: resultado al final (4 de 5 con un error deliberado) | BASE SINÚ · DIAGNÓSTICO Diagnóstico inicial Diagnóstico terminado: 4 de 5 Ahora sí puedes ver las soluciones. Este resu |
| ✔ | El diagnóstico no se puede repetir (única respuesta) |  |
| ✔ | Verificación final: 5 de 5 con la serie final | MIRADOR DEL CONSENSO · EVALUACIÓN Verificación final Verificación final terminada: 5 de 5 Compara con tu diagnóstico pa |
| ✔ | Comparación diagnóstico frente a verificación por habilidad |  |
| ✔ | Puntajes guardados (diagnóstico 4, verificación 5) | {"d":4,"v":5} |
| ✔ | Explicación: exige al menos dos evidencias | Selecciona al menos dos evidencias concretas. |
| ✔ | Explicación: exige un texto de al menos 40 caracteres | Tu texto necesita al menos 40 caracteres: incluye tu respuesta y cómo la apoyan los datos. |
| ✔ | Explicación: exige completar la autoevaluación | Revisa la autoevaluación: responde cada uno de los cuatro puntos. |
| ✔ | Explicación entregada con texto, evidencias y autoevaluación (sin calificación automática) | {"st":"completed","chars":108,"ev":2,"self":[true,true,true,true]} |
| ✔ | La rúbrica queda pendiente hasta que la puntúe el docente |  |
| ✔ | El informe del estudiante reúne evaluaciones y explicación | MIRADOR DEL CONSENSO · EVALUACIÓN Informe científico Tu informe reúne la evidencia de tu recorrido: diagnóstico y verif |
| ✔ | Informe entregado y registrado |  |
| ✔ | Sin errores de JavaScript en la consola |  |

## ✔ Panel docente e informe

| | Comprobación | Detalle medido |
|---|---|---|
| ✔ | El panel docente lista la partida |  |
| ✔ | El informe docente incluye la rúbrica | EVIDENCIAS DE APRENDIZAJE Informe docente · Eva  Exportar JSON  Exportar CSV  Imprimir informe completo Resumen Evaluaciones Habilidades … |
| ✔ | Sin errores de JavaScript en la consola |  |

## Recorrido por todas las actividades (modo desarrollador)

Para cada actividad del catálogo, la prueba:

1. La abre.
2. Cuenta sus tareas.
3. Pulsa «Comprobar» sin responder (no debe fallar ni revelar la solución).
4. Pide hasta tres pistas.
5. Guarda una captura en `screenshots/actividades/<id>.jpg`.

Las evaluaciones (diagnóstico y verificación final) no tienen botón de pista, por diseño.

| Actividad | Abre sin errores | Tareas | Pistas disponibles | Captura |
|---|---|---|---|---|
| `diagnostico` | ✔ | 0 | no | [ver](screenshots/actividades/diagnostico.jpg) |
| `comparacion` | ✔ | 3 | sí | [ver](screenshots/actividades/comparacion.jpg) |
| `escala` | ✔ | 3 | sí | [ver](screenshots/actividades/escala.jpg) |
| `organizacion` | ✔ | 1 | sí | [ver](screenshots/actividades/organizacion.jpg) |
| `informacion` | ✔ | 2 | sí | [ver](screenshots/actividades/informacion.jpg) |
| `ejes` | ✔ | 2 | sí | [ver](screenshots/actividades/ejes.jpg) |
| `grafica` | ✔ | 2 | sí | [ver](screenshots/actividades/grafica.jpg) |
| `intervalos` | ✔ | 6 | sí | [ver](screenshots/actividades/intervalos.jpg) |
| `extremosvar` | ✔ | 4 | sí | [ver](screenshots/actividades/extremosvar.jpg) |
| `tasas` | ✔ | 3 | sí | [ver](screenshots/actividades/tasas.jpg) |
| `trazador` | ✔ | 1 | sí | [ver](screenshots/actividades/trazador.jpg) |
| `exp1` | ✔ | 1 | sí | [ver](screenshots/actividades/exp1.jpg) |
| `exp2` | ✔ | 1 | sí | [ver](screenshots/actividades/exp2.jpg) |
| `exp3` | ✔ | 1 | sí | [ver](screenshots/actividades/exp3.jpg) |
| `exp4` | ✔ | 1 | sí | [ver](screenshots/actividades/exp4.jpg) |
| `exp5` | ✔ | 1 | sí | [ver](screenshots/actividades/exp5.jpg) |
| `explorar` | ✔ | 0 | no | [ver](screenshots/actividades/explorar.jpg) |
| `des1` | ✔ | 2 | sí | [ver](screenshots/actividades/des1.jpg) |
| `des2` | ✔ | 2 | sí | [ver](screenshots/actividades/des2.jpg) |
| `des3` | ✔ | 2 | sí | [ver](screenshots/actividades/des3.jpg) |
| `des4` | ✔ | 2 | sí | [ver](screenshots/actividades/des4.jpg) |
| `des5` | ✔ | 3 | sí | [ver](screenshots/actividades/des5.jpg) |
| `argumentacion` | ✔ | 3 | sí | [ver](screenshots/actividades/argumentacion.jpg) |
| `explicacion` | ✔ | 0 | no | [ver](screenshots/actividades/explicacion.jpg) |
| `verificacion` | ✔ | 0 | no | [ver](screenshots/actividades/verificacion.jpg) |
| `informe` | ✔ | 0 | no | [ver](screenshots/actividades/informe.jpg) |
| `mod1` | ✔ | 1 | sí | [ver](screenshots/actividades/mod1.jpg) |
| `mod2` | ✔ | 1 | sí | [ver](screenshots/actividades/mod2.jpg) |
| `mod3` | ✔ | 1 | sí | [ver](screenshots/actividades/mod3.jpg) |
| `mod4` | ✔ | 1 | sí | [ver](screenshots/actividades/mod4.jpg) |
| `mod5` | ✔ | 1 | sí | [ver](screenshots/actividades/mod5.jpg) |
| `tema1` | ✔ | 1 | sí | [ver](screenshots/actividades/tema1.jpg) |
| `tema2` | ✔ | 1 | sí | [ver](screenshots/actividades/tema2.jpg) |
| `tema3` | ✔ | 1 | sí | [ver](screenshots/actividades/tema3.jpg) |
| `tema4` | ✔ | 1 | sí | [ver](screenshots/actividades/tema4.jpg) |
| `tema5` | ✔ | 1 | sí | [ver](screenshots/actividades/tema5.jpg) |
| `tema6` | ✔ | 1 | sí | [ver](screenshots/actividades/tema6.jpg) |
| `tema7` | ✔ | 1 | sí | [ver](screenshots/actividades/tema7.jpg) |
| `tema8` | ✔ | 1 | sí | [ver](screenshots/actividades/tema8.jpg) |
| `lib-ordenar` | ✔ | 1 | sí | [ver](screenshots/actividades/lib-ordenar.jpg) |
| `lib-relacionar` | ✔ | 1 | sí | [ver](screenshots/actividades/lib-relacionar.jpg) |
| `lib-completar` | ✔ | 1 | sí | [ver](screenshots/actividades/lib-completar.jpg) |
