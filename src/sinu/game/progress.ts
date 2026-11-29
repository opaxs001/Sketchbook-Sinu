/**
 * Modelo de progreso del estudiante (puro, sin DOM) — probado con `npm test`.
 *
 * Distingue: actividad completada, primer intento correcto, respuestas incorrectas,
 * reintentos, ayudas recibidas, resolución autónoma y evaluación final.
 * NO registra la velocidad de juego ni la habilidad de conducción como indicador.
 */
import { ACTIVITIES, ActivityMeta, ASSESSMENT_ITEMS, MILESTONES, PRACTICE_ACTIVITIES, SKILLS, SkillId, StationId, STATIONS, activity, requiredOf, station } from '../data/catalog';
import { REFERENCE } from '../data/series';

export interface Attempt { a: any; ok: boolean; tag?: string; t: number; }
export interface CheckRecord { attempts: Attempt[]; hints: number; solved: boolean; }
export interface ActivityRecord
{
	id: string;
	status: 'started' | 'completed';
	checks: { [id: string]: CheckRecord };
	hints: number;
	opens: number;
	startedAt: number;
	completedAt?: number;
	data?: any;
}
export interface AssessmentAnswer { item: string; answer: any; ok: boolean; t: number; }
export interface AssessmentRecord
{
	phase: 'diagnostico' | 'verificacion';
	answers: { [item: string]: AssessmentAnswer };
	startedAt: number;
	finishedAt?: number;
	priorExposure?: { contentsBefore: string[]; selfReport: 'si' | 'no' | null };
}
export interface LabEntry
{
	exp: string;
	prediction: { answer: string; ok: boolean | null };
	values: number[];
	conditionMet: boolean;
	contrast: string;
	explanation: string;
	t: number;
}
export type RubricScores = (number | null)[];
export interface LogEvent { t: number; type: string; act?: string; detail?: any; }

export interface Profile
{
	id: string;
	name: string;
	group: string;
	createdAt: number;
	updatedAt: number;
	dev: boolean;
	flags: { introSeen?: boolean; [k: string]: any };
	/** Temas de contenido consultados antes de terminar el diagnóstico. */
	contentBeforeDiagnosis: string[];
	activities: { [id: string]: ActivityRecord };
	assessments: { diagnostico?: AssessmentRecord; verificacion?: AssessmentRecord };
	/** Copia experimental (la referencia nunca se modifica). */
	experimental: number[];
	bitacora: LabEntry[];
	texts: { [key: string]: string };
	evidence: { [key: string]: string[] };
	selfCheck: { [key: string]: boolean[] };
	rubric: { [key: string]: RubricScores };
	modelPredictions: { [level: string]: { answer: any; ok: boolean } };
	world: { lastStation?: StationId; tracerSeries?: string };
	report: { deliveredAt?: number };
	log: LogEvent[];
}

export function uid(): string
{
	return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function newProfile(name: string, group: string, dev = false): Profile
{
	const now = Date.now();
	return {
		id: uid(), name: name.trim() || 'Estudiante', group: (group || '').trim(),
		createdAt: now, updatedAt: now, dev,
		flags: {}, contentBeforeDiagnosis: [],
		activities: {}, assessments: {},
		experimental: REFERENCE.slice(), bitacora: [],
		texts: {}, evidence: {}, selfCheck: {}, rubric: {}, modelPredictions: {},
		world: {}, report: {}, log: [],
	};
}

export function logEvent(p: Profile, type: string, act?: string, detail?: any): void
{
	p.log.push({ t: Date.now(), type, act, detail });
	if (p.log.length > 1500) p.log.splice(0, p.log.length - 1500);
	p.updatedAt = Date.now();
}

export function getAct(p: Profile, id: string): ActivityRecord
{
	let r = p.activities[id];
	if (!r)
	{
		r = { id, status: 'started', checks: {}, hints: 0, opens: 0, startedAt: Date.now() };
		p.activities[id] = r;
	}
	return r;
}

export function markOpened(p: Profile, id: string): void
{
	const r = getAct(p, id);
	r.opens++;
	logEvent(p, 'open', id);
	// Protección de la medición: consulta de contenidos antes del diagnóstico
	const meta = ACTIVITIES.find((a) => a.id === id);
	if (meta && (meta.kind === 'content' || meta.kind === 'library') && !isComplete(p, 'diagnostico'))
	{
		if (p.contentBeforeDiagnosis.indexOf(id) < 0) p.contentBeforeDiagnosis.push(id);
	}
}

function getCheck(r: ActivityRecord, checkId: string): CheckRecord
{
	let c = r.checks[checkId];
	if (!c)
	{
		c = { attempts: [], hints: 0, solved: false };
		r.checks[checkId] = c;
	}
	return c;
}

/** Registra un intento. Tras resolver una comprobación, los nuevos intentos no alteran los indicadores. */
export function recordAttempt(p: Profile, actId: string, checkId: string, answer: any, ok: boolean, tag?: string): { firstTry: boolean, attempts: number }
{
	const r = getAct(p, actId);
	const c = getCheck(r, checkId);
	if (!c.solved)
	{
		c.attempts.push({ a: answer, ok, tag, t: Date.now() });
		if (ok) c.solved = true;
	}
	logEvent(p, ok ? 'correct' : 'incorrect', actId, { check: checkId, tag });
	return { firstTry: c.attempts.length === 1 && ok, attempts: c.attempts.length };
}

export function recordHint(p: Profile, actId: string, checkId: string, level: number): void
{
	const r = getAct(p, actId);
	const c = getCheck(r, checkId);
	if (!c.solved) c.hints++;
	r.hints++;
	logEvent(p, 'hint', actId, { check: checkId, level });
}

export function attemptsOn(p: Profile, actId: string, checkId: string): number
{
	const r = p.activities[actId];
	return r && r.checks[checkId] ? r.checks[checkId].attempts.length : 0;
}
export function isSolved(p: Profile, actId: string, checkId: string): boolean
{
	const r = p.activities[actId];
	return !!(r && r.checks[checkId] && r.checks[checkId].solved);
}

export function completeActivity(p: Profile, actId: string): boolean
{
	const r = getAct(p, actId);
	const first = r.status !== 'completed';
	if (first)
	{
		r.status = 'completed';
		r.completedAt = Date.now();
		logEvent(p, 'complete', actId);
	}
	return first;
}

export function isComplete(p: Profile, actId: string): boolean
{
	return !!(p.activities[actId] && p.activities[actId].status === 'completed');
}

export interface Indicators
{
	completed: boolean;
	checks: number;
	firstAttemptCorrect: boolean;
	wrong: number;
	retries: number;
	hints: number;
	autonomous: boolean;
}

export function indicators(r: ActivityRecord | undefined): Indicators
{
	if (!r) return { completed: false, checks: 0, firstAttemptCorrect: false, wrong: 0, retries: 0, hints: 0, autonomous: false };
	const cs = Object.keys(r.checks).map((k) => r.checks[k]);
	const wrong = cs.reduce((s, c) => s + c.attempts.filter((a) => !a.ok).length, 0);
	const retries = cs.reduce((s, c) => s + Math.max(0, c.attempts.length - 1), 0);
	const checkHints = cs.reduce((s, c) => s + c.hints, 0);
	const completed = r.status === 'completed';
	const firstAttemptCorrect = completed && cs.length > 0 && cs.every((c) => c.attempts.length > 0 && c.attempts[0].ok);
	const hints = Math.max(checkHints, r.hints);
	return { completed, checks: cs.length, firstAttemptCorrect, wrong, retries, hints, autonomous: firstAttemptCorrect && hints === 0 };
}

/* ---------- Desbloqueo ---------- */

export function stationComplete(p: Profile, st: StationId): boolean
{
	return requiredOf(st).every((a) => isComplete(p, a.id));
}

export function stationUnlocked(p: Profile, st: StationId, unlockAll = false): boolean
{
	if (unlockAll) return true;
	const s = station(st);
	return s.requires.every((r) => stationComplete(p, r));
}

export function activityUnlocked(p: Profile, actId: string, unlockAll = false): boolean
{
	if (unlockAll) return true;
	const a = activity(actId);
	if (!stationUnlocked(p, a.station)) return false;
	return (a.requires || []).every((r) => isComplete(p, r));
}

export function stationProgress(p: Profile, st: StationId): { done: number, total: number }
{
	const req = requiredOf(st);
	return { done: req.filter((a) => isComplete(p, a.id)).length, total: req.length };
}

/** Siguiente estación sugerida (no opcional) aún incompleta. */
export function nextStation(p: Profile): StationId | null
{
	for (const s of STATIONS)
	{
		if (s.optional) continue;
		if (!stationComplete(p, s.id)) return s.id;
	}
	return null;
}

export function milestonesDone(p: Profile): number
{
	return MILESTONES.filter((a) => isComplete(p, a.id)).length;
}
export function practiceDone(p: Profile): number
{
	return PRACTICE_ACTIVITIES.filter((a) => isComplete(p, a.id)).length;
}

/* ---------- Evaluación diagnóstica / final ---------- */

export function startAssessment(p: Profile, phase: 'diagnostico' | 'verificacion', priorExposure?: AssessmentRecord['priorExposure']): AssessmentRecord
{
	let rec = p.assessments[phase];
	if (!rec)
	{
		rec = { phase, answers: {}, startedAt: Date.now(), priorExposure };
		p.assessments[phase] = rec;
		logEvent(p, 'assessment-start', phase);
	}
	return rec;
}

/** Primera y única respuesta: no se sobrescribe. */
export function recordAssessmentAnswer(p: Profile, phase: 'diagnostico' | 'verificacion', item: string, answer: any, ok: boolean): boolean
{
	const rec = startAssessment(p, phase);
	if (rec.answers[item]) return false;
	rec.answers[item] = { item, answer, ok, t: Date.now() };
	logEvent(p, 'assessment-answer', phase, { item });
	return true;
}

export function finishAssessment(p: Profile, phase: 'diagnostico' | 'verificacion'): void
{
	const rec = startAssessment(p, phase);
	if (!rec.finishedAt) rec.finishedAt = Date.now();
	completeActivity(p, phase);
}

export function assessmentScore(rec?: AssessmentRecord): number | null
{
	if (!rec || !rec.finishedAt) return null;
	return ASSESSMENT_ITEMS.filter((i) => rec.answers[i.id] && rec.answers[i.id].ok).length;
}

export type CompareStatus = 'avance' | 'mantenida' | 'reforzar' | 'pendiente';
export function compareAssessments(p: Profile): { item: string, title: string, diag: boolean | null, final: boolean | null, status: CompareStatus }[]
{
	const d = p.assessments.diagnostico, f = p.assessments.verificacion;
	return ASSESSMENT_ITEMS.map((it) =>
	{
		const dv = d && d.answers[it.id] ? d.answers[it.id].ok : null;
		const fv = f && f.answers[it.id] ? f.answers[it.id].ok : null;
		let status: CompareStatus = 'pendiente';
		if (fv !== null)
		{
			if (fv && dv === false) status = 'avance';
			else if (fv) status = 'mantenida';
			else status = 'reforzar';
		}
		return { item: it.id, title: it.title, diag: dv, final: fv, status };
	});
}

/* ---------- Habilidades observadas ---------- */

export type SkillLevel = 'sin-evidencia' | 'necesita-apoyo' | 'en-desarrollo' | 'seguro';
export const SKILL_LEVEL_LABEL: Record<SkillLevel, string> = {
	'sin-evidencia': 'Sin evidencia aún',
	'necesita-apoyo': 'Necesita apoyo',
	'en-desarrollo': 'En desarrollo',
	'seguro': 'Seguro',
};

/**
 * Nivel por habilidad a partir de las comprobaciones resueltas:
 *  1 punto = primer intento correcto y sin ayudas; 0,5 = resuelta con un reintento o una ayuda; 0 = más apoyo.
 *  ≥ 0,8 seguro · ≥ 0,5 en desarrollo · < 0,5 necesita apoyo.
 * Excluye diagnóstico y verificación (se informan aparte) y nunca usa tiempos.
 */
export function skillLevels(p: Profile): { skill: SkillId, name: string, level: SkillLevel, checks: number, score: number }[]
{
	return SKILLS.map((s) =>
	{
		let n = 0, pts = 0;
		for (const meta of ACTIVITIES)
		{
			if (meta.skills.indexOf(s.id) < 0) continue;
			const r = p.activities[meta.id];
			if (!r) continue;
			for (const k of Object.keys(r.checks))
			{
				const c = r.checks[k];
				if (c.attempts.length === 0) continue;
				n++;
				if (!c.solved) continue;
				const wrong = c.attempts.filter((a) => !a.ok).length;
				if (wrong === 0 && c.hints === 0) pts += 1;
				else if (wrong + c.hints <= 1) pts += 0.5;
			}
		}
		const score = n ? pts / n : 0;
		let level: SkillLevel = 'sin-evidencia';
		if (n > 0) level = score >= 0.8 ? 'seguro' : score >= 0.5 ? 'en-desarrollo' : 'necesita-apoyo';
		return { skill: s.id, name: s.name, level, checks: n, score };
	});
}

export function rubricTotal(scores?: RubricScores): number | null
{
	if (!scores || scores.length !== 4 || scores.some((s) => s === null || s === undefined)) return null;
	return (scores as number[]).reduce((a, b) => a + b, 0);
}

export function overallProgress(p: Profile): number
{
	return milestonesDone(p) / MILESTONES.length;
}

export function activityList(p: Profile): { meta: ActivityMeta, ind: Indicators }[]
{
	return ACTIVITIES.map((meta) => ({ meta, ind: indicators(p.activities[meta.id]) }));
}
