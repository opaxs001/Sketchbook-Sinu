/**
 * Informe de aprendizaje: versión del estudiante (para entregar) y versión docente
 * (con rúbrica de revisión humana, exportación JSON/CSV e impresión).
 * Nunca usa tiempos ni habilidades de conducción como indicador.
 */
import { h, btn, icon, download, clear } from '../core/dom';
import { ACTIVITIES, ASSESSMENT_ITEMS, MILESTONES, PRACTICE_ACTIVITIES, STATIONS, activity } from '../data/catalog';
import { DAYS, intervalName } from '../data/series';
import { fmt, parseNumber } from '../data/mathcore';
import {
	Profile, indicators, assessmentScore, compareAssessments, skillLevels, SKILL_LEVEL_LABEL, rubricTotal,
	milestonesDone, practiceDone, isComplete, activityList,
} from '../game/progress';
import { tabs } from './widgets';

const STATUS_LABEL: { [k: string]: string } = { avance: 'Avance', mantenida: 'Mantenida', reforzar: 'Por reforzar', pendiente: 'Pendiente' };
export const RUBRIC = [
	{ id: 'exactitud', name: 'Exactitud', levels: ['Incorrecta o contradice datos.', 'Parcial o imprecisa.', 'Correcta y precisa.'] },
	{ id: 'evidencia', name: 'Evidencia', levels: ['Ausente o no pertinente.', 'Parcial o sin día/valor.', 'Datos concretos y pertinentes.'] },
	{ id: 'coherencia', name: 'Coherencia', levels: ['No conecta datos y afirmación.', 'Conexión parcial o contradictoria.', 'Conexión lógica.'] },
	{ id: 'limites', name: 'Límites', levels: ['No los menciona.', 'Límite general.', 'Límites concretos de datos/modelo.'] },
];
const SELF = ['Afirmación clara', 'Al menos dos datos con día y valor', 'Conexión de datos con afirmación', 'Considera aumentos y disminuciones'];
const EVIDENCE_LABEL: { [k: string]: string } = { max: 'Máximo (viernes, 3,6 m)', min: 'Mínimo (lunes, 2,4 m)', rango: 'Rango 1,2 m', neto: 'Cambio neto +0,3 m' };
const evLabel = (id: string) => EVIDENCE_LABEL[id] || (id.startsWith('i') ? intervalName(Number(id.slice(1))) : id);

function kpi(label: string, value: string, sub?: string): HTMLElement
{
	return h('div', { class: 'kpi' }, h('span', { class: 'small muted' }, label), h('b', {}, value), sub ? h('span', { class: 'tiny muted' }, sub) : null);
}

function assessmentSection(p: Profile): HTMLElement
{
	const d = assessmentScore(p.assessments.diagnostico);
	const f = assessmentScore(p.assessments.verificacion);
	const cmp = compareAssessments(p);
	const de = p.assessments.diagnostico;
	const exposure = de && de.priorExposure && (de.priorExposure.selfReport === 'si' || (de.priorExposure.contentsBefore || []).length > 0);
	return h('section', {},
		h('h3', {}, 'Diagnóstico y verificación final'),
		h('div', { class: 'grid2' },
			kpi('Diagnóstico inicial', d === null ? 'Pendiente' : `${d} / 5`),
			kpi('Verificación final', f === null ? 'Pendiente' : `${f} / 5`)),
		exposure ? h('div', { class: 'feedback info show', style: { marginTop: '.6rem' } }, 'Se registró exposición previa a contenidos antes del diagnóstico: no interpretar ese resultado como conocimiento previo independiente.' + ((de.priorExposure.contentsBefore || []).length ? ` Contenidos consultados: ${de.priorExposure.contentsBefore.map((x) => activity(x).title).join(', ')}.` : '')) : null,
		h('div', { class: 'table-scroll', style: { marginTop: '.6rem' } }, h('table', { class: 'data compact' },
			h('thead', {}, h('tr', {}, h('th', {}, 'Reto'), h('th', {}, 'Diagnóstico'), h('th', {}, 'Verificación'), h('th', {}, 'Estado'))),
			h('tbody', {}, ...cmp.map((c) => h('tr', {}, h('td', { style: { textAlign: 'left' } }, c.title), h('td', {}, c.diag === null ? '—' : c.diag ? '✔' : '✘'), h('td', {}, c.final === null ? '—' : c.final ? '✔' : '✘'), h('td', {}, STATUS_LABEL[c.status])))))),
		h('p', { class: 'tiny muted' }, 'Los resultados de cada fase se registran con una sola respuesta por reto. No equivalen a una calificación definitiva.'));
}

function skillsSection(p: Profile): HTMLElement
{
	const sk = skillLevels(p);
	return h('section', {}, h('h3', {}, 'Habilidades observadas'),
		h('div', { class: 'table-scroll' }, h('table', { class: 'data compact' },
			h('thead', {}, h('tr', {}, h('th', {}, 'Habilidad'), h('th', {}, 'Nivel'), h('th', {}, 'Comprobaciones'))),
			h('tbody', {}, ...sk.map((s) => h('tr', {}, h('td', { style: { textAlign: 'left' } }, s.name), h('td', {}, h('span', { class: 'lvl-pill lvl-' + s.level }, SKILL_LEVEL_LABEL[s.level])), h('td', {}, String(s.checks))))))),
		h('p', { class: 'tiny muted' }, 'Nivel según comprobaciones resueltas: primer intento sin pistas (1), con un reintento o una pista (0,5), con más apoyo (0). Seguro ≥ 0,8 · En desarrollo ≥ 0,5. No usa tiempos ni velocidad de juego.'));
}

function activitySection(p: Profile, filter: (id: string) => boolean, title: string): HTMLElement
{
	const list = activityList(p).filter((x) => filter(x.meta.id));
	return h('section', {}, h('h3', {}, title),
		h('div', { class: 'table-scroll' }, h('table', { class: 'data compact' },
			h('thead', {}, h('tr', {}, h('th', {}, 'Actividad'), h('th', {}, 'Completada'), h('th', {}, '1.er intento'), h('th', {}, 'Incorrectas'), h('th', {}, 'Reintentos'), h('th', {}, 'Pistas'), h('th', {}, 'Autónoma'))),
			h('tbody', {}, ...list.map(({ meta, ind }) => h('tr', {},
				h('td', { style: { textAlign: 'left' } }, meta.title),
				h('td', {}, ind.completed ? '✔' : '—'),
				h('td', {}, ind.completed ? (ind.firstAttemptCorrect ? '✔' : '✘') : '—'),
				h('td', {}, String(ind.wrong)), h('td', {}, String(ind.retries)), h('td', {}, String(ind.hints)),
				h('td', {}, ind.completed ? (ind.autonomous ? '✔' : '✘') : '—')))))),
		h('p', { class: 'tiny muted' }, 'Autónoma = primer intento correcto en todas las comprobaciones y sin pistas. Completar tras varios intentos no equivale a acierto autónomo.'));
}

function challengesSection(p: Profile): HTMLElement
{
	const ids = ['des1', 'des2', 'des3', 'des4', 'des5'];
	return h('section', {}, h('h3', {}, 'Resultados de los cinco desafíos'),
		h('div', { class: 'stack' }, ...ids.map((id) =>
		{
			const r = p.activities[id];
			const ind = indicators(r);
			const checks = r ? Object.keys(r.checks).map((k) =>
			{
				const c = r.checks[k];
				const last = c.attempts[c.attempts.length - 1];
				return h('li', { class: 'small' }, `${k}: ${c.solved ? 'resuelta' : 'pendiente'} · intentos ${c.attempts.length} · pistas ${c.hints}` + (last ? ` · última respuesta: ${JSON.stringify(last.a)}` : ''));
			}) : [];
			return h('div', {}, h('b', {}, activity(id).title + ' — '), ind.completed ? (ind.autonomous ? 'autónomo' : 'completado con apoyo') : 'pendiente', h('ul', {}, ...checks));
		})));
}

function labSection(p: Profile): HTMLElement
{
	return h('section', {}, h('h3', {}, 'Registros de laboratorio (bitácora)'),
		p.bitacora.length ? h('div', { class: 'table-scroll' }, h('table', { class: 'data compact' },
			h('thead', {}, h('tr', {}, h('th', {}, 'Experimento'), h('th', {}, 'Predicción'), h('th', {}, 'Valores (m)'), h('th', {}, 'Condición'), h('th', {}, 'Explicación'))),
			h('tbody', {}, ...p.bitacora.map((e) => h('tr', {},
				h('td', {}, activity(e.exp).title), h('td', {}, e.prediction.ok ? 'acertada' : 'no acertada'),
				h('td', { class: 'num' }, e.values.map((v) => fmt(v, 1)).join('; ')), h('td', {}, e.conditionMet ? 'cumplida' : '—'),
				h('td', { style: { textAlign: 'left' } }, e.explanation)))))) : h('p', { class: 'muted' }, 'Sin registros.'));
}

function textSection(p: Profile, teacher: boolean, onChange?: () => void): HTMLElement
{
	const box = h('section', {}, h('h3', {}, 'Explicación propia con evidencias'));
	const text = p.texts['explicacion'];
	if (!text || !isComplete(p, 'explicacion')) { box.appendChild(h('p', { class: 'muted' }, 'Aún no se ha entregado la explicación.')); }
	else
	{
		box.appendChild(h('div', { class: 'evidence-text' }, text));
		box.appendChild(h('p', { class: 'small' }, h('b', {}, 'Evidencias seleccionadas: '), (p.evidence['explicacion'] || []).map(evLabel).join(' · ')));
		const sc = p.selfCheck['explicacion'] || [];
		box.appendChild(h('p', { class: 'small' }, h('b', {}, 'Autoevaluación: '), SELF.map((s, i) => `${s}: ${sc[i] ? 'sí' : 'aún no'}`).join(' · ')));
	}
	if (p.texts['arg-propia']) box.appendChild(h('p', { class: 'small' }, h('b', {}, 'Conclusión propia (argumentación guiada): '), p.texts['arg-propia']));
	box.appendChild(rubricTable(p, 'explicacion', teacher, onChange));
	return box;
}

export function rubricTable(p: Profile, key: string, teacher: boolean, onChange?: () => void): HTMLElement
{
	const scores = p.rubric[key] || [null, null, null, null];
	const wrap = h('div', { class: 'rubric' });
	const draw = () =>
	{
		clear(wrap);
		const total = rubricTotal(p.rubric[key]);
		wrap.appendChild(h('div', { class: 'table-scroll' }, h('table', { class: 'data compact' },
			h('thead', {}, h('tr', {}, h('th', {}, 'Criterio'), h('th', {}, '0'), h('th', {}, '1'), h('th', {}, '2'))),
			h('tbody', {}, ...RUBRIC.map((c, ci) => h('tr', {},
				h('td', { style: { textAlign: 'left' } }, h('b', {}, c.name)),
				...c.levels.map((lv, li) => h('td', { class: 'small' },
					teacher ? h('button', {
						type: 'button', class: scores[ci] === li ? 'on' : '', 'aria-pressed': scores[ci] === li ? 'true' : 'false', title: lv,
						onclick: () => { scores[ci] = li; p.rubric[key] = scores.slice(); if (onChange) onChange(); draw(); },
					}, String(li)) : null, ' ', lv))))))));
		wrap.appendChild(h('p', { class: 'small' }, h('b', {}, 'Total de la rúbrica: '), total === null ? 'pendiente (se calcula solo cuando los cuatro criterios están valorados)' : `${total} / 8`,
			teacher ? '' : ' · Revisión humana del docente; el texto no se califica automáticamente.'));
	};
	draw();
	return wrap;
}

function modelingSection(p: Profile, teacher: boolean, onChange?: () => void): HTMLElement
{
	const lv = ['mod1', 'mod2', 'mod3', 'mod4', 'mod5'];
	const rows = lv.map((id) =>
	{
		const r = p.activities[id];
		const ind = indicators(r);
		const pred = p.modelPredictions[id];
		const apps = r ? Object.keys(r.checks).filter((k) => k.startsWith('a')) : [];
		return h('tr', {},
			h('td', { style: { textAlign: 'left' } }, activity(id).title),
			h('td', {}, ind.completed ? '✔' : r ? 'en curso' : '—'),
			h('td', {}, pred ? (pred.ok ? 'acertada' : 'no acertada') : '—'),
			h('td', {}, `${apps.filter((k) => r.checks[k].solved).length}`),
			h('td', {}, String(ind.retries)), h('td', {}, String(ind.hints)),
			h('td', { class: 'small', style: { textAlign: 'left' } }, p.texts[id + '-explicacion'] || '—'));
	});
	const sec = h('section', {}, h('h3', {}, 'Modelación opcional (registrada por separado)'),
		h('div', { class: 'table-scroll' }, h('table', { class: 'data compact' },
			h('thead', {}, h('tr', {}, h('th', {}, 'Nivel'), h('th', {}, 'Completado'), h('th', {}, 'Predicción'), h('th', {}, 'Tareas resueltas'), h('th', {}, 'Reintentos'), h('th', {}, 'Pistas'), h('th', {}, 'Explicación'))),
			h('tbody', {}, ...rows))));
	if (p.texts['mod5-reflexion'])
	{
		sec.appendChild(h('p', { class: 'small' }, h('b', {}, 'Reflexión final: ')));
		sec.appendChild(h('div', { class: 'evidence-text' }, p.texts['mod5-reflexion']));
		sec.appendChild(rubricTable(p, 'mod5-reflexion', teacher, onChange));
	}
	return sec;
}

function header(p: Profile): HTMLElement
{
	return h('section', {},
		h('h2', { class: 'big' }, 'Informe de aprendizaje · Sinú Quest'),
		h('p', {}, h('b', {}, p.name), p.group ? ` · Grupo ${p.group}` : '', ` · Inicio: ${new Date(p.createdAt).toLocaleDateString('es-CO')}`, p.report.deliveredAt ? ` · Entregado: ${new Date(p.report.deliveredAt).toLocaleString('es-CO')}` : ''),
		h('div', { class: 'grid2' },
			kpi('Hitos principales', `${milestonesDone(p)} / ${MILESTONES.length}`),
			kpi('Actividades de práctica/aplicación', `${practiceDone(p)} / ${PRACTICE_ACTIVITIES.length}`)),
		h('p', { class: 'tiny muted' }, 'Datos simulados con fines educativos. Indicadores formativos: no equivalen a dominio, nota escolar ni velocidad de juego.'));
}

export function studentReport(p: Profile): HTMLElement
{
	return h('div', { class: 'report' },
		header(p), assessmentSection(p), skillsSection(p), challengesSection(p), labSection(p), textSection(p, false), modelingSection(p, false));
}

function csv(p: Profile): string
{
	const rows = [['actividad', 'titulo', 'estacion', 'hito', 'practica', 'completada', 'primer_intento', 'incorrectas', 'reintentos', 'pistas', 'autonoma']];
	for (const { meta, ind } of activityList(p))
	{
		rows.push([meta.id, meta.title, meta.station, meta.milestone ? '1' : '0', meta.practice ? '1' : '0', ind.completed ? '1' : '0', ind.firstAttemptCorrect ? '1' : '0', String(ind.wrong), String(ind.retries), String(ind.hints), ind.autonomous ? '1' : '0']);
	}
	for (const it of ASSESSMENT_ITEMS)
	{
		const d = p.assessments.diagnostico && p.assessments.diagnostico.answers[it.id];
		const f = p.assessments.verificacion && p.assessments.verificacion.answers[it.id];
		rows.push(['eval-' + it.id, it.title, 'evaluacion', '', '', '', '', `diag=${d ? (d.ok ? 1 : 0) : ''}`, `final=${f ? (f.ok ? 1 : 0) : ''}`, '', '']);
	}
	return rows.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n');
}

export interface TeacherReportHooks { save(): void; importProfile?(text: string): void; }

export function teacherReport(p: Profile, hooks: TeacherReportHooks): HTMLElement
{
	const body = h('div', { class: 'report' });
	const content = h('div');
	const t = tabs([
		{ id: 'resumen', label: 'Resumen' }, { id: 'evaluacion', label: 'Evaluaciones' }, { id: 'habilidades', label: 'Habilidades' },
		{ id: 'actividades', label: 'Actividades' }, { id: 'textos', label: 'Textos y rúbrica' }, { id: 'lab', label: 'Laboratorio y desafíos' },
		{ id: 'modelacion', label: 'Modelación' }, { id: 'registro', label: 'Registro' },
	], (id) =>
	{
		clear(content);
		if (id === 'resumen') content.appendChild(h('div', {}, header(p), studentSummary(p)));
		if (id === 'evaluacion') content.appendChild(assessmentSection(p));
		if (id === 'habilidades') content.appendChild(skillsSection(p));
		if (id === 'actividades')
		{
			content.appendChild(activitySection(p, (x) => activity(x).milestone, 'Hitos principales (24)'));
			content.appendChild(activitySection(p, (x) => activity(x).kind === 'content' || activity(x).kind === 'library' || activity(x).kind === 'tool' || activity(x).kind === 'explore', 'Contenidos, biblioteca y herramientas'));
		}
		if (id === 'textos') content.appendChild(textSection(p, true, () => hooks.save()));
		if (id === 'lab') { content.appendChild(labSection(p)); content.appendChild(challengesSection(p)); }
		if (id === 'modelacion') content.appendChild(modelingSection(p, true, () => hooks.save()));
		if (id === 'registro')
		{
			content.appendChild(h('section', {}, h('h3', {}, 'Registro de eventos (últimos 200)'),
				h('div', { class: 'table-scroll' }, h('table', { class: 'data compact' },
					h('thead', {}, h('tr', {}, h('th', {}, 'Fecha'), h('th', {}, 'Evento'), h('th', {}, 'Actividad'), h('th', {}, 'Detalle'))),
					h('tbody', {}, ...p.log.slice(-200).reverse().map((e) => h('tr', {}, h('td', { class: 'small' }, new Date(e.t).toLocaleString('es-CO')), h('td', {}, e.type), h('td', {}, e.act || ''), h('td', { class: 'small' }, e.detail ? JSON.stringify(e.detail) : ''))))))));
		}
	});
	const fileInput = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' } }) as HTMLInputElement;
	fileInput.addEventListener('change', () =>
	{
		const f = fileInput.files && fileInput.files[0];
		if (!f || !hooks.importProfile) return;
		f.text().then((txt) => hooks.importProfile(txt));
	});
	body.appendChild(h('div', { class: 'row no-print', style: { marginBottom: '.8rem' } },
		btn(h('span', {}, icon('download', 18), ' Exportar JSON'), () => download(`sinuquest-${p.name.replace(/\s+/g, '_')}.json`, JSON.stringify({ app: 'sinu-quest', version: 2, exportedAt: new Date().toISOString(), profile: p }, null, 2)), 'btn small'),
		btn(h('span', {}, icon('download', 18), ' Exportar CSV'), () => download(`sinuquest-${p.name.replace(/\s+/g, '_')}.csv`, '\ufeff' + csv(p), 'text/csv'), 'btn small'),
		btn(h('span', {}, icon('print', 18), ' Imprimir informe completo'), () => printFull(p), 'btn small'),
		hooks.importProfile ? btn(h('span', {}, icon('download', 18), ' Importar partida (JSON)'), () => fileInput.click(), 'btn small') : null,
		fileInput));
	body.appendChild(t.el);
	body.appendChild(content);
	return body;
}

function studentSummary(p: Profile): HTMLElement
{
	const st = STATIONS.map((s) =>
	{
		const acts = ACTIVITIES.filter((a) => a.station === s.id);
		return h('tr', {}, h('td', { style: { textAlign: 'left' } }, s.name), h('td', {}, `${acts.filter((a) => isComplete(p, a.id)).length} / ${acts.length}`));
	});
	return h('section', {}, h('h3', {}, 'Avance por estación'), h('table', { class: 'data compact' }, h('tbody', {}, ...st)));
}

function printFull(p: Profile): void
{
	const root = h('div', { class: 'print-root overlay', style: { display: 'none' } }, h('div', { class: 'panel' }, h('div', { class: 'panel-body' }, studentReport(p), activitySection(p, () => true, 'Todas las actividades'))));
	document.body.appendChild(root);
	window.print();
	setTimeout(() => root.remove(), 800);
	void DAYS; void parseNumber;
}
