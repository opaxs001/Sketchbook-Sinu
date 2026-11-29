/**
 * Catálogo pedagógico: estaciones, actividades, hitos y habilidades.
 * Mantiene el inventario de cobertura del documento “Sinú Quest — Base pedagógica”.
 */

export type StationId = 'base' | 'muelle' | 'puente' | 'laboratorio' | 'torre' | 'mirador' | 'observatorio' | 'casa';

export type SkillId = 'lectura' | 'coordenadas' | 'variaciones' | 'tasa' | 'extremos' | 'argumentacion' | 'experimentacion' | 'modelacion';

export const SKILLS: { id: SkillId, name: string }[] = [
	{ id: 'lectura', name: 'Lectura, comparación y organización de datos' },
	{ id: 'coordenadas', name: 'Coordenadas y gráficas' },
	{ id: 'variaciones', name: 'Variaciones y signo del cambio' },
	{ id: 'tasa', name: 'Tasa media de cambio' },
	{ id: 'extremos', name: 'Extremos, rango y cambio neto' },
	{ id: 'argumentacion', name: 'Argumentación con evidencia' },
	{ id: 'experimentacion', name: 'Experimentación con condiciones' },
	{ id: 'modelacion', name: 'Funciones y modelación (opcional)' },
];

export type ActivityKind = 'diagnostic' | 'practice' | 'experiment' | 'challenge' | 'final' | 'report' | 'tool' | 'model' | 'content' | 'library' | 'explore';

export interface ActivityMeta
{
	id: string;
	station: StationId;
	title: string;
	/** Frase breve que aparece en la tarjeta (sin dar la respuesta). */
	teaser: string;
	kind: ActivityKind;
	/** Cuenta entre los 24 hitos principales. */
	milestone: boolean;
	/** Cuenta entre las 19 actividades con comprobaciones de práctica/aplicación. */
	practice: boolean;
	skills: SkillId[];
	/** Requisitos dentro de la estación (ids de actividades). */
	requires?: string[];
	/** Bloque del documento. */
	block: string;
}

export interface StationMeta
{
	id: StationId;
	name: string;
	short: string;
	tagline: string;
	block: string;
	color: string;
	optional?: boolean;
	/** Estaciones que deben completarse antes. */
	requires: StationId[];
	icon: string;
}

export const STATIONS: StationMeta[] = [
	{ id: 'base', name: 'Base Sinú', short: 'Base', tagline: 'Diagnóstico y registros de la semana', block: 'Diagnóstico, Base Sinú', color: '#c58b3a', requires: [], icon: 'house' },
	{ id: 'muelle', name: 'Muelle de las Coordenadas', short: 'Muelle', tagline: 'Ejes, puntos y la gráfica del río', block: 'Coordenadas', color: '#2f7f86', requires: ['base'], icon: 'dock' },
	{ id: 'puente', name: 'Puente de las Variaciones', short: 'Puente', tagline: 'Seis tramos, seis cambios', block: 'Variaciones', color: '#b5523b', requires: ['muelle'], icon: 'bridge' },
	{ id: 'laboratorio', name: 'Laboratorio del Caudal', short: 'Laboratorio', tagline: 'Predice, experimenta y explica', block: 'Experimentación', color: '#4f7a3a', requires: ['puente'], icon: 'flask' },
	{ id: 'torre', name: 'Torre de Calibración', short: 'Torre', tagline: 'Cinco desafíos de aplicación', block: 'Aplicación', color: '#8a5a9e', requires: ['laboratorio'], icon: 'tower' },
	{ id: 'mirador', name: 'Mirador del Consenso', short: 'Mirador', tagline: 'Argumentar, verificar e informar', block: 'Evaluación', color: '#d0703a', requires: ['torre'], icon: 'eye' },
	{ id: 'observatorio', name: 'Observatorio de Modelos', short: 'Observatorio', tagline: 'Funciones y modelos (opcional)', block: 'Modelación opcional', color: '#3b5f9e', optional: true, requires: ['puente'], icon: 'dome' },
	{ id: 'casa', name: 'Casa de los Saberes', short: 'Saberes', tagline: 'Contenidos, demostraciones y refuerzo', block: 'Contenidos y refuerzo', color: '#6f6a3a', optional: true, requires: [], icon: 'book' },
];

export const ACTIVITIES: ActivityMeta[] = [
	// --- Base Sinú (5 hitos, incluido el diagnóstico) ---
	{ id: 'diagnostico', station: 'base', title: 'Diagnóstico inicial', teaser: 'Cinco retos sin ayudas: muestra lo que ya sabes.', kind: 'diagnostic', milestone: true, practice: false, skills: [], block: 'Diagnóstico' },
	{ id: 'comparacion', station: 'base', title: 'Comparación de niveles', teaser: '¿Subió o bajó? El signo de la resta lo cuenta.', kind: 'practice', milestone: true, practice: true, skills: ['lectura', 'variaciones'], requires: ['diagnostico'], block: 'Base Sinú' },
	{ id: 'escala', station: 'base', title: 'Lectura del limnímetro', teaser: 'Una regla graduada en décimas de metro.', kind: 'practice', milestone: true, practice: true, skills: ['lectura'], requires: ['diagnostico'], block: 'Base Sinú' },
	{ id: 'organizacion', station: 'base', title: 'Fichas revueltas', teaser: 'La tormenta mezcló los registros. Ordénalos.', kind: 'practice', milestone: true, practice: true, skills: ['lectura'], requires: ['diagnostico'], block: 'Base Sinú' },
	{ id: 'informacion', station: 'base', title: 'Terminal de registros', teaser: '¿Qué datos hacen falta para que una medición tenga sentido?', kind: 'practice', milestone: true, practice: false, skills: ['lectura'], requires: ['diagnostico'], block: 'Base Sinú' },
	// --- Coordenadas (2) ---
	{ id: 'ejes', station: 'muelle', title: 'Ejes, unidades y un punto', teaser: 'Cada eje cuenta una magnitud distinta.', kind: 'practice', milestone: true, practice: true, skills: ['coordenadas'], block: 'Coordenadas' },
	{ id: 'grafica', station: 'muelle', title: 'Construye la gráfica', teaser: 'Siete pares ordenados y sus segmentos.', kind: 'practice', milestone: true, practice: true, skills: ['coordenadas'], block: 'Coordenadas' },
	// --- Variaciones (3) + trazador transversal ---
	{ id: 'intervalos', station: 'puente', title: 'Repara los seis tramos', teaser: 'Cada tramo del puente es un intervalo entre dos días.', kind: 'practice', milestone: true, practice: true, skills: ['variaciones'], block: 'Variaciones' },
	{ id: 'extremosvar', station: 'puente', title: 'Extremos y cambio semanal', teaser: 'El mayor ascenso, el mayor descenso y el balance de la semana.', kind: 'practice', milestone: true, practice: true, skills: ['variaciones', 'extremos'], block: 'Variaciones' },
	{ id: 'tasas', station: 'puente', title: 'Tres tasas medias', teaser: 'Cambio total dividido entre el tiempo transcurrido.', kind: 'practice', milestone: true, practice: true, skills: ['tasa'], block: 'Variaciones' },
	{ id: 'trazador', station: 'puente', title: 'Trazador matemático', teaser: 'Recorre la semana día a día: predice y comprueba.', kind: 'tool', milestone: false, practice: false, skills: ['tasa', 'variaciones'], block: 'Trazador transversal' },
	// --- Experimentación (5) ---
	{ id: 'exp1', station: 'laboratorio', title: 'Experimento 1 · Siempre creciente', teaser: '¿Qué debe cumplirse para crecer toda la semana?', kind: 'experiment', milestone: true, practice: true, skills: ['experimentacion', 'variaciones'], block: 'Experimentación' },
	{ id: 'exp2', station: 'laboratorio', title: 'Experimento 2 · Miércoles en la cima', teaser: 'Un máximo único a mitad de semana.', kind: 'experiment', milestone: true, practice: true, skills: ['experimentacion', 'extremos'], block: 'Experimentación' },
	{ id: 'exp3', station: 'laboratorio', title: 'Experimento 3 · Dos cimas iguales', teaser: 'Dos días comparten el valor más alto.', kind: 'experiment', milestone: true, practice: true, skills: ['experimentacion', 'extremos'], block: 'Experimentación' },
	{ id: 'exp4', station: 'laboratorio', title: 'Experimento 4 · Un tramo quieto', teaser: 'Dos días seguidos con el mismo nivel.', kind: 'experiment', milestone: true, practice: true, skills: ['experimentacion', 'variaciones'], block: 'Experimentación' },
	{ id: 'exp5', station: 'laboratorio', title: 'Experimento 5 · Vuelta al inicio', teaser: 'Lunes igual a domingo, con cambios en medio.', kind: 'experiment', milestone: true, practice: true, skills: ['experimentacion', 'extremos'], block: 'Experimentación' },
	{ id: 'explorar', station: 'laboratorio', title: 'Exploración libre', teaser: 'Mueve los niveles y observa qué cambia.', kind: 'explore', milestone: false, practice: false, skills: [], block: 'Experimentación' },
	// --- Desafíos (5) ---
	{ id: 'des1', station: 'torre', title: 'Desafío 1 · Localizar el máximo', teaser: 'El día y la altura exacta.', kind: 'challenge', milestone: true, practice: true, skills: ['extremos'], block: 'Desafíos' },
	{ id: 'des2', station: 'torre', title: 'Desafío 2 · Localizar el mínimo', teaser: 'Compara todos los niveles.', kind: 'challenge', milestone: true, practice: true, skills: ['extremos'], block: 'Desafíos' },
	{ id: 'des3', station: 'torre', title: 'Desafío 3 · Mayor incremento', teaser: 'El intervalo que más subió.', kind: 'challenge', milestone: true, practice: true, skills: ['variaciones'], block: 'Desafíos' },
	{ id: 'des4', station: 'torre', title: 'Desafío 4 · El dato perdido', teaser: 'Reconstruye un extremo del último tramo.', kind: 'challenge', milestone: true, practice: true, skills: ['variaciones', 'lectura'], block: 'Desafíos' },
	{ id: 'des5', station: 'torre', title: 'Desafío 5 · Calibración del rango', teaser: 'Máximo, mínimo y lo que significa su diferencia.', kind: 'challenge', milestone: true, practice: true, skills: ['extremos'], block: 'Desafíos' },
	// --- Evaluación final (4) ---
	{ id: 'argumentacion', station: 'mirador', title: 'Argumentación guiada', teaser: 'Un vecino afirma algo sobre la semana. ¿Tiene razón?', kind: 'final', milestone: true, practice: true, skills: ['argumentacion'], block: 'Evaluación' },
	{ id: 'explicacion', station: 'mirador', title: 'Tu explicación con evidencias', teaser: 'Con tus palabras y con datos.', kind: 'final', milestone: true, practice: false, skills: ['argumentacion'], requires: ['argumentacion'], block: 'Evaluación' },
	{ id: 'verificacion', station: 'mirador', title: 'Verificación final', teaser: 'Cinco retos equivalentes con otra semana.', kind: 'diagnostic', milestone: true, practice: false, skills: [], requires: ['explicacion'], block: 'Evaluación' },
	{ id: 'informe', station: 'mirador', title: 'Informe científico', teaser: 'Reúne tus evidencias y entrégalas.', kind: 'report', milestone: true, practice: false, skills: [], requires: ['verificacion'], block: 'Evaluación' },
	// --- Modelación opcional (5 niveles) ---
	{ id: 'mod1', station: 'observatorio', title: 'Nivel 1 · Función constante', teaser: 'Una altura que no cambia.', kind: 'model', milestone: false, practice: false, skills: ['modelacion'], block: 'Modelación' },
	{ id: 'mod2', station: 'observatorio', title: 'Nivel 2 · Función afín', teaser: 'Pendiente y altura inicial.', kind: 'model', milestone: false, practice: false, skills: ['modelacion'], requires: ['mod1'], block: 'Modelación' },
	{ id: 'mod3', station: 'observatorio', title: 'Nivel 3 · Por tramos', teaser: 'Entre registros solo hay estimaciones.', kind: 'model', milestone: false, practice: false, skills: ['modelacion'], requires: ['mod2'], block: 'Modelación' },
	{ id: 'mod4', station: 'observatorio', title: 'Nivel 4 · Función cuadrática', teaser: 'Vértice, simetría y tasas que cambian.', kind: 'model', milestone: false, practice: false, skills: ['modelacion'], requires: ['mod3'], block: 'Modelación' },
	{ id: 'mod5', station: 'observatorio', title: 'Nivel 5 · Modelación crítica', teaser: '¿Qué modelo describe mejor? ¿Qué no podemos saber?', kind: 'model', milestone: false, practice: false, skills: ['modelacion'], requires: ['mod4'], block: 'Modelación' },
	// --- Contenidos (8) y biblioteca de refuerzo (3) ---
	{ id: 'tema1', station: 'casa', title: 'Lectura de datos', teaser: 'Día, fila y punto cuentan lo mismo.', kind: 'content', milestone: false, practice: false, skills: ['lectura'], block: 'Contenidos' },
	{ id: 'tema2', station: 'casa', title: 'Plano cartesiano', teaser: 'Pares ordenados (día; nivel).', kind: 'content', milestone: false, practice: false, skills: ['coordenadas'], block: 'Contenidos' },
	{ id: 'tema3', station: 'casa', title: 'Gráficas', teaser: 'Primero puntos, luego segmentos.', kind: 'content', milestone: false, practice: false, skills: ['coordenadas'], block: 'Contenidos' },
	{ id: 'tema4', station: 'casa', title: 'Variaciones', teaser: 'Final menos inicial.', kind: 'content', milestone: false, practice: false, skills: ['variaciones'], block: 'Contenidos' },
	{ id: 'tema5', station: 'casa', title: 'Extremos y rango', teaser: 'El más alto, el más bajo y su distancia.', kind: 'content', milestone: false, practice: false, skills: ['extremos'], block: 'Contenidos' },
	{ id: 'tema6', station: 'casa', title: 'Tasa media', teaser: 'Cambio por cada día.', kind: 'content', milestone: false, practice: false, skills: ['tasa'], block: 'Contenidos' },
	{ id: 'tema7', station: 'casa', title: 'Argumentación', teaser: 'Afirmación + evidencia pertinente.', kind: 'content', milestone: false, practice: false, skills: ['argumentacion'], block: 'Contenidos' },
	{ id: 'tema8', station: 'casa', title: 'Modelación', teaser: 'Los parámetros a, b y c.', kind: 'content', milestone: false, practice: false, skills: ['modelacion'], block: 'Contenidos' },
	{ id: 'lib-ordenar', station: 'casa', title: 'Refuerzo · Ordenar', teaser: 'Reconstruye la semana.', kind: 'library', milestone: false, practice: false, skills: ['lectura'], block: 'Biblioteca' },
	{ id: 'lib-relacionar', station: 'casa', title: 'Refuerzo · Relacionar', teaser: 'Cada intervalo con su cambio.', kind: 'library', milestone: false, practice: false, skills: ['variaciones'], block: 'Biblioteca' },
	{ id: 'lib-completar', station: 'casa', title: 'Refuerzo · Completar', teaser: 'El día y el valor máximo.', kind: 'library', milestone: false, practice: false, skills: ['extremos'], block: 'Biblioteca' },
];

export function activity(id: string): ActivityMeta
{
	const a = ACTIVITIES.find((x) => x.id === id);
	if (!a) throw new Error('Actividad desconocida: ' + id);
	return a;
}
export function station(id: StationId): StationMeta
{
	return STATIONS.find((s) => s.id === id);
}
export function activitiesOf(st: StationId): ActivityMeta[]
{
	return ACTIVITIES.filter((a) => a.station === st);
}
/** Actividades necesarias para considerar completa una estación. */
export function requiredOf(st: StationId): ActivityMeta[]
{
	return activitiesOf(st).filter((a) => a.kind !== 'tool' && a.kind !== 'explore');
}
export const MILESTONES = ACTIVITIES.filter((a) => a.milestone);
export const PRACTICE_ACTIVITIES = ACTIVITIES.filter((a) => a.practice);

/** Retos del diagnóstico y de la verificación final (mismo orden, misma habilidad). */
export const ASSESSMENT_ITEMS: { id: string, title: string, skill: SkillId }[] = [
	{ id: 'r1', title: 'Comparar valores', skill: 'lectura' },
	{ id: 'r2', title: 'Ubicar un registro', skill: 'coordenadas' },
	{ id: 'r3', title: 'Mayor disminución', skill: 'variaciones' },
	{ id: 'r4', title: 'Tasa media', skill: 'tasa' },
	{ id: 'r5', title: 'Conclusión con evidencia', skill: 'argumentacion' },
];

export const EXTERNAL_RESOURCES = [
	{ name: 'PhET · Pendiente e intersección (Graphing Slope-Intercept)', url: 'https://phet.colorado.edu/es/simulations/graphing-slope-intercept', note: 'Simulación de la Universidad de Colorado (CC-BY 4.0).' },
	{ name: 'PhET · Funciones cuadráticas (Graphing Quadratics)', url: 'https://phet.colorado.edu/es/simulations/graphing-quadratics', note: 'Simulación de la Universidad de Colorado (CC-BY 4.0).' },
	{ name: 'GeoGebra · Calculadora gráfica', url: 'https://www.geogebra.org/graphing?lang=es', note: 'Herramienta externa gratuita para uso no comercial.' },
];
