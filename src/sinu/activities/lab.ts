/**
 * Laboratorio del Caudal: cinco experimentos (predecir → experimentar → comprobar →
 * contrastar → explicar) sobre una COPIA de la serie, con bitácora. La referencia
 * nunca se modifica. Exploración libre.
 */
import { h, btn, icon, clear } from '../core/dom';
import { REFERENCE, DAYS, SIM_MIN, SIM_MAX, SIM_STEP, intervalShort } from '../data/series';
import {
	fmt, summarize, diffs, isStrictlyIncreasing, isUniqueMax, hasExactlyTwoMax, hasFlatInterval,
	startEqualsEndWithChanges, inSimRange, EPS,
} from '../data/mathcore';
import { EXP_EXAMPLES } from '../data/keys';
import { checkText, checkChoice } from '../data/check';
import { recordAttempt, getAct, completeActivity, logEvent } from '../game/progress';
import { Runner } from './framework';
import { choiceList, tubeEditor, statChip, TubeEditor } from '../ui/widgets';
import { Plot } from '../ui/plot';

interface ExpDef
{
	id: string;
	question: string;
	options: { id: string, text: string }[];
	correct: string;
	goal: string;
	cond: (s: number[]) => boolean;
	condLabel: string;
	why: string;
	hints: [string, string, string];
}

export const EXPERIMENTS: ExpDef[] = [
	{
		id: 'exp1', question: '¿Qué condición debe cumplir la serie para que la gráfica sea creciente durante TODA la semana?',
		options: [
			{ id: 'diffs', text: 'Las seis diferencias entre días consecutivos deben ser positivas.' },
			{ id: 'extremos', text: 'Basta con que el domingo sea mayor que el lunes.' },
			{ id: 'viernes', text: 'Que el viernes tenga el nivel más alto.' },
		],
		correct: 'diffs', goal: 'Construye una semana completamente creciente.',
		cond: isStrictlyIncreasing, condLabel: 'Las seis variaciones son estrictamente positivas',
		why: 'Creciente toda la semana significa que cada intervalo sube. Domingo > lunes no basta: puede haber bajadas en medio.',
		hints: ['Mira el panel de variaciones: ¿hay algún tramo con signo − o 0?', 'Cada día debe tener un nivel mayor que el día anterior, sin excepciones.', 'Ejemplo distinto (otra escala): 1, 2, 4, 5 crece siempre; 1, 3, 2, 5 no, aunque 5 > 1.'],
	},
	{
		id: 'exp2', question: 'Para que el miércoles sea el máximo ÚNICO de la semana, ¿qué debe cumplirse?',
		options: [
			{ id: 'todos', text: 'El miércoles debe superar estrictamente a cada uno de los otros seis días.' },
			{ id: 'vecinos', text: 'Basta con que el miércoles supere al martes y al jueves.' },
			{ id: 'igual', text: 'El miércoles puede ser igual al viernes.' },
		],
		correct: 'todos', goal: 'Haz que el miércoles sea mayor que todos los demás días.',
		cond: (s) => isUniqueMax(s, 2), condLabel: 'Miércoles supera estrictamente a los otros seis días',
		why: 'Un máximo único exige superar a todos, no solo a los vecinos; un empate dejaría dos máximos.',
		hints: ['Compara el miércoles con el día más alto que no sea miércoles.', 'Superar a los días vecinos no basta: revisa también el viernes y el sábado.', 'Ejemplo distinto: en 2, 5, 4, 6 el segundo valor supera a sus vecinos, pero el máximo es 6.'],
	},
	{
		id: 'exp3', question: 'Si dos días comparten el valor más alto, ¿qué ocurre?',
		options: [
			{ id: 'dos', text: 'Hay dos días con el máximo; el rango sigue existiendo.' },
			{ id: 'rango0', text: 'El rango desaparece (vale 0).' },
			{ id: 'sinmax', text: 'Ya no existe un máximo.' },
		],
		correct: 'dos', goal: 'Construye exactamente dos días con el mismo valor máximo.',
		cond: hasExactlyTwoMax, condLabel: 'Exactamente dos días comparten el valor máximo',
		why: 'El máximo sigue siendo un valor; solo que ocurre en dos días. El rango (máximo − mínimo) no desaparece.',
		hints: ['¿Cuál es el valor más alto ahora y en cuántos días aparece?', 'Iguala dos días al valor más alto y asegúrate de que los demás queden por debajo.', 'Ejemplo distinto: en 3, 7, 5, 7, 2 el máximo es 7 y aparece dos veces; el rango es 5.'],
	},
	{
		id: 'exp4', question: 'Si dos días consecutivos tienen el mismo nivel, ¿cuál es la variación de ese intervalo?',
		options: [
			{ id: 'cero', text: '0 m: el intervalo es constante.' },
			{ id: 'positiva', text: 'Positiva, porque el río tiene agua.' },
			{ id: 'nodef', text: 'No se puede calcular.' },
		],
		correct: 'cero', goal: 'Crea al menos dos días consecutivos con el mismo nivel.',
		cond: hasFlatInterval, condLabel: 'Al menos un intervalo con variación 0 m',
		why: 'Si el valor final es igual al inicial, la variación es 0 m. No confundas variación con altura.',
		hints: ['¿Qué resultado da una resta de dos números iguales?', 'Ajusta un día para que tenga exactamente el mismo valor que el día anterior.', 'Ejemplo distinto: de 1,9 m a 1,9 m la variación es 1,9 − 1,9 = 0 m.'],
	},
	{
		id: 'exp5', question: 'Si el lunes y el domingo tienen el mismo nivel, ¿cuál es el cambio neto de la semana?',
		options: [
			{ id: 'cero', text: '0 m, aunque haya subidas y bajadas en medio.' },
			{ id: 'max', text: 'Depende del día de máximo nivel.' },
			{ id: 'positivo', text: 'Siempre es positivo.' },
		],
		correct: 'cero', goal: 'Haz que lunes = domingo con al menos tres intervalos no nulos.',
		cond: startEqualsEndWithChanges, condLabel: 'Lunes = domingo y al menos tres intervalos con cambio',
		why: 'El cambio neto compara solo el primero y el último valor; los cambios intermedios pueden compensarse.',
		hints: ['¿Qué compara exactamente el cambio neto?', 'Pon el domingo en el mismo nivel que el lunes y deja cambios en el medio.', 'Ejemplo distinto: 2, 3, 1, 2 tiene cambio neto 0 aunque subió y bajó.'],
	},
];

/** Panel de lectura en vivo de una serie experimental. */
function liveStats(values: number[]): HTMLElement
{
	const sm = summarize(values);
	const d = diffs(values);
	return h('div', { class: 'stack' },
		h('div', { class: 'stat-chips' },
			statChip('Máximo:', `${fmt(sm.max, 1)} m (${sm.maxDays.map((i) => DAYS[i].slice(0, 3)).join(', ')})`),
			statChip('Mínimo:', `${fmt(sm.min, 1)} m (${sm.minDays.map((i) => DAYS[i].slice(0, 3)).join(', ')})`),
			statChip('Rango:', fmt(sm.range, 1) + ' m'),
			statChip('Cambio neto:', fmt(sm.net, 1, true) + ' m')),
		h('div', { class: 'stat-chips' }, ...d.map((v, i) => statChip(intervalShort(i) + ':', fmt(v, 1, true), v > EPS ? 'up' : v < -EPS ? 'down' : 'flat'))));
}

function experimentBench(r: Runner, initial: number[], onChange: (v: number[]) => void): { editor: TubeEditor, el: HTMLElement, refresh(): void }
{
	const editor = tubeEditor(initial, { min: SIM_MIN, max: SIM_MAX, step: SIM_STEP, label: 'Niveles experimentales' });
	const plot = new Plot({ label: 'Gráfica experimental', height: 300 });
	const statsHolder = h('div');
	const refresh = () =>
	{
		const v = editor.values();
		plot.series = {
			ref: { values: REFERENCE, color: '#b9ad94', points: false, dashed: true },
			exp: { values: v, color: '#4f7a3a', labels: false },
		};
		plot.render();
		clear(statsHolder);
		statsHolder.appendChild(liveStats(v));
	};
	editor.onChange = (v) => { refresh(); onChange(v); };
	refresh();
	const restore = btn(h('span', {}, icon('undo', 18), ' Restaurar referencia'), () => { editor.set(REFERENCE.slice()); refresh(); onChange(editor.values()); r.ctx.audio.play('whoosh'); }, 'btn small');
	const el = h('div', { class: 'stack' },
		h('div', { class: 'two-col' }, h('div', {}, editor.el), h('div', { class: 'stack' }, plot.el, h('div', { class: 'plot-legend' }, h('span', { style: { '--c': '#4f7a3a' } as any }, 'Serie experimental (copia)'), h('span', { style: { '--c': '#b9ad94' } as any }, 'Referencia (no se modifica)')))),
		h('div', { class: 'row' }, restore, h('span', { class: 'small muted' }, `Niveles de ${fmt(SIM_MIN, 1)} a ${fmt(SIM_MAX, 1)} m en pasos de ${fmt(SIM_STEP, 1)} m. No reproduce la hidrología real.`)),
		statsHolder);
	return { editor, el, refresh };
}

export function renderExperiment(r: Runner, expId: string): void
{
	const ctx = r.ctx;
	const p = ctx.profile;
	const def = EXPERIMENTS.find((e) => e.id === expId);
	r.autoFinish = false;
	const act = getAct(p, r.meta.id);
	act.data = act.data || {};
	const st: { prediction?: string, predOk?: boolean, condition?: boolean, contrast?: string, explanation?: string, values?: number[] } = r.review ? {} : act.data;

	const steps = ['Predecir', 'Experimentar', 'Contrastar', 'Explicar'];
	const stepBar = h('div', { class: 'cycle', role: 'list' });
	const stage = h('div');
	r.add(h('div', { class: 'disclaimer', style: { marginBottom: '.8rem' } }, 'Trabajas con una copia experimental de los datos. La serie de referencia no cambia.'));
	r.add(stepBar, stage);

	const current = (): number => (st.prediction === undefined ? 0 : !st.condition ? 1 : st.contrast === undefined ? 2 : 3);
	const drawSteps = (active: number) =>
	{
		clear(stepBar);
		const cur = current();
		steps.forEach((label, i) =>
		{
			const b = h('button', { type: 'button', role: 'listitem', class: i < cur ? 'done' : '', 'aria-current': i === active ? 'step' : null, disabled: i > cur, onclick: () => show(i) },
				h('span', {}, `${i + 1}. ${label}`));
			stepBar.appendChild(b);
		});
	};

	const show = (i: number) =>
	{
		drawSteps(i);
		clear(stage);
		if (i === 0) predict();
		else if (i === 1) experiment();
		else if (i === 2) contrast();
		else explain();
	};

	function predict(): void
	{
		const opts = choiceList(def.options, { label: 'Predicción' });
		if (st.prediction) { opts.set(st.prediction); opts.disable(); }
		const go = btn('Registrar predicción', () =>
		{
			if (!opts.value()) return;
			st.prediction = opts.value();
			st.predOk = opts.value() === def.correct;
			logEvent(p, 'lab-prediction', r.meta.id, { ok: st.predOk });
			ctx.save();
			ctx.audio.play('pop');
			show(1);
		}, 'btn primary', { disabled: !!st.prediction });
		stage.appendChild(h('div', { class: 'task focused' },
			h('div', { class: 'task-head' }, h('span', { class: 'idx' }, 'P'), h('div', { class: 'prompt' }, def.question)),
			h('div', { class: 'task-body' }, h('p', { class: 'small muted' }, 'Registra tu predicción antes de tocar los datos. Si te equivocas, igual podrás demostrar la condición después.'), opts.el),
			h('div', { class: 'task-foot' }, go, st.prediction ? h('span', { class: 'small muted' }, 'Predicción registrada.') : null),
			ctx.dev ? h('div', { class: 'dev-key' }, 'Clave: ' + def.options.find((o) => o.id === def.correct).text) : null));
	}

	function experiment(): void
	{
		const start = st.values ? st.values.slice() : ctx.experimentalSeries();
		const cond = h('div', { class: 'cond', role: 'status', 'aria-live': 'polite' });
		const updCond = (v: number[]) =>
		{
			const met = def.cond(v) && inSimRange(v);
			cond.classList.toggle('met', met);
			cond.innerHTML = '';
			cond.appendChild(icon(met ? 'check' : 'eye', 20));
			cond.appendChild(document.createTextNode((met ? 'Se cumple: ' : 'Objetivo: ') + def.condLabel));
		};
		const bench = experimentBench(r, start, (v) => { updCond(v); p.experimental = v.slice(); st.values = v.slice(); ctx.save(); });
		updCond(start);
		const fb = h('div', { class: 'feedback' });
		const check = btn(h('span', {}, icon('check', 18), ' Comprobar condición'), () =>
		{
			const v = bench.editor.values();
			const ok = def.cond(v) && inSimRange(v);
			recordAttempt(p, r.meta.id, 'condicion', v, ok, ok ? undefined : 'condition');
			tk.attempts++;
			ctx.save();
			if (ok)
			{
				st.condition = true;
				st.values = v.slice();
				ctx.audio.play('correct');
				fb.className = 'feedback ok show';
				fb.textContent = '¡La serie cumple la condición! ' + def.why;
				setTimeout(() => show(2), 1400);
			}
			else
			{
				ctx.audio.play('wrong');
				fb.className = 'feedback bad show';
				fb.textContent = 'Todavía no se cumple la condición. Observa el panel de variaciones y los extremos.';
			}
		}, 'btn primary');
		const tk = r.task({
			id: 'condicion', prompt: def.goal, body: [bench.el, cond], optional: true,
			check: () => ({ ok: false, tag: 'condition' }), answer: () => null, hints: def.hints,
		});
		tk.el.querySelector('.task-foot').replaceWith(h('div', { class: 'task-foot' }, check));
		tk.el.appendChild(fb);
		if (ctx.dev) tk.el.appendChild(h('div', { class: 'dev-key' }, 'Ejemplo válido: ' + EXP_EXAMPLES[def.id].map((x) => fmt(x, 1)).join('; ') + ' m'));
		stage.appendChild(tk.el);
	}

	function contrast(): void
	{
		const pred = def.options.find((o) => o.id === st.prediction);
		const q = choiceList([{ id: 'si', text: 'Sí, el experimento confirmó mi predicción.' }, { id: 'no', text: 'No, el resultado fue distinto de lo que predije.' }], { label: 'Contraste' });
		const fb = h('div', { class: 'feedback' });
		const go = btn('Comprobar contraste', () =>
		{
			if (!q.value()) return;
			const expected = st.predOk ? 'si' : 'no';
			const v = checkChoice(q.value(), expected);
			recordAttempt(p, r.meta.id, 'contraste', q.value(), v.ok);
			ctx.save();
			if (v.ok)
			{
				st.contrast = q.value();
				ctx.audio.play('correct');
				fb.className = 'feedback ok show';
				fb.textContent = st.predOk ? 'Correcto: tu predicción era la condición matemática.' : 'Correcto: tu predicción no coincidía. Lo valioso es identificar por qué. ' + def.why;
				setTimeout(() => show(3), 1400);
			}
			else
			{
				ctx.audio.play('wrong');
				fb.className = 'feedback bad show';
				fb.textContent = 'Revisa: compara el texto de tu predicción con la condición que realmente hizo falta cumplir.';
			}
		}, 'btn primary');
		stage.appendChild(h('div', { class: 'task focused' },
			h('div', { class: 'task-head' }, h('span', { class: 'idx' }, 'C'), h('div', { class: 'prompt' }, 'Contrasta tu predicción con el resultado')),
			h('div', { class: 'task-body' },
				h('div', { class: 'evidence-text' }, h('b', {}, 'Tu predicción: '), pred ? pred.text : '—'),
				h('div', { class: 'evidence-text' }, h('b', {}, 'Condición comprobada: '), def.condLabel, '.'),
				h('b', {}, '¿El experimento confirmó tu predicción?'), q.el),
			h('div', { class: 'task-foot' }, go), fb));
	}

	function explain(): void
	{
		const ta = h('textarea', { class: 'text', 'aria-label': 'Explicación de lo observado', placeholder: 'Explica con tus palabras qué observaste. Usa datos (días, valores, variaciones).' }) as HTMLTextAreaElement;
		ta.value = st.explanation || '';
		const counter = h('span', { class: 'counter' });
		const upd = () => { counter.textContent = `${ta.value.trim().length} caracteres (mínimo 20)`; };
		ta.addEventListener('input', upd);
		upd();
		const fb = h('div', { class: 'feedback' });
		const go = btn('Guardar en la bitácora', () =>
		{
			const v = checkText(ta.value, 20);
			if (!v.ok) { fb.className = 'feedback bad show'; fb.textContent = 'Escribe al menos 20 caracteres: describe qué cambiaste y qué observaste.'; return; }
			st.explanation = ta.value.trim();
			p.bitacora.push({
				exp: def.id, prediction: { answer: st.prediction, ok: !!st.predOk }, values: (st.values || []).slice(),
				conditionMet: !!st.condition, contrast: st.contrast, explanation: st.explanation, t: Date.now(),
			});
			p.texts['lab-' + def.id] = st.explanation;
			ctx.save();
			r.finish();
		}, 'btn primary');
		stage.appendChild(h('div', { class: 'task focused' },
			h('div', { class: 'task-head' }, h('span', { class: 'idx' }, 'E'), h('div', { class: 'prompt' }, 'Explica lo observado')),
			h('div', { class: 'task-body' },
				h('p', { class: 'small muted' }, 'Tus valores finales: ' + (st.values || []).map((x) => fmt(x, 1)).join('; ') + ' m'),
				ta, counter),
			h('div', { class: 'task-foot' }, go), fb));
	}

	show(Math.min(current(), 3));
}

export function renderExplorar(r: Runner): void
{
	const ctx = r.ctx;
	const p = ctx.profile;
	r.autoFinish = false;
	r.disableHints();
	r.lead('Mueve libremente los niveles de la copia experimental. Observa cómo cambian el máximo, el mínimo, el rango, el cambio neto y las seis variaciones.', true);
	const bench = experimentBench(r, ctx.experimentalSeries(), (v) => { p.experimental = v.slice(); ctx.save(); });
	r.add(bench.el);
	const ta = h('textarea', { class: 'text', 'aria-label': 'Observación libre', placeholder: '¿Qué descubriste? (opcional)' }) as HTMLTextAreaElement;
	ta.value = p.texts['explorar'] || '';
	r.add(h('div', { class: 'stack', style: { marginTop: '1rem' } }, h('h3', {}, 'Nota de exploración (opcional)'), ta,
		h('div', { class: 'row' }, btn('Guardar nota', () => { p.texts['explorar'] = ta.value.trim(); ctx.save(); ctx.toast('Nota guardada en la bitácora', 'ok'); }, 'btn'))));
	completeActivity(p, r.meta.id);
}

/** Vista de la bitácora del laboratorio. */
export function bitacoraView(p: { bitacora: any[] }): HTMLElement
{
	if (!p.bitacora.length) return h('p', { class: 'muted' }, 'La bitácora aún está vacía. Completa un experimento para registrar tu primera entrada.');
	return h('div', { class: 'stack' }, ...p.bitacora.slice().reverse().map((e) =>
	{
		const def = EXPERIMENTS.find((x) => x.id === e.exp);
		return h('div', { class: 'task' },
			h('div', { class: 'task-head' }, h('span', { class: 'idx' }, '✎'), h('div', { class: 'prompt' }, def ? def.goal : e.exp), h('span', { class: 'small muted' }, new Date(e.t).toLocaleString('es-CO'))),
			h('div', { class: 'small' }, h('b', {}, 'Predicción: '), def && def.options.find((o) => o.id === e.prediction.answer) ? def.options.find((o) => o.id === e.prediction.answer).text : '—', e.prediction.ok ? ' (acertada)' : ' (no acertada)'),
			h('div', { class: 'small' }, h('b', {}, 'Valores: '), e.values.map((x: number) => fmt(x, 1)).join('; '), ' m · ', h('b', {}, 'Condición: '), e.conditionMet ? 'cumplida' : 'no cumplida'),
			h('div', { class: 'evidence-text small' }, e.explanation));
	}));
}
