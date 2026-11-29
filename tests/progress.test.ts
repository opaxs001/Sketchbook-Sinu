/**
 * Pruebas del modelo de progreso: registro de intentos, ayudas, autonomía,
 * desbloqueo, medición protegida y comparación diagnóstico / verificación.
 */
import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as P from '../src/sinu/game/progress';
import { MILESTONES, PRACTICE_ACTIVITIES, ACTIVITIES, activitiesOf } from '../src/sinu/data/catalog';

test('inventario de cobertura: 24 hitos y 19 actividades de práctica', () =>
{
	assert.equal(MILESTONES.length, 24);
	assert.equal(PRACTICE_ACTIVITIES.length, 19);
	assert.equal(activitiesOf('laboratorio').filter((a) => a.kind === 'experiment').length, 5);
	assert.equal(activitiesOf('torre').length, 5);
	assert.equal(activitiesOf('observatorio').length, 5);
	assert.equal(ACTIVITIES.filter((a) => a.kind === 'content').length, 8);
	assert.equal(ACTIVITIES.filter((a) => a.kind === 'library').length, 3);
});

test('indicadores: primer intento, reintentos, ayudas y autonomía', () =>
{
	const p = P.newProfile('Ana', '10A');
	P.recordAttempt(p, 'escala', 'div', '0,1', true);
	P.recordAttempt(p, 'escala', 'jue', '3,1', false, 'magnitude');
	P.recordAttempt(p, 'escala', 'jue', '3,0', true);
	P.completeActivity(p, 'escala');
	let ind = P.indicators(p.activities.escala);
	assert.equal(ind.completed, true);
	assert.equal(ind.firstAttemptCorrect, false);
	assert.equal(ind.wrong, 1);
	assert.equal(ind.retries, 1);
	assert.equal(ind.autonomous, false);

	P.recordAttempt(p, 'comparacion', 'c0', 'x', true);
	P.recordHint(p, 'comparacion', 'c1', 1);
	P.recordAttempt(p, 'comparacion', 'c1', 'x', true);
	P.completeActivity(p, 'comparacion');
	ind = P.indicators(p.activities.comparacion);
	assert.equal(ind.firstAttemptCorrect, true);
	assert.equal(ind.hints, 1);
	assert.equal(ind.autonomous, false, 'primer intento con pista no es autónomo');

	P.recordAttempt(p, 'organizacion', 'orden', [], true);
	P.completeActivity(p, 'organizacion');
	assert.equal(P.indicators(p.activities.organizacion).autonomous, true);
});

test('los intentos tras resolver no alteran los indicadores', () =>
{
	const p = P.newProfile('B', '');
	P.recordAttempt(p, 'tasas', 'a', '1', true);
	P.recordAttempt(p, 'tasas', 'a', '2', false);
	assert.equal(p.activities.tasas.checks.a.attempts.length, 1);
});

test('desbloqueo progresivo de estaciones', () =>
{
	const p = P.newProfile('C', '');
	assert.equal(P.stationUnlocked(p, 'base'), true);
	assert.equal(P.stationUnlocked(p, 'casa'), true);
	assert.equal(P.stationUnlocked(p, 'muelle'), false);
	assert.equal(P.activityUnlocked(p, 'comparacion'), false, 'requiere diagnóstico');
	for (const id of ['diagnostico', 'comparacion', 'escala', 'organizacion', 'informacion']) P.completeActivity(p, id);
	assert.equal(P.stationUnlocked(p, 'muelle'), true);
	assert.equal(P.stationUnlocked(p, 'puente'), false);
	assert.equal(P.stationUnlocked(p, 'mirador', true), true, 'modo desarrollador desbloquea todo');
	assert.equal(P.nextStation(p), 'muelle');
});

test('protección de la medición: contenidos consultados antes del diagnóstico', () =>
{
	const p = P.newProfile('D', '');
	P.markOpened(p, 'tema4');
	assert.deepEqual(p.contentBeforeDiagnosis, ['tema4']);
	P.finishAssessment(p, 'diagnostico');
	P.markOpened(p, 'tema5');
	assert.deepEqual(p.contentBeforeDiagnosis, ['tema4']);
});

test('evaluación: primera y única respuesta; comparación de fases', () =>
{
	const p = P.newProfile('E', '');
	assert.equal(P.recordAssessmentAnswer(p, 'diagnostico', 'r1', '1,0', false), true);
	assert.equal(P.recordAssessmentAnswer(p, 'diagnostico', 'r1', '1,2', true), false, 'no se sobrescribe');
	P.recordAssessmentAnswer(p, 'diagnostico', 'r2', {}, true);
	P.finishAssessment(p, 'diagnostico');
	assert.equal(P.assessmentScore(p.assessments.diagnostico), 1);
	P.recordAssessmentAnswer(p, 'verificacion', 'r1', '1,4', true);
	P.recordAssessmentAnswer(p, 'verificacion', 'r2', {}, false);
	P.finishAssessment(p, 'verificacion');
	const cmp = P.compareAssessments(p);
	assert.equal(cmp[0].status, 'avance');
	assert.equal(cmp[1].status, 'reforzar');
});

test('rúbrica: total solo con los cuatro criterios', () =>
{
	assert.equal(P.rubricTotal([2, 1, null, 2]), null);
	assert.equal(P.rubricTotal([2, 1, 0, 2]), 5);
});

test('habilidades: sin tiempos, por comprobaciones', () =>
{
	const p = P.newProfile('F', '');
	const lv = P.skillLevels(p);
	assert.ok(lv.every((l) => l.level === 'sin-evidencia'));
	for (let i = 0; i < 5; i++) P.recordAttempt(p, 'tasas', 'c' + i, 'x', true);
	assert.equal(P.skillLevels(p).find((s) => s.skill === 'tasa').level, 'seguro');
});
