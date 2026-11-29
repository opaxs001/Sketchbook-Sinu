/**
 * Claves de respuesta (para desarrollo y docente). Se calculan a partir de las series
 * con el núcleo matemático, y las pruebas unitarias confirman que coinciden con los
 * valores del documento pedagógico. Nunca se muestran al estudiante antes de responder
 * (solo el modo desarrollador puede verlas).
 */
import { REFERENCE, FINAL_TEST, PRACTICE, Series, DAYS } from './series';
import { round, meanRate, summarize, variation, classify, ChangeKind, Model } from './mathcore';

export type Phase = 'diagnostico' | 'verificacion';

export const R5_STATEMENTS = [
	{ id: 'max', text: '«El nivel más alto fue el del viernes; ningún otro día lo igualó».', truth: true },
	{ id: 'siempre', text: '«El nivel aumentó todos los días de la semana».', truth: false },
	{ id: 'nunca', text: '«Como el domingo fue mayor que el lunes, el nivel nunca disminuyó entre un día y el siguiente».', truth: false },
];

export interface AssessmentSpec
{
	phase: Phase;
	series: Series;
	r1: { a: number, b: number };
	r2Day: number;
	r4: { x0: number, x1: number };
}

export const ASSESSMENT_SPECS: Record<Phase, AssessmentSpec> = {
	diagnostico: { phase: 'diagnostico', series: REFERENCE, r1: { a: 4, b: 0 }, r2Day: 5, r4: { x0: 2, x1: 4 } },
	verificacion: { phase: 'verificacion', series: FINAL_TEST, r1: { a: 4, b: 0 }, r2Day: 1, r4: { x0: 2, x1: 4 } },
};

export function assessmentKey(spec: AssessmentSpec)
{
	const s = spec.series;
	const sum = summarize(s);
	return {
		r1: round(s[spec.r1.a] - s[spec.r1.b], 2),
		r2: { x: spec.r2Day, y: s[spec.r2Day] },
		r3: { interval: sum.biggestDecrease.index, change: round(sum.biggestDecrease.value, 2) },
		r4: round(meanRate(s, spec.r4.x0, spec.r4.x1), 2),
		r5: { statement: 'max', evidence: sum.maxDays.slice() },
	};
}

/* ---------- Base Sinú ---------- */

export const COMPARACION_PAIRS = [[0, 1], [2, 3], [5, 6]].map(([a, b]) => ({
	a, b, change: variation(REFERENCE, a, b), kind: classify(variation(REFERENCE, a, b)) as ChangeKind,
}));

export const ESCALA = { division: 0.1, min: 1.5, max: 4.5, days: [3, 5], values: [REFERENCE[3], REFERENCE[5]] };

export const INFO_FIELDS = [
	{ id: 'dia', label: 'Día o momento de la medición', needed: true },
	{ id: 'valor', label: 'Valor del nivel', needed: true },
	{ id: 'unidad', label: 'Unidad (metros)', needed: true },
	{ id: 'camisa', label: 'Color de la camisa del observador', needed: false },
	{ id: 'azar', label: 'Un número al azar', needed: false },
];

/* ---------- Variaciones ---------- */

export const INTERVALS = [0, 1, 2, 3, 4, 5].map((i) => ({
	i, change: variation(REFERENCE, i, i + 1), kind: classify(variation(REFERENCE, i, i + 1)) as ChangeKind,
}));

export const EXTREMOS_VAR = (() =>
{
	const s = summarize(REFERENCE);
	return {
		maxIncrease: s.biggestIncrease, maxDecrease: s.biggestDecrease,
		net: s.net, increases: s.increases, decreases: s.decreases,
	};
})();

export const TASAS = {
	e1: { x0: 0, x1: 2, change: variation(REFERENCE, 0, 2), rate: meanRate(REFERENCE, 0, 2) },
	e2: { x0: 3, x1: 6, change: variation(REFERENCE, 3, 6), rate: meanRate(REFERENCE, 3, 6) },
	e3: { faster: 'jv', rateLM: meanRate(REFERENCE, 0, 2), rateJV: meanRate(REFERENCE, 3, 4) },
};

/** Puntos de control del trazador (se recalculan para cualquier serie activa). */
export function tracerCheckpoints(s: Series)
{
	return [
		{ id: 'p12', kind: 'predict' as const, x0: 1, x1: 2, change: variation(s, 1, 2), rate: meanRate(s, 1, 2) },
		{ id: 'p34', kind: 'predict' as const, x0: 3, x1: 4, change: variation(s, 3, 4), rate: meanRate(s, 3, 4) },
		{ id: 'r02', kind: 'rate' as const, x0: 0, x1: 2, change: variation(s, 0, 2), rate: meanRate(s, 0, 2) },
		{ id: 'r04', kind: 'rate' as const, x0: 0, x1: 4, change: variation(s, 0, 4), rate: meanRate(s, 0, 4) },
	];
}

/* ---------- Experimentos ---------- */

export const EXP_EXAMPLES: { [id: string]: number[] } = {
	exp1: [1.5, 1.8, 2.1, 2.4, 2.7, 3.0, 3.3],
	exp2: [2.4, 2.8, 4.0, 3.0, 3.6, 3.2, 2.7],
	exp3: [2.4, 2.8, 3.6, 3.0, 3.6, 3.2, 2.7],
	exp4: [2.4, 2.8, 2.8, 3.0, 3.6, 3.2, 2.7],
	exp5: [2.4, 2.8, 3.3, 3.0, 3.6, 3.2, 2.4],
};

/* ---------- Desafíos ---------- */

export const DESAFIOS = (() =>
{
	const s = summarize(REFERENCE);
	return {
		des1: { day: s.maxDays[0], value: s.max },
		des2: { day: s.minDays[0], value: s.min },
		des3: { interval: s.biggestIncrease.index, change: s.biggestIncrease.value },
		des4: { sunday: REFERENCE[6], saturday: REFERENCE[5], kind: classify(variation(REFERENCE, 5, 6)), change: variation(REFERENCE, 5, 6), magnitude: Math.abs(variation(REFERENCE, 5, 6)) },
		des5: { max: s.max, min: s.min, range: s.range, meaning: 'supera' },
	};
})();

/* ---------- Argumentación ---------- */

export const ARG_CLAIM = '«El río presentó una tendencia creciente durante toda la semana porque el domingo su nivel fue superior al del lunes».';
export const ARG_EVIDENCE = [
	{ id: 'neto', text: 'Domingo 2,7 m frente a lunes 2,4 m: aumento neto de +0,3 m.', valid: true },
	{ id: 'bajadas', text: 'Hubo disminuciones miércoles–jueves (−0,3 m), viernes–sábado (−0,4 m) y sábado–domingo (−0,5 m).', valid: true },
	{ id: 'todos', text: 'La tendencia depende de todos los intervalos, no solo del inicio y el final.', valid: true },
	{ id: 'nunca', text: 'El nivel nunca disminuyó.', valid: false },
	{ id: 'basta', text: 'Basta comparar el lunes y el domingo.', valid: false },
	{ id: 'maxdom', text: 'El máximo ocurrió el domingo.', valid: false },
];
export const ARG_CONCLUSIONS = [
	{ id: 'no-creciente', text: 'La afirmación es incorrecta: hubo un aumento neto de +0,3 m, pero también tres intervalos de disminución; no fue creciente toda la semana.', best: true },
	{ id: 'si-creciente', text: 'La afirmación es correcta: como el domingo superó al lunes, el río creció toda la semana.', best: false },
	{ id: 'siempre-bajo', text: 'La afirmación es incorrecta porque el río siempre bajó durante la semana.', best: false },
];

/* ---------- Contenidos ---------- */

export const PRACTICE_INTERVALS = [0, 1, 2, 3, 4, 5].map((i) => ({
	i, change: variation(PRACTICE, i, i + 1), kind: classify(variation(PRACTICE, i, i + 1)) as ChangeKind,
}));
export const WRONG_GRAPH = REFERENCE.map((v, i) => (i === 4 ? 3.0 : v));

/* ---------- Modelación ---------- */

export const MOD5_INFO = [
	{ id: 'mediciones', text: 'Mediciones reales durante más días', relevant: true },
	{ id: 'lluvias', text: 'Lluvias y caudal aguas arriba', relevant: true },
	{ id: 'metodo', text: 'Ubicación, método de medición y unidades', relevant: true },
	{ id: 'temporada', text: 'Temporada e historial del río', relevant: true },
	{ id: 'color', text: 'El color usado en la representación gráfica', relevant: false },
];

export const MOD5_SITUATIONS = [
	{ id: 'a', text: 'Afirmar que entre los días 0 y 6 el nivel subió 0,30 m.', answer: 'descripcion' },
	{ id: 'b', text: 'Estimar con el modelo el nivel del día 3,5.', answer: 'interpolacion' },
	{ id: 'c', text: 'Estimar con el modelo el nivel del día 9.', answer: 'extrapolacion' },
];

export const QUADRATIC_EXAMPLE: Model = { a: -0.1, b: 0.6, c: 2.0 };

export function dayName(i: number): string { return DAYS[i]; }
