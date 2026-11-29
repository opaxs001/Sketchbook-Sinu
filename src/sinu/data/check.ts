/**
 * Comprobación de respuestas con diagnóstico del tipo de error (puro, probado).
 * El diagnóstico alimenta la retroalimentación específica de SINU-01
 * (signo, intervalo, unidades, tasa vs. cambio…) sin revelar la respuesta.
 */
import { parseNumber, approxEq, EPS } from './mathcore';

export type ErrorTag =
	| 'empty' | 'nan' | 'sign' | 'magnitude' | 'change-vs-rate' | 'rate-vs-change'
	| 'wrong-choice' | 'incomplete' | 'extra' | 'order' | 'interval' | 'day' | 'value'
	| 'all-selected' | 'x-coord' | 'y-coord' | 'both-coords' | 'swapped' | 'too-short'
	| 'condition' | 'magnitude-vs-signed' | 'max-vs-increase' | 'min-vs-decrease'
	| 'range-vs-net' | 'range' | 'height-vs-rate';

export interface Verdict
{
	ok: boolean;
	tag?: ErrorTag;
	/** Detalle opcional (p. ej. índices incorrectos) — nunca contiene la respuesta. */
	detail?: any;
}

export interface NumberCheckOptions
{
	tol?: number;
	/** Valores erróneos frecuentes y su diagnóstico. */
	related?: { value: number, tag: ErrorTag }[];
	/** Si es verdadero, un positivo sin “+” sigue siendo válido (por defecto sí). */
	allowUnsignedPositive?: boolean;
}

export function checkNumber(raw: string, expected: number, opts: NumberCheckOptions = {}): Verdict
{
	if (raw === undefined || raw === null || String(raw).trim() === '') return { ok: false, tag: 'empty' };
	const v = parseNumber(raw);
	if (v === null) return { ok: false, tag: 'nan' };
	const tol = opts.tol !== undefined ? opts.tol : 0.001;
	if (approxEq(v, expected, tol)) return { ok: true };
	if (Math.abs(expected) > EPS && approxEq(-v, expected, tol)) return { ok: false, tag: 'sign' };
	for (const r of opts.related || [])
	{
		if (approxEq(v, r.value, tol)) return { ok: false, tag: r.tag };
	}
	return { ok: false, tag: 'magnitude' };
}

export function checkChoice<T>(chosen: T | null | undefined, expected: T): Verdict
{
	if (chosen === null || chosen === undefined) return { ok: false, tag: 'empty' };
	return chosen === expected ? { ok: true } : { ok: false, tag: 'wrong-choice' };
}

/** Conjunto exacto (p. ej. evidencia del reto 5). Seleccionar todo no es válido. */
export function checkExactSet<T>(chosen: T[], expected: T[], universeSize?: number): Verdict
{
	if (!chosen || chosen.length === 0) return { ok: false, tag: 'empty' };
	if (universeSize !== undefined && chosen.length === universeSize && expected.length < universeSize) return { ok: false, tag: 'all-selected' };
	const missing = expected.filter((e) => chosen.indexOf(e) < 0);
	const extra = chosen.filter((c) => expected.indexOf(c) < 0);
	if (missing.length === 0 && extra.length === 0) return { ok: true };
	if (extra.length > 0) return { ok: false, tag: 'extra', detail: { extra: extra.length, missing: missing.length } };
	return { ok: false, tag: 'incomplete', detail: { missing: missing.length } };
}

/** Conjunto con elementos obligatorios, opcionales admisibles y prohibidos. */
export function checkSetWithOptional<T>(chosen: T[], required: T[], optional: T[]): Verdict
{
	if (!chosen || chosen.length === 0) return { ok: false, tag: 'empty' };
	const missing = required.filter((e) => chosen.indexOf(e) < 0);
	const extra = chosen.filter((c) => required.indexOf(c) < 0 && optional.indexOf(c) < 0);
	if (extra.length) return { ok: false, tag: 'extra', detail: { extra: extra.length } };
	if (missing.length) return { ok: false, tag: 'incomplete', detail: { missing: missing.length } };
	return { ok: true };
}

/** Al menos `min` de los válidos y ningún distractor. */
export function checkAtLeast<T>(chosen: T[], valid: T[], min: number): Verdict
{
	if (!chosen || chosen.length === 0) return { ok: false, tag: 'empty' };
	const extra = chosen.filter((c) => valid.indexOf(c) < 0);
	if (extra.length) return { ok: false, tag: 'extra', detail: { extra: extra.length } };
	if (chosen.length < min) return { ok: false, tag: 'incomplete', detail: { missing: min - chosen.length } };
	return { ok: true };
}

export function checkOrder<T>(chosen: T[], expected: T[]): Verdict
{
	if (chosen.length !== expected.length) return { ok: false, tag: 'incomplete' };
	const wrong = chosen.map((c, i) => (c === expected[i] ? -1 : i)).filter((i) => i >= 0);
	if (wrong.length === 0) return { ok: true };
	return { ok: false, tag: 'order', detail: { wrongCount: wrong.length } };
}

/** Punto en el plano (día x, nivel y). */
export function checkPoint(p: { x: number, y: number } | null, expected: { x: number, y: number }, tolY = 0.001): Verdict
{
	if (!p) return { ok: false, tag: 'empty' };
	const okX = approxEq(p.x, expected.x, 0.001);
	const okY = approxEq(p.y, expected.y, tolY);
	if (okX && okY) return { ok: true };
	if (approxEq(p.x, expected.y, 0.05) && approxEq(p.y, expected.x, 0.05)) return { ok: false, tag: 'swapped' };
	if (okX) return { ok: false, tag: 'y-coord' };
	if (okY) return { ok: false, tag: 'x-coord' };
	return { ok: false, tag: 'both-coords' };
}

export function checkText(text: string, minChars: number): Verdict
{
	const t = (text || '').trim();
	if (t.length === 0) return { ok: false, tag: 'empty' };
	if (t.length < minChars) return { ok: false, tag: 'too-short', detail: { missing: minChars - t.length } };
	return { ok: true };
}

/** Combina varios veredictos: correcto solo si todos lo son; devuelve el primer error. */
export function all(...vs: Verdict[]): Verdict
{
	for (const v of vs) if (!v.ok) return v;
	return { ok: true };
}
