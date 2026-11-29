/**
 * Diagnóstico inicial y verificación final: cinco retos equivalentes.
 * Primera y única respuesta por reto; sin pistas, sin reintentos y sin corrección
 * hasta terminar los cinco. Registra la exposición previa a contenidos.
 */
import { h, icon, btn, clear } from '../core/dom';
import { ASSESSMENT_SPECS, assessmentKey, R5_STATEMENTS, Phase } from '../data/keys';
import { checkNumber, checkPoint, checkChoice, checkExactSet, all, Verdict } from '../data/check';
import { DAYS, DAYS_SHORT, intervalName } from '../data/series';
import { fmt, parseNumber } from '../data/mathcore';
import { ASSESSMENT_ITEMS } from '../data/catalog';
import { recordAssessmentAnswer, finishAssessment, startAssessment, assessmentScore, compareAssessments, logEvent } from '../game/progress';
import { Runner } from './framework';
import { numField, chips, choiceList, levelTube, dataTable, DAY_OPTIONS, INTERVAL_OPTIONS } from '../ui/widgets';
import { Plot, pointPad } from '../ui/plot';

const STATUS_LABEL = { avance: 'Avance', mantenida: 'Mantenida', reforzar: 'Por reforzar', pendiente: 'Pendiente' };

export function renderAssessment(r: Runner, phase: Phase): void
{
	const ctx = r.ctx;
	const p = ctx.profile;
	const spec = ASSESSMENT_SPECS[phase];
	const S = spec.series;
	const key = assessmentKey(spec);
	r.disableHints();
	r.autoFinish = false;
	const isDiag = phase === 'diagnostico';
	const wrap = h('div');
	r.add(wrap);

	const existing = p.assessments[phase];
	if (existing && existing.finishedAt) { showResults(); return; }
	if (!existing && isDiag) intro(); else if (!existing) introFinal(); else nextItem();

	function intro(): void
	{
		clear(wrap);
		const before = p.contentBeforeDiagnosis.slice();
		const self = choiceList([
			{ id: 'no', text: 'No. Es la primera vez que trabajo estos temas en Sinú Quest.' },
			{ id: 'si', text: 'Sí. Ya consulté contenidos o hice actividades parecidas antes de empezar.' },
		], { label: 'Exposición previa' });
		const start = btn(h('span', {}, 'Empezar el diagnóstico'), () =>
		{
			startAssessment(p, phase, { contentsBefore: before, selfReport: (self.value() as any) || null });
			ctx.save();
			nextItem();
		}, 'btn primary');
		wrap.appendChild(h('div', { class: 'stack' },
			h('p', { class: 'lead' }, 'Antes de recorrer el río, muéstrame lo que ya sabes. Son cinco retos cortos.'),
			h('ul', {},
				h('li', {}, 'Cada reto admite ', h('b', {}, 'una sola respuesta'), '.'),
				h('li', {}, 'No habrá pistas ni corrección hasta terminar los cinco.'),
				h('li', {}, 'No es una nota: sirve para comparar tu punto de partida con tu avance.')),
			h('div', { class: 'disclaimer' }, 'Los datos de esta semana son ficticios, simulados con fines educativos.'),
			before.length ? h('div', { class: 'feedback info show' }, `Consultaste ${before.length} contenido(s) antes del diagnóstico; quedará registrado para que el resultado se interprete correctamente.`) : null,
			h('div', {}, h('b', {}, '¿Has estudiado estos temas aquí antes de este diagnóstico?'), self.el),
			h('div', { class: 'row end' }, start)));
	}

	function introFinal(): void
	{
		clear(wrap);
		wrap.appendChild(h('div', { class: 'stack' },
			h('p', { class: 'lead' }, 'Llegó la verificación final: cinco retos equivalentes a los del diagnóstico, con los registros de otra semana.'),
			h('ul', {},
				h('li', {}, 'Una sola respuesta por reto, sin pistas ni corrección hasta el final.'),
				h('li', {}, 'Al terminar verás la comparación con tu diagnóstico.')),
			h('div', { class: 'disclaimer' }, 'Serie de la prueba final: valores ficticios, distintos de la serie de referencia.'),
			h('div', { class: 'row end' }, btn('Empezar la verificación', () => { startAssessment(p, phase); ctx.save(); nextItem(); }, 'btn primary'))));
	}

	function progressBar(cur: number): HTMLElement
	{
		const rec = p.assessments[phase];
		return h('div', { class: 'assess-progress', 'aria-label': `Reto ${cur + 1} de 5` },
			...ASSESSMENT_ITEMS.map((it, i) => h('i', { class: rec && rec.answers[it.id] ? 'done' : i === cur ? 'cur' : '' })));
	}

	function nextItem(): void
	{
		const rec = p.assessments[phase];
		const idx = ASSESSMENT_ITEMS.findIndex((it) => !rec.answers[it.id]);
		if (idx < 0)
		{
			finishAssessment(p, phase);
			ctx.save();
			ctx.audio.play('complete');
			showResults();
			ctx.onActivityCompleted(phase, true);
			return;
		}
		renderItem(idx);
	}

	function frame(i: number, prompt: string | Node, bodyNodes: Node[], read: () => { answer: any, verdict: Verdict, filled: boolean }): void
	{
		clear(wrap);
		const it = ASSESSMENT_ITEMS[i];
		const warn = h('div', { class: 'feedback', role: 'status' });
		const confirm = btn(h('span', {}, 'Confirmar respuesta ', icon('play', 14)), async () =>
		{
			const res = read();
			if (!res.filled) { warn.className = 'feedback bad show'; warn.textContent = 'Completa tu respuesta antes de confirmar.'; return; }
			const ok = await ctx.overlays.confirm('¿Confirmas tu respuesta?', 'En esta prueba cada reto admite una sola respuesta y no podrás cambiarla.', 'Sí, confirmar', 'Revisar');
			if (!ok) return;
			recordAssessmentAnswer(p, phase, it.id, res.answer, res.verdict.ok);
			ctx.save();
			ctx.audio.play('click');
			nextItem();
		}, 'btn primary');
		wrap.appendChild(h('div', { class: 'stack' },
			progressBar(i),
			h('div', { class: 'task' },
				h('div', { class: 'task-head' }, h('span', { class: 'idx' }, `Reto ${i + 1}`), h('div', { class: 'prompt' }, it.title)),
				h('div', { class: 'task-body' }, h('p', {}, prompt), ...bodyNodes),
				h('div', { class: 'task-foot' }, confirm), warn),
			ctx.dev ? h('div', { class: 'dev-key' }, 'Clave (modo desarrollador): ' + devKey(i)) : null));
	}

	function devKey(i: number): string
	{
		switch (i)
		{
			case 0: return fmt(key.r1, 1) + ' m';
			case 1: return `(${key.r2.x}; ${fmt(key.r2.y, 1)})`;
			case 2: return `${intervalName(key.r3.interval)}, ${fmt(key.r3.change, 1, true)} m`;
			case 3: return fmt(key.r4, 2, true) + ' m/día';
			default: return 'Afirmación del máximo único; evidencia: ' + key.r5.evidence.map((d) => DAYS[d]).join(', ');
		}
	}

	function renderItem(i: number): void
	{
		if (i === 0)
		{
			const a = spec.r1.a, b = spec.r1.b;
			const f = numField({ unit: 'm', label: 'Diferencia en metros' });
			frame(0, `¿Cuánto mayor es el nivel del ${DAYS[a].toLowerCase()} (${fmt(S[a], 1)} m) que el del ${DAYS[b].toLowerCase()} (${fmt(S[b], 1)} m)?`,
				[h('div', { class: 'gauge-pair' }, levelTube(S[b], DAYS[b]), levelTube(S[a], DAYS[a])), h('div', { class: 'row' }, h('b', {}, 'Diferencia:'), f.el)],
				() => ({ answer: f.value(), filled: f.value().trim() !== '', verdict: checkNumber(f.value(), key.r1) }));
		}
		else if (i === 1)
		{
			const d = spec.r2Day;
			const plot = new Plot({ label: 'Plano para ubicar el registro' });
			plot.enablePlacing(false);
			frame(1, `Ubica en el plano el registro del ${DAYS[d].toLowerCase()}: ${fmt(S[d], 1)} m. (Lunes es x = 0.)`,
				[plot.el, pointPad(plot, { multi: false })],
				() =>
				{
					const ks = Object.keys(plot.placed);
					const pt = ks.length ? { x: Number(ks[0]), y: plot.placed[Number(ks[0])] } : null;
					return { answer: pt, filled: !!pt, verdict: checkPoint(pt, key.r2) };
				});
		}
		else if (i === 2)
		{
			const iv = chips(INTERVAL_OPTIONS, { label: 'Intervalo' });
			const f = numField({ unit: 'm', label: 'Variación con signo', placeholder: '±0,0' });
			frame(2, 'Identifica el mayor descenso entre dos días consecutivos y escribe su variación con signo (final − inicial).',
				[dataTable(S, { transpose: true }), h('div', {}, h('b', {}, 'Intervalo:'), iv.el), h('div', { class: 'row' }, h('b', {}, 'Variación:'), f.el)],
				() => ({
					answer: { interval: iv.value(), change: f.value() },
					filled: iv.value() !== null && f.value().trim() !== '',
					verdict: all(checkChoice(iv.value(), String(key.r3.interval)), checkNumber(f.value(), key.r3.change)),
				}));
		}
		else if (i === 3)
		{
			const x0 = spec.r4.x0, x1 = spec.r4.x1;
			const f = numField({ unit: 'm/día', label: 'Tasa media', placeholder: '±0,00' });
			frame(3, `El nivel pasó de ${fmt(S[x0], 1)} m el ${DAYS[x0].toLowerCase()} a ${fmt(S[x1], 1)} m el ${DAYS[x1].toLowerCase()}, en ${x1 - x0} días. ¿Cuál fue la tasa media de cambio?`,
				[h('div', { class: 'row' }, h('b', {}, 'Tasa media:'), f.el)],
				() => ({ answer: f.value(), filled: f.value().trim() !== '', verdict: checkNumber(f.value(), key.r4) }));
		}
		else
		{
			const st = choiceList(R5_STATEMENTS.map((x) => ({ id: x.id, text: x.text })), { label: 'Afirmaciones' });
			const ev = chips(DAY_OPTIONS, { multi: true, label: 'Días de evidencia' });
			frame(4, 'Observa la semana. Elige la afirmación verdadera y marca solo los días que la sustentan como evidencia.',
				[dataTable(S, { transpose: true }), h('b', {}, 'Afirmación verdadera:'), st.el, h('b', {}, 'Evidencia (días):'), ev.el],
				() =>
				{
					const days = ev.values().map(Number);
					return {
						answer: { statement: st.value(), evidence: days },
						filled: st.value() !== null && days.length > 0,
						verdict: all(checkChoice(st.value(), 'max'), checkExactSet(days, key.r5.evidence, 7)),
					};
				});
		}
	}

	function explain(i: number): string
	{
		switch (i)
		{
			case 0: return `${fmt(S[spec.r1.a], 1)} − ${fmt(S[spec.r1.b], 1)} = ${fmt(key.r1, 1)} m.`;
			case 1: return `El ${DAYS[spec.r2Day].toLowerCase()} es x = ${spec.r2Day}; el punto es (${spec.r2Day}; ${fmt(key.r2.y, 1)}).`;
			case 2: return `${intervalName(key.r3.interval)}: ${fmt(S[key.r3.interval + 1], 1)} − ${fmt(S[key.r3.interval], 1)} = ${fmt(key.r3.change, 1, true)} m, la variación negativa de mayor magnitud.`;
			case 3: return `(${fmt(S[spec.r4.x1], 1)} − ${fmt(S[spec.r4.x0], 1)}) ÷ ${spec.r4.x1 - spec.r4.x0} = ${fmt(key.r4, 2, true)} m/día.`;
			default: return `El viernes (${fmt(S[4], 1)} m) supera a los otros seis días; la evidencia es el viernes. Las otras afirmaciones son falsas: hubo descensos entre días consecutivos.`;
		}
	}

	function describeAnswer(i: number, a: any): string
	{
		if (a === null || a === undefined) return '—';
		switch (i)
		{
			case 0: case 3: { const v = parseNumber(a); return v === null ? String(a) : fmt(v, i === 3 ? 2 : 1, i === 3); }
			case 1: return a ? `(${a.x}; ${fmt(a.y, 1)})` : '—';
			case 2: return `${a.interval !== null ? intervalName(Number(a.interval)) : '—'}, ${a.change}`;
			default: return `${R5_STATEMENTS.find((x) => x.id === a.statement) ? 'afirmación ' + (['max', 'siempre', 'nunca'].indexOf(a.statement) + 1) : '—'}; evidencia: ${(a.evidence || []).map((d: number) => DAYS_SHORT[d]).join(', ')}`;
		}
	}

	function showResults(): void
	{
		clear(wrap);
		const rec = p.assessments[phase];
		const score = assessmentScore(rec);
		const rows = ASSESSMENT_ITEMS.map((it, i) =>
		{
			const ans = rec.answers[it.id];
			return h('tr', {},
				h('td', {}, `${i + 1}. ${it.title}`),
				h('td', { class: 'num' }, describeAnswer(i, ans ? ans.answer : null)),
				h('td', {}, ans && ans.ok ? h('span', { class: 'up' }, '✔ Correcta') : h('span', { class: 'down' }, '✘ Por revisar')),
				h('td', { class: 'small', style: { textAlign: 'left' } }, explain(i)));
		});
		wrap.appendChild(h('div', { class: 'stack' },
			h('h3', {}, `${isDiag ? 'Diagnóstico terminado' : 'Verificación final terminada'}: ${score} de 5`),
			h('p', { class: 'muted' }, isDiag
				? 'Ahora sí puedes ver las soluciones. Este resultado no es una nota: es tu punto de partida.'
				: 'Compara con tu diagnóstico para ver tu avance.'),
			h('div', { class: 'table-scroll' }, h('table', { class: 'data' },
				h('thead', {}, h('tr', {}, h('th', {}, 'Reto'), h('th', {}, 'Tu respuesta'), h('th', {}, 'Resultado'), h('th', {}, 'Explicación'))),
				h('tbody', {}, ...rows))),
			!isDiag ? compareTable() : null,
			isDiag && rec.priorExposure && (rec.priorExposure.selfReport === 'si' || rec.priorExposure.contentsBefore.length)
				? h('div', { class: 'feedback info show' }, 'Se registró exposición previa a contenidos: el resultado no se interpretará como conocimiento previo independiente.') : null,
			h('div', { class: 'row end' },
				btn('Volver a la estación', () => { r.panel.close(); ctx.openStation(r.meta.station); }),
				btn('Continuar', () => { r.panel.close(); const n = ctx.nextActivityAfter(phase); if (n) ctx.openActivity(n); else ctx.openStation(r.meta.station); }, 'btn primary'))));
		logEvent(p, 'assessment-results-view', phase);
	}

	function compareTable(): HTMLElement
	{
		const cmp = compareAssessments(p);
		return h('div', { class: 'stack' }, h('h3', {}, 'Diagnóstico frente a verificación'),
			h('div', { class: 'table-scroll' }, h('table', { class: 'data compact' },
				h('thead', {}, h('tr', {}, h('th', {}, 'Habilidad'), h('th', {}, 'Diagnóstico'), h('th', {}, 'Verificación'), h('th', {}, 'Estado'))),
				h('tbody', {}, ...cmp.map((c) => h('tr', {},
					h('td', {}, c.title),
					h('td', {}, c.diag === null ? '—' : c.diag ? '✔' : '✘'),
					h('td', {}, c.final === null ? '—' : c.final ? '✔' : '✘'),
					h('td', {}, STATUS_LABEL[c.status])))))));
	}
}
