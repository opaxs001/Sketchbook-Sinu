/**
 * Verificación de exactitud matemática frente al documento
 * “Sinú Quest — Base pedagógica” (secciones 01–12).
 */
import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { REFERENCE, FINAL_TEST, PRACTICE } from '../src/sinu/data/series';
import * as M from '../src/sinu/data/mathcore';
import * as K from '../src/sinu/data/keys';
import { checkNumber, checkExactSet, checkSetWithOptional, checkAtLeast, checkPoint, checkOrder, checkText } from '../src/sinu/data/check';

const near = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);

test('01 · series inmutables y valores', () =>
{
	assert.deepEqual([...REFERENCE], [2.4, 2.8, 3.3, 3.0, 3.6, 3.2, 2.7]);
	assert.deepEqual([...FINAL_TEST], [2.7, 3.4, 3.0, 3.3, 4.1, 3.5, 3.6]);
	assert.deepEqual([...PRACTICE], [2.5, 2.9, 2.9, 2.6, 2.6, 3.1, 3.4]);
	assert.ok(Object.isFrozen(REFERENCE));
	assert.throws(() => { (REFERENCE as any)[0] = 9; });
});

test('01 · tabla de cambios y resultados de referencia', () =>
{
	assert.deepEqual(M.diffs(REFERENCE), [0.4, 0.5, -0.3, 0.6, -0.4, -0.5]);
	const s = M.summarize(REFERENCE);
	assert.equal(s.max, 3.6); assert.deepEqual(s.maxDays, [4]);
	assert.equal(s.min, 2.4); assert.deepEqual(s.minDays, [0]);
	near(s.range, 1.2); near(s.net, 0.3);
	assert.equal(s.increases, 3); assert.equal(s.decreases, 3); assert.equal(s.constants, 0);
	assert.deepEqual(s.biggestIncrease, { index: 3, value: 0.6 });
	assert.deepEqual(s.biggestDecrease, { index: 5, value: -0.5 });
	assert.equal(M.meanRate(REFERENCE, 2, 2), null, 'tasa entre días iguales no definida');
});

test('01 · admite coma o punto decimal, signos y unidades', () =>
{
	assert.equal(M.parseNumber('0,4'), 0.4);
	assert.equal(M.parseNumber('-0.3'), -0.3);
	assert.equal(M.parseNumber('−0,5 m'), -0.5);
	assert.equal(M.parseNumber('+0,15 m/día'), 0.15);
	assert.equal(M.parseNumber(',45'), 0.45);
	assert.equal(M.parseNumber('abc'), null);
	assert.equal(M.fmt(-0.3, 1, true), '−0,3');
	assert.equal(M.fmt(0.45, 2, true), '+0,45');
});

test('02 · diagnóstico y verificación final', () =>
{
	const d = K.assessmentKey(K.ASSESSMENT_SPECS.diagnostico);
	near(d.r1, 1.2); assert.deepEqual(d.r2, { x: 5, y: 3.2 });
	assert.deepEqual(d.r3, { interval: 5, change: -0.5 }); near(d.r4, 0.15);
	assert.deepEqual(d.r5.evidence, [4]);
	const v = K.assessmentKey(K.ASSESSMENT_SPECS.verificacion);
	near(v.r1, 1.4); assert.deepEqual(v.r2, { x: 1, y: 3.4 });
	assert.deepEqual(v.r3, { interval: 4, change: -0.6 }); near(v.r4, 0.55);
	assert.deepEqual(v.r5.evidence, [4]);
	// Afirmaciones falsas en ambas series
	for (const s of [REFERENCE, FINAL_TEST])
	{
		assert.equal(M.isStrictlyIncreasing(s), false);
		assert.ok(s[6] > s[0]);
		assert.ok(M.diffs(s).some((x) => x < 0));
		assert.equal(M.maxIndex(s).length, 1);
	}
	// Seleccionar todos los días no cuenta como evidencia válida
	assert.equal(checkExactSet([0, 1, 2, 3, 4, 5, 6], [4], 7).tag, 'all-selected');
	assert.equal(checkExactSet([4], [4], 7).ok, true);
});

test('03 · lectura, organización y coordenadas', () =>
{
	assert.deepEqual(K.COMPARACION_PAIRS.map((p) => [p.kind, p.change]), [['aumento', 0.4], ['disminucion', -0.3], ['disminucion', -0.5]]);
	assert.deepEqual(K.ESCALA.values, [3.0, 3.2]);
	assert.deepEqual(K.INFO_FIELDS.filter((f) => f.needed).map((f) => f.id), ['dia', 'valor', 'unidad']);
	assert.equal(checkPoint({ x: 2, y: 3.3 }, { x: 2, y: 3.3 }).ok, true);
	assert.equal(checkPoint({ x: 3.3, y: 2 }, { x: 2, y: 3.3 }).tag, 'swapped');
	assert.equal(checkPoint({ x: 2, y: 3.0 }, { x: 2, y: 3.3 }).tag, 'y-coord');
	assert.equal(checkOrder([0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6]).ok, true);
});

test('04 · variaciones, extremos y tasas', () =>
{
	assert.deepEqual(K.INTERVALS.map((x) => x.change), [0.4, 0.5, -0.3, 0.6, -0.4, -0.5]);
	assert.deepEqual(K.EXTREMOS_VAR.maxIncrease, { index: 3, value: 0.6 });
	assert.deepEqual(K.EXTREMOS_VAR.maxDecrease, { index: 5, value: -0.5 });
	near(K.EXTREMOS_VAR.net, 0.3);
	near(K.TASAS.e1.change, 0.9); near(K.TASAS.e1.rate, 0.45);
	near(K.TASAS.e2.change, -0.3); near(K.TASAS.e2.rate, -0.1);
	near(K.TASAS.e3.rateJV, 0.6); near(K.TASAS.e3.rateLM, 0.45);
	const tc = K.tracerCheckpoints(REFERENCE);
	near(tc[0].rate, 0.5); near(tc[1].rate, 0.6); near(tc[2].rate, 0.45); near(tc[3].rate, 0.3);
	// Diagnóstico de errores
	assert.equal(checkNumber('0,9', 0.45, { related: [{ value: 0.9, tag: 'change-vs-rate' }] }).tag, 'change-vs-rate');
	assert.equal(checkNumber('0,3', -0.3).tag, 'sign');
	assert.equal(checkNumber('−0,30', -0.3).ok, true);
});

test('05 · condiciones de los experimentos', () =>
{
	assert.ok(M.isStrictlyIncreasing(K.EXP_EXAMPLES.exp1));
	assert.ok(M.isUniqueMax(K.EXP_EXAMPLES.exp2, 2));
	assert.ok(M.hasExactlyTwoMax(K.EXP_EXAMPLES.exp3));
	assert.ok(M.range(K.EXP_EXAMPLES.exp3) > 0, 'el rango no desaparece');
	assert.ok(M.hasFlatInterval(K.EXP_EXAMPLES.exp4));
	near(M.variation(K.EXP_EXAMPLES.exp4, 1, 2), 0);
	assert.ok(M.startEqualsEndWithChanges(K.EXP_EXAMPLES.exp5));
	near(M.netChange(K.EXP_EXAMPLES.exp5), 0);
	// Contraejemplos
	assert.equal(M.isStrictlyIncreasing([2.4, 2.8, 3.3, 3.0, 3.6, 3.2, 2.7]), false, 'no basta domingo > lunes');
	assert.equal(M.isUniqueMax([2.4, 2.8, 3.6, 3.0, 3.6, 3.2, 2.7], 2), false);
	assert.equal(M.hasExactlyTwoMax([3.6, 2.8, 3.6, 3.0, 3.6, 3.2, 2.7]), false);
	assert.equal(M.startEqualsEndWithChanges([2.4, 2.4, 2.4, 2.4, 2.4, 2.5, 2.4]), false);
	for (const k of Object.keys(K.EXP_EXAMPLES)) assert.ok(M.inSimRange(K.EXP_EXAMPLES[k]));
});

test('06 · cinco desafíos', () =>
{
	assert.deepEqual(K.DESAFIOS.des1, { day: 4, value: 3.6 });
	assert.deepEqual(K.DESAFIOS.des2, { day: 0, value: 2.4 });
	assert.deepEqual(K.DESAFIOS.des3, { interval: 3, change: 0.6 });
	assert.equal(K.DESAFIOS.des4.sunday, 2.7); assert.equal(K.DESAFIOS.des4.saturday, 3.2);
	assert.equal(K.DESAFIOS.des4.kind, 'disminucion'); near(K.DESAFIOS.des4.change, -0.5); near(K.DESAFIOS.des4.magnitude, 0.5);
	near(K.DESAFIOS.des5.range, 1.2);
});

test('07 · argumentación', () =>
{
	assert.equal(K.ARG_EVIDENCE.filter((e) => e.valid).length, 3);
	assert.equal(K.ARG_CONCLUSIONS.filter((c) => c.best).length, 1);
	assert.equal(checkText('corta', 40).tag, 'too-short');
	assert.equal(checkText('x'.repeat(40), 40).ok, true);
});

test('08 · niveles 1 y 2', () =>
{
	const c = { a: 0, b: 0, c: 2.5 };
	assert.equal(M.modelMeanRate(c, 1, 5), 0);
	assert.equal(M.modelMeanRate({ a: 0, b: 0, c: 3.2 }, 2, 6), 0);
	const af = { a: 0, b: 0.3, c: 2.0 };
	assert.deepEqual(M.modelTable(af), [2.0, 2.3, 2.6, 2.9, 3.2, 3.5, 3.8]);
	near(M.evalModel(af, 5), 3.5);
	assert.deepEqual(M.modelTable(c), [2.5, 2.5, 2.5, 2.5, 2.5, 2.5, 2.5]);
	// Ayuda formativa: g(x) = 0,50x + 1,00 alcanza 3,00 m en x = 4
	near(M.evalModel({ a: 0, b: 0.5, c: 1 }, 4), 3);
	assert.equal(M.formatModel({ a: 0, b: -0.3, c: 4.2 }), 'h(x) = −0,30x + 4,20');
});

test('09 · niveles 3 y 4', () =>
{
	near(M.valueAt(REFERENCE, 1.5), 3.05);
	assert.equal(M.isMeasuredDay(1.5), false);
	near(M.meanRate(REFERENCE, 0, 6), 0.05);
	near(M.valueAt(REFERENCE, 3.5), 3.3);
	const q = K.QUADRATIC_EXAMPLE;
	assert.deepEqual(M.modelTable(q), [2.0, 2.5, 2.8, 2.9, 2.8, 2.5, 2.0]);
	const rates = [0, 1, 2, 3, 4, 5].map((x) => M.round(M.modelMeanRate(q, x, x + 1), 2));
	assert.deepEqual(rates, [0.5, 0.3, 0.1, -0.1, -0.3, -0.5]);
	near(M.vertexX(q), 3); near(M.derivative(q, 3), 0);
	near(M.modelMeanRate(q, 3, 4), -0.1);
	near(M.symmetricPoint(3, 1), 5);
	// Tasa media cuadrática = a(x1 + x2) + b
	near(M.modelMeanRate(q, 1, 4), q.a * (1 + 4) + q.b);
	assert.equal(M.vertexX({ a: 0, b: 0.3, c: 2 }), null, 'si a = 0 no hay vértice');
	// Ejemplo de apoyo SINU-01: p(x) = −0,20x² + 1,20x + 1,00 → vértice (3; 2,80)
	const p = { a: -0.2, b: 1.2, c: 1 };
	near(M.vertexX(p), 3); near(M.evalModel(p, 3), 2.8);
	near(M.modelMeanRate(p, 2, 3), 0.2); near(M.modelMeanRate(p, 3, 4), -0.2);
});

test('10 · nivel 5 — EAM y criterios', () =>
{
	const line = M.modelErrors({ a: 0, b: 0.07, c: 2.79 }, REFERENCE);
	near(line.mae, 0.2743, 0.0001);
	assert.ok(line.mae <= 0.30);
	const par = M.modelErrors({ a: -0.09, b: 0.59, c: 2.36 }, REFERENCE);
	near(par.mae, 0.1486, 0.0001);
	assert.ok(par.mae < 0.20);
	// Ejemplo de apoyo: datos 1; 2; 2 y modelo 0,5x + 1,2 → errores +0,2; −0,3; +0,2; EAM ≈ 0,23
	const e = M.modelErrors({ a: 0, b: 0.5, c: 1.2 }, [1, 2, 2]);
	assert.deepEqual(e.errors.map((x) => M.round(x, 2)), [0.2, -0.3, 0.2]);
	near(e.mae, 0.2333, 0.001);
	const relevant = K.MOD5_INFO.filter((i) => i.relevant).map((i) => i.id);
	assert.equal(checkAtLeast(['mediciones', 'lluvias', 'metodo'], relevant, 3).ok, true);
	assert.equal(checkAtLeast(['mediciones', 'lluvias', 'color'], relevant, 3).ok, false);
});

test('11 · contenidos complementarios', () =>
{
	assert.deepEqual(K.PRACTICE_INTERVALS.map((x) => x.kind), ['aumento', 'constante', 'disminucion', 'constante', 'aumento', 'aumento']);
	assert.deepEqual(K.PRACTICE_INTERVALS.map((x) => x.change), [0.4, 0, -0.3, 0, 0.5, 0.3]);
	assert.equal(K.WRONG_GRAPH[4], 3.0);
	assert.equal(K.WRONG_GRAPH.filter((v, i) => v !== REFERENCE[i]).length, 1);
	near(M.range(REFERENCE), 1.2);
	near(M.meanRate(REFERENCE, 2, 4), 0.15);
	// Argumentación: lunes y miércoles obligatorios; martes admisible
	assert.equal(checkSetWithOptional([0, 2], [0, 2], [1]).ok, true);
	assert.equal(checkSetWithOptional([0, 1, 2], [0, 2], [1]).ok, true);
	assert.equal(checkSetWithOptional([0, 2, 5], [0, 2], [1]).ok, false);
	near(M.evalModel({ a: 0, b: 0.3, c: 2 }, 5), 3.5);
});
