/** Mirador del Consenso: argumentación guiada, explicación propia e informe científico. */
import { h, btn, icon, download } from '../core/dom';
import { REFERENCE, DAYS, intervalName } from '../data/series';
import { fmt, summarize } from '../data/mathcore';
import { ARG_CLAIM, ARG_EVIDENCE, ARG_CONCLUSIONS, INTERVALS } from '../data/keys';
import { checkChoice, checkAtLeast, checkText } from '../data/check';
import { completeActivity, isComplete, logEvent, assessmentScore } from '../game/progress';
import { Runner } from './framework';
import { chips, choiceList, dataTable } from '../ui/widgets';
import { bridgeDiagram } from './variations';
import { studentReport } from '../ui/report';

export function renderArgumentacion(r: Runner): void
{
	r.lead('Un vecino del río afirma algo sobre la semana. Evalúa su afirmación con los datos.', true);
	r.add(h('blockquote', { class: 'evidence-text', style: { fontFamily: 'var(--font-title)', fontSize: '1.15em', fontStyle: 'italic', borderLeft: '6px solid var(--sun)' } }, ARG_CLAIM));
	r.add(h('div', { class: 'two-col' }, bridgeDiagram({ repaired: () => true, labels: (i) => fmt(INTERVALS[i].change, 1, true) }).el, dataTable(REFERENCE, { compact: true })));
	const dec = chips([{ id: 'correcta', label: 'Es correcta' }, { id: 'incorrecta', label: 'Es incorrecta' }], { label: 'Decisión' });
	r.task({
		id: 'decision',
		prompt: '¿La afirmación es correcta?',
		body: dec.el,
		check: () => checkChoice(dec.value(), 'incorrecta'),
		feedback: { 'wrong-choice': '¿“Creciente durante toda la semana” significa solo que domingo > lunes? Revisa los signos de los seis tramos.' },
		answer: () => dec.value(),
		lock: () => dec.disable(),
		success: 'Es incorrecta: domingo > lunes no garantiza que haya subido todos los días.',
		hints: ['¿Qué tendría que pasar en cada tramo para que la tendencia fuera creciente toda la semana?', 'Comparar solo el inicio y el final da el cambio neto, no describe los cambios intermedios.', 'Ejemplo distinto: un ascensor que sube del piso 1 al 3 pudo bajar al sótano en medio del recorrido.'],
		devKey: 'Incorrecta',
	});
	const ev = choiceList(ARG_EVIDENCE.map((e) => ({ id: e.id, text: e.text })), { multi: true, label: 'Evidencias' });
	r.task({
		id: 'evidencia',
		prompt: 'Selecciona la evidencia pertinente (al menos dos; ninguna falsa o irrelevante).',
		body: ev.el,
		check: () => checkAtLeast(ev.values(), ARG_EVIDENCE.filter((e) => e.valid).map((e) => e.id), 2),
		feedback: { extra: 'Incluiste una afirmación falsa o que no sirve como evidencia. Verifícala con los datos.', incomplete: 'Necesitas al menos dos evidencias pertinentes.' },
		answer: () => ev.values(),
		lock: () => ev.disable(),
		success: 'Evidencias válidas: el aumento neto de +0,3 m, las tres disminuciones (mié–jue, vie–sáb, sáb–dom) y que la tendencia depende de todos los intervalos.',
		hints: ['¿Cada opción es verdadera según la tabla? ¿Ayuda a decidir sobre la afirmación?', 'Una evidencia pertinente es un dato verdadero y relacionado con la afirmación (día y valor, o un intervalo con su signo).', 'Ejemplo distinto: para refutar “siempre llovió” basta mostrar un día seco con su fecha.'],
		devKey: 'neto, bajadas, todos',
	});
	const con = choiceList(ARG_CONCLUSIONS.map((c) => ({ id: c.id, text: c.text })), { label: 'Conclusiones' });
	const own = h('textarea', { class: 'text', placeholder: 'Opcional: escribe tu propia versión de la conclusión.', 'aria-label': 'Conclusión propia (opcional)', style: { minHeight: '5em' } }) as HTMLTextAreaElement;
	own.value = r.ctx.profile.texts['arg-propia'] || '';
	own.addEventListener('change', () => { r.ctx.profile.texts['arg-propia'] = own.value.trim(); r.ctx.save(); });
	r.task({
		id: 'conclusion',
		prompt: 'Escoge la conclusión mejor fundamentada (y, si quieres, redacta la tuya).',
		body: [con.el, own],
		check: () => checkChoice(con.value(), 'no-creciente'),
		feedback: { 'wrong-choice': 'Esa conclusión contradice algún dato. ¿Considera tanto el cambio neto como los cambios intermedios?' },
		answer: () => con.value(),
		lock: () => con.disable(),
		success: 'La afirmación es incorrecta: hubo un aumento neto de +0,3 m, pero también tres intervalos de disminución; no fue creciente toda la semana. (“Siempre bajó” también es falso.)',
		hints: ['¿Qué conclusión usa los dos tipos de evidencia: el cambio neto y los cambios intermedios?', 'Una buena conclusión responde la pregunta, cita datos y no contradice ninguno.', 'Ejemplo distinto: “El equipo terminó con más puntos que al inicio, pero perdió tres partidos: no ganó todos”.'],
		devKey: 'Incorrecta: +0,3 neto, pero tres disminuciones',
	});
	r.restoreSolved();
}

export function evidenceCatalog(): { id: string, text: string }[]
{
	const sm = summarize(REFERENCE);
	return [
		{ id: 'max', text: `Máximo: ${DAYS[sm.maxDays[0]].toLowerCase()}, ${fmt(sm.max, 1)} m` },
		{ id: 'min', text: `Mínimo: ${DAYS[sm.minDays[0]].toLowerCase()}, ${fmt(sm.min, 1)} m` },
		{ id: 'rango', text: `Rango: ${fmt(sm.range, 1)} m` },
		{ id: 'neto', text: `Cambio neto (domingo − lunes): ${fmt(sm.net, 1, true)} m` },
		...INTERVALS.map((iv) => ({ id: 'i' + iv.i, text: `${intervalName(iv.i)}: ${fmt(iv.change, 1, true)} m` })),
	];
}

export const SELF_CHECK = [
	'Mi afirmación es clara (respondo sí o no a la pregunta).',
	'Uso al menos dos datos con día y valor.',
	'Conecto los datos con mi afirmación.',
	'Considero tanto los aumentos como las disminuciones.',
];

export function renderExplicacion(r: Runner): void
{
	const ctx = r.ctx;
	const p = ctx.profile;
	r.autoFinish = false;
	r.disableHints();
	r.lead('Responde con tus propias palabras: ¿fue creciente la tendencia del nivel del río simulado durante toda la semana? Selecciona al menos dos evidencias y explica cómo se relacionan con tu respuesta.', true);
	r.add(h('div', { class: 'feedback info show', style: { marginBottom: '1rem' } }, 'No hay una única redacción correcta. Tu texto no se califica automáticamente: lo revisará tu docente con una rúbrica de cuatro criterios (exactitud, evidencia, coherencia y límites).'));
	const cat = evidenceCatalog();
	const ev = chips(cat.map((c) => ({ id: c.id, label: c.text })), { multi: true, label: 'Evidencias' });
	ev.set(p.evidence['explicacion'] || []);
	const ta = h('textarea', { class: 'text', 'aria-label': 'Tu explicación', placeholder: 'Escribe aquí tu explicación…' }) as HTMLTextAreaElement;
	ta.value = p.texts['explicacion'] || '';
	const counter = h('span', { class: 'counter' });
	const upd = () => { counter.textContent = `${ta.value.trim().length} caracteres (mínimo 40) · ${ev.values().length} evidencias (mínimo 2)`; };
	ta.addEventListener('input', () => { upd(); p.texts['explicacion'] = ta.value; ctx.save(); });
	ev.onChange = () => { upd(); p.evidence['explicacion'] = ev.values(); ctx.save(); };
	upd();
	const prev = p.selfCheck['explicacion'] || [];
	const selfChips = SELF_CHECK.map((txt, i) =>
	{
		const c = chips([{ id: 'si', label: 'Sí' }, { id: 'no', label: 'Aún no' }], { label: txt });
		if (prev[i] !== undefined && prev[i] !== null) c.set(prev[i] ? 'si' : 'no');
		return { txt, c };
	});
	const fb = h('div', { class: 'feedback' });
	const submit = btn(h('span', {}, icon('check', 18), ' Entregar explicación'), () =>
	{
		const vt = checkText(ta.value, 40);
		if (ev.values().length < 2) { fb.className = 'feedback bad show'; fb.textContent = 'Selecciona al menos dos evidencias concretas.'; return; }
		if (!vt.ok) { fb.className = 'feedback bad show'; fb.textContent = 'Tu texto necesita al menos 40 caracteres: incluye tu respuesta y cómo la apoyan los datos.'; return; }
		if (selfChips.some((s) => !s.c.value())) { fb.className = 'feedback bad show'; fb.textContent = 'Revisa la autoevaluación: responde cada uno de los cuatro puntos.'; return; }
		p.texts['explicacion'] = ta.value.trim();
		p.evidence['explicacion'] = ev.values();
		p.selfCheck['explicacion'] = selfChips.map((s) => s.c.value() === 'si');
		logEvent(p, 'text-submitted', 'explicacion', { chars: ta.value.trim().length, evidence: ev.values().length });
		ctx.save();
		r.finish();
	}, 'btn primary');
	r.add(h('div', { class: 'stack' },
		h('h3', {}, '1. Evidencias disponibles'), ev.el,
		h('h3', {}, '2. Tu explicación'), ta, counter,
		h('h3', {}, '3. Autoevaluación'),
		...selfChips.map((s) => h('div', { class: 'row between' }, h('span', {}, s.txt), s.c.el)),
		h('div', { class: 'row end' }, submit), fb));
	if (isComplete(p, r.meta.id)) r.add(h('div', { class: 'feedback ok show' }, 'Ya entregaste tu explicación. Puedes mejorarla y volver a entregarla; se guardará la versión más reciente.'));
}

export function renderInforme(r: Runner): void
{
	const ctx = r.ctx;
	const p = ctx.profile;
	r.autoFinish = false;
	r.disableHints();
	r.lead('Tu informe reúne la evidencia de tu recorrido: diagnóstico y verificación, habilidades, desafíos, laboratorio y tu explicación. Revísalo y entrégalo a tu docente.');
	r.add(studentReport(p));
	const fb = h('div', { class: 'feedback' });
	const deliver = btn(h('span', {}, icon('check', 18), p.report.deliveredAt ? ' Volver a entregar' : ' Entregar informe'), () =>
	{
		if (assessmentScore(p.assessments.verificacion) === null) { fb.className = 'feedback bad show'; fb.textContent = 'Primero completa la verificación final.'; return; }
		p.report.deliveredAt = Date.now();
		completeActivity(p, r.meta.id);
		logEvent(p, 'report-delivered', 'informe');
		ctx.save();
		download(`sinuquest-${p.name.replace(/\s+/g, '_')}-informe.json`, JSON.stringify({ app: 'sinu-quest', version: 2, exportedAt: new Date().toISOString(), profile: p }, null, 2));
		r.finish();
	}, 'btn primary');
	r.add(h('div', { class: 'row end no-print', style: { marginTop: '1rem' } },
		btn(h('span', {}, icon('print', 18), ' Imprimir / PDF'), () => { r.panel.root.classList.add('print-root'); window.print(); setTimeout(() => r.panel.root.classList.remove('print-root'), 500); }, 'btn'),
		deliver), fb);
}
