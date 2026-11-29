/**
 * Núcleo matemático puro (sin DOM ni three.js) — probado con `npm test`.
 * Reglas del documento pedagógico:
 *  Variación = valor final − valor inicial (m)
 *  Tasa media = variación / tiempo transcurrido (m/día)
 *  Rango = máximo − mínimo
 *  Una tasa entre días iguales no está definida.
 */
import { Series } from './series';

export const EPS = 1e-6;

/** Redondeo seguro a n decimales (evita 0.30000000000000004). */
export function round(v: number, n: number = 2): number
{
	const f = Math.pow(10, n);
	return Math.round((v + (v >= 0 ? EPS / 10 : -EPS / 10)) * f) / f;
}

export function approxEq(a: number, b: number, tol: number = 0.001): boolean
{
	return Math.abs(a - b) <= tol + EPS;
}

/**
 * Interpreta un número escrito por el estudiante.
 * Admite coma o punto decimal, signo "+", "-" o "−", espacios y unidades al final
 * (m, m/día, m/dia, metros). Devuelve null si no es un número.
 */
export function parseNumber(raw: string): number | null
{
	if (raw === undefined || raw === null) return null;
	let s = String(raw).trim().toLowerCase();
	if (s === '') return null;
	s = s.replace(/[\u2212\u2013\u2014]/g, '-');   // signos menos tipográficos
	s = s.replace(/\s+/g, '');
	s = s.replace(/(m\/d[ií]a|metros?\/d[ií]a|metros?|m|d[ií]as?)$/u, '');
	if (/^[+-]?\d+,\d+$/.test(s)) s = s.replace(',', '.');
	if (/^[+-]?,\d+$/.test(s)) s = s.replace(',', '0.');
	if (/^[+-]?\.\d+$/.test(s)) s = s.replace('.', '0.');
	if (!/^[+-]?\d+(\.\d+)?$/.test(s)) return null;
	const v = parseFloat(s);
	return isNaN(v) ? null : v;
}

/** ¿El texto incluye un signo explícito? */
export function hasExplicitSign(raw: string): boolean
{
	return /^\s*[+\-\u2212]/.test(String(raw || ''));
}

/** Formato colombiano: coma decimal, signo explícito opcional. */
export function fmt(v: number, decimals: number = 1, signed: boolean = false): string
{
	const r = round(v, decimals);
	let s = Math.abs(r).toFixed(decimals).replace('.', ',');
	if (r < 0) s = '−' + s;
	else if (signed && r > 0) s = '+' + s;
	return s;
}

export function variation(series: Series, i0: number, i1: number): number
{
	return round(series[i1] - series[i0], 4);
}

/** Tasa media entre los días x0 y x1. Devuelve null si x0 = x1 (no definida). */
export function meanRate(series: Series, x0: number, x1: number): number | null
{
	if (x0 === x1) return null;
	return round((valueAt(series, x1) - valueAt(series, x0)) / (x1 - x0), 4);
}

/** Valor de la serie en x; si x no es entero, interpolación lineal (estimación, no medición). */
export function valueAt(series: Series, x: number): number
{
	if (x <= 0) return series[0];
	if (x >= series.length - 1) return series[series.length - 1];
	const i = Math.floor(x);
	const t = x - i;
	if (t < EPS) return series[i];
	return round(series[i] + (series[i + 1] - series[i]) * t, 4);
}

export function isMeasuredDay(x: number): boolean
{
	return Math.abs(x - Math.round(x)) < EPS;
}

export function diffs(series: Series): number[]
{
	const out: number[] = [];
	for (let i = 0; i < series.length - 1; i++) out.push(variation(series, i, i + 1));
	return out;
}

export type ChangeKind = 'aumento' | 'disminucion' | 'constante';
export function classify(change: number): ChangeKind
{
	if (change > EPS) return 'aumento';
	if (change < -EPS) return 'disminucion';
	return 'constante';
}
export const CHANGE_LABEL: Record<ChangeKind, string> = {
	aumento: 'Aumento',
	disminucion: 'Disminución',
	constante: 'Constante',
};

export function maxIndex(series: Series): number[]
{
	const m = Math.max(...series);
	return series.map((v, i) => (approxEq(v, m, EPS) ? i : -1)).filter((i) => i >= 0);
}
export function minIndex(series: Series): number[]
{
	const m = Math.min(...series);
	return series.map((v, i) => (approxEq(v, m, EPS) ? i : -1)).filter((i) => i >= 0);
}
export function range(series: Series): number
{
	return round(Math.max(...series) - Math.min(...series), 4);
}
export function netChange(series: Series): number
{
	return round(series[series.length - 1] - series[0], 4);
}

export interface SeriesSummary
{
	max: number; maxDays: number[];
	min: number; minDays: number[];
	range: number; net: number;
	diffs: number[];
	increases: number; decreases: number; constants: number;
	biggestIncrease: { index: number, value: number } | null;
	biggestDecrease: { index: number, value: number } | null;
}

export function summarize(series: Series): SeriesSummary
{
	const d = diffs(series);
	let bi: { index: number, value: number } | null = null;
	let bd: { index: number, value: number } | null = null;
	d.forEach((v, i) =>
	{
		if (v > EPS && (!bi || v > bi.value + EPS)) bi = { index: i, value: v };
		if (v < -EPS && (!bd || v < bd.value - EPS)) bd = { index: i, value: v };
	});
	return {
		max: Math.max(...series), maxDays: maxIndex(series),
		min: Math.min(...series), minDays: minIndex(series),
		range: range(series), net: netChange(series),
		diffs: d,
		increases: d.filter((v) => v > EPS).length,
		decreases: d.filter((v) => v < -EPS).length,
		constants: d.filter((v) => Math.abs(v) <= EPS).length,
		biggestIncrease: bi, biggestDecrease: bd,
	};
}

/* ---------- Condiciones de los experimentos (sección 05) ---------- */

export function isStrictlyIncreasing(s: Series): boolean
{
	return diffs(s).every((v) => v > EPS);
}
/** El día `day` supera estrictamente a todos los demás. */
export function isUniqueMax(s: Series, day: number): boolean
{
	return s.every((v, i) => i === day || s[day] > v + EPS);
}
/** Exactamente dos días comparten el valor máximo; los demás son menores. */
export function hasExactlyTwoMax(s: Series): boolean
{
	return maxIndex(s).length === 2;
}
/** Al menos dos días consecutivos con el mismo nivel. */
export function hasFlatInterval(s: Series): boolean
{
	return diffs(s).some((v) => Math.abs(v) <= EPS);
}
/** Lunes = domingo y al menos tres intervalos no nulos. */
export function startEqualsEndWithChanges(s: Series): boolean
{
	return approxEq(s[0], s[s.length - 1], EPS) && diffs(s).filter((v) => Math.abs(v) > EPS).length >= 3;
}
export function inSimRange(s: Series, min = 1.5, max = 4.5): boolean
{
	return s.every((v) => v >= min - EPS && v <= max + EPS && approxEq(Math.round(v * 10) / 10, v, EPS));
}

/* ---------- Funciones (profundización) ---------- */

export interface Model { a: number; b: number; c: number; }

export function evalModel(m: Model, x: number): number
{
	return m.a * x * x + m.b * x + m.c;
}
export function modelTable(m: Model, xs: number[] = [0, 1, 2, 3, 4, 5, 6]): number[]
{
	return xs.map((x) => round(evalModel(m, x), 4));
}
/** Tasa media de un modelo en [x1; x2]. Para cuadrática: a(x1 + x2) + b. */
export function modelMeanRate(m: Model, x1: number, x2: number): number | null
{
	if (x1 === x2) return null;
	return round((evalModel(m, x2) - evalModel(m, x1)) / (x2 - x1), 6);
}
/** Derivada h′(x) = 2ax + b (pendiente instantánea). */
export function derivative(m: Model, x: number): number
{
	return round(2 * m.a * x + m.b, 6);
}
/** Vértice x = −b/(2a). Si a = 0, no hay vértice parabólico. */
export function vertexX(m: Model): number | null
{
	if (Math.abs(m.a) < EPS) return null;
	return round(-m.b / (2 * m.a), 6);
}
export function symmetricPoint(axis: number, x: number): number
{
	return round(2 * axis - x, 6);
}
export type ModelKind = 'constante' | 'afin' | 'cuadratica';
export function modelKind(m: Model): ModelKind
{
	if (Math.abs(m.a) > EPS) return 'cuadratica';
	if (Math.abs(m.b) > EPS) return 'afin';
	return 'constante';
}

export interface ErrorReport { errors: number[]; mae: number; maxAbs: number; }
/** Error firmado = modelo − dato; EAM = Σ|e| / n. */
export function modelErrors(m: Model, data: Series): ErrorReport
{
	const errors = data.map((y, x) => round(evalModel(m, x) - y, 6));
	const abs = errors.map(Math.abs);
	return {
		errors,
		mae: abs.reduce((a, b) => a + b, 0) / abs.length,
		maxAbs: Math.max(...abs),
	};
}

export function formatModel(m: Model, decimals = 2, name = 'h'): string
{
	const terms: { v: number, s: string }[] = [];
	if (Math.abs(m.a) > EPS) terms.push({ v: m.a, s: 'x²' });
	if (Math.abs(m.b) > EPS) terms.push({ v: m.b, s: 'x' });
	if (Math.abs(m.c) > EPS || terms.length === 0) terms.push({ v: m.c, s: '' });
	const body = terms.map((t, i) =>
	{
		const val = Math.abs(t.v).toFixed(decimals).replace('.', ',');
		if (i === 0) return (t.v < -EPS ? '−' : '') + val + t.s;
		return (t.v < 0 ? ' − ' : ' + ') + val + t.s;
	}).join('');
	return `${name}(x) = ${body}`;
}
