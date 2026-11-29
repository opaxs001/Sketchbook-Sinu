/** Puente de las Variaciones: seis tramos, extremos de las variaciones, tasas y trazador. */
import { h, s, btn, icon, clear } from '../core/dom';
import { REFERENCE, DAYS, DAYS_SHORT, intervalName, intervalShort, Series, PRACTICE } from '../data/series';
import { fmt, variation, meanRate, valueAt, isMeasuredDay, classify, CHANGE_LABEL, round } from '../data/mathcore';
import { INTERVALS, EXTREMOS_VAR, TASAS, tracerCheckpoints, QUADRATIC_EXAMPLE } from '../data/keys';
import { checkChoice, checkNumber, all, Verdict } from '../data/check';
import { evalModel, modelTable } from '../data/mathcore';
import { isSolved, getAct, recordAttempt, isComplete, completeActivity } from '../game/progress';
import { Runner } from './framework';
import { numField, chips, choiceList, KIND_OPTIONS, INTERVAL_OPTIONS, dataTable, statChip } from '../ui/widgets';
import { Plot } from '../ui/plot';

/* ---------- Diagrama del puente ---------- */
export function bridgeDiagram(opts: { repaired: (i: number) => boolean, onSelect?: (i: number) => void, labels?: (i: number) => string, selected?: number | null }): { el: SVGElement, refresh(): void, select(i: number): void }
{
	const svg = s('svg', { class: 'bridge-svg', viewBox: '0 0 720 230', role: 'group', 'aria-label': 'Puente de seis tramos sobre el río' });
	let sel = opts.selected !== undefined ? opts.selected : null;
	const refresh = () =>
	{
		clear(svg);
		svg.innerHTML = `
			<rect width="720" height="230" fill="#cfe1d6"/>
			<path d="M0 150 Q180 135 360 152 T720 148 V230 H0Z" fill="#2f8a86"/>
			<path d="M0 168 Q200 156 380 170 T720 166" fill="none" stroke="#bff7f0" stroke-width="2" opacity=".6"/>
			<rect x="0" y="96" width="34" height="134" fill="#a8733a"/><rect x="686" y="96" width="34" height="134" fill="#a8733a"/>`;
		for (let i = 0; i < 6; i++)
		{
			const x = 34 + i * 108.67;
			const ok = opts.repaired(i);
			const g = s('g', { class: 'span' + (sel === i ? ' sel' : ''), tabindex: 0, role: 'button', 'aria-label': `Tramo ${intervalName(i)}${ok ? ', reparado' : ', dañado'}` });
			g.appendChild(s('rect', { x: x + 50, y: 112, width: 8, height: 100, fill: '#6b4a2a' }));
			if (ok)
			{
				g.appendChild(s('rect', { class: 'deck', x: x + 2, y: 96, width: 104.67, height: 16, rx: 3, fill: '#c58b3a', stroke: '#1f1a14', 'stroke-width': 2 }));
			}
			else
			{
				g.appendChild(s('path', { class: 'deck', d: `M${x + 2} 96 h44 l6 10 l-6 6 h-44z`, fill: '#9b7a55', stroke: '#1f1a14', 'stroke-width': 2 }));
				g.appendChild(s('path', { d: `M${x + 62} 104 l6 -8 h38.67 v16 h-44z`, fill: '#9b7a55', stroke: '#1f1a14', 'stroke-width': 2, transform: `rotate(9 ${x + 80} 104)` }));
				g.appendChild(s('rect', { class: 'deck', x: x + 2, y: 96, width: 104.67, height: 16, fill: 'transparent' }));
			}
			g.appendChild(s('text', { x: x + 54, y: 84, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 800, fill: '#1f1a14', text: intervalShort(i) }));
			const lbl = opts.labels ? opts.labels(i) : '';
			if (lbl) g.appendChild(s('text', { x: x + 54, y: 132, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 800, fill: lbl.startsWith('−') ? '#b4442f' : lbl.startsWith('+') ? '#2c7a47' : '#1f1a14', text: lbl }));
			const choose = () => { sel = i; refresh(); if (opts.onSelect) opts.onSelect(i); };
			g.addEventListener('click', choose);
			g.addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } });
			svg.appendChild(g);
		}
	};
	refresh();
	return { el: svg, refresh, select: (i: number) => { sel = i; refresh(); if (opts.onSelect) opts.onSelect(i); } };
}

/* ---------- Seis intervalos ---------- */
export function renderIntervalos(r: Runner): void
{
	r.lead('Cada tramo del puente representa el intervalo entre dos días consecutivos. Para repararlo, clasifica el cambio y calcula la variación con signo (final − inicial).', true);
	const p = r.ctx.profile;
	const solvedNow: boolean[] = INTERVALS.map((iv) => isSolved(p, r.meta.id, 'tramo' + iv.i) && !r.review);
	const status = h('div', { class: 'small muted' });
	const bridge = bridgeDiagram({
		repaired: (i) => solvedNow[i],
		labels: (i) => (solvedNow[i] ? fmt(INTERVALS[i].change, 1, true) : ''),
		onSelect: (i) => show(i),
	});
	r.add(h('div', { class: 'stack' }, bridge.el, status, dataTable(REFERENCE, { transpose: true, compact: true })));
	const tasks = INTERVALS.map((iv) =>
	{
		const kind = chips(KIND_OPTIONS, { label: 'Tipo de cambio' });
		const f = numField({ unit: 'm', label: 'Variación con signo', placeholder: '±0,0' });
		const t = r.task({
			id: 'tramo' + iv.i,
			prompt: `Tramo ${intervalName(iv.i)}: de ${fmt(REFERENCE[iv.i], 1)} m a ${fmt(REFERENCE[iv.i + 1], 1)} m`,
			body: [h('div', {}, kind.el), h('div', { class: 'row' }, h('b', {}, 'Variación:'), f.el)],
			check: (): Verdict =>
			{
				if (!kind.value() || !f.value().trim()) return { ok: false, tag: 'empty' };
				const vn = checkNumber(f.value(), iv.change);
				const vk = checkChoice(kind.value(), iv.kind);
				if (vn.ok && !vk.ok) return { ok: false, tag: 'wrong-choice' };
				return all(vn, vk);
			},
			feedback: { 'wrong-choice': 'La clasificación no coincide con el signo de tu variación. Positivo: aumento; negativo: disminución; cero: constante.' },
			answer: () => ({ kind: kind.value(), change: f.value() }),
			lock: () => { kind.disable(); f.disable(); },
			success: `${fmt(REFERENCE[iv.i + 1], 1)} − ${fmt(REFERENCE[iv.i], 1)} = ${fmt(iv.change, 1, true)} m (${CHANGE_LABEL[iv.kind].toLowerCase()}).`,
			hints: [
				`¿El nivel del ${DAYS[iv.i + 1].toLowerCase()} es mayor o menor que el del ${DAYS[iv.i].toLowerCase()}?`,
				'Variación = valor final − valor inicial. El valor final es el del segundo día del tramo.',
				'Ejemplo distinto: de 3,1 m a 2,9 m la variación es 2,9 − 3,1 = −0,2 m: disminución.',
			],
			devKey: `${CHANGE_LABEL[iv.kind]}, ${fmt(iv.change, 1, true)} m`,
			onSolved: () =>
			{
				solvedNow[iv.i] = true;
				bridge.refresh();
				updStatus();
				r.ctx.audio.play('repair');
				const next = INTERVALS.find((x) => !solvedNow[x.i]);
				if (next) setTimeout(() => bridge.select(next.i), 900);
			},
		});
		return t;
	});
	const updStatus = () => { status.textContent = `Tramos reparados: ${solvedNow.filter(Boolean).length} de 6. Toca un tramo dañado para trabajar en él.`; };
	const show = (i: number) => { tasks.forEach((t, k) => { t.el.style.display = k === i ? '' : 'none'; }); tasks[i].focus(); };
	r.restoreSolved();
	updStatus();
	const first = INTERVALS.find((x) => !solvedNow[x.i]);
	bridge.select(first ? first.i : 0);
}

/* ---------- Extremos de las variaciones y cambio semanal ---------- */
export function renderExtremosVar(r: Runner): void
{
	r.lead('Con el puente reparado, analiza la semana completa: el mayor ascenso, el mayor descenso y el balance entre el lunes y el domingo.', true);
	const bridge = bridgeDiagram({ repaired: () => true, labels: (i) => fmt(INTERVALS[i].change, 1, true) });
	r.add(h('div', { class: 'stack' }, bridge.el, dataTable(REFERENCE, { transpose: true, compact: true })));
	const mk = (id: string, title: string, target: { index: number, value: number }, hint: [string, string, string], fbAlt: string) =>
	{
		const iv = chips(INTERVAL_OPTIONS, { label: 'Intervalo' });
		const f = numField({ unit: 'm', label: 'Variación', placeholder: '±0,0' });
		r.task({
			id, prompt: title,
			body: [iv.el, h('div', { class: 'row' }, h('b', {}, 'Variación:'), f.el)],
			check: (): Verdict =>
			{
				if (!iv.value() || !f.value().trim()) return { ok: false, tag: 'empty' };
				return all(checkChoice(iv.value(), String(target.index)), checkNumber(f.value(), target.value));
			},
			feedback: { 'wrong-choice': fbAlt },
			answer: () => ({ interval: iv.value(), change: f.value() }),
			lock: () => { iv.disable(); f.disable(); },
			success: `${intervalName(target.index)}: ${fmt(target.value, 1, true)} m.`,
			hints: hint,
			devKey: `${intervalName(target.index)}, ${fmt(target.value, 1, true)} m`,
		});
	};
	mk('mayorAumento', '¿En qué intervalo hubo el mayor aumento?', EXTREMOS_VAR.maxIncrease,
		['¿Cuáles tramos tienen variación positiva? ¿Cuál es la mayor de ellas?', 'El mayor aumento es la variación positiva más grande; no confundas con el día de nivel máximo.', 'Ejemplo distinto: con cambios +0,2; −0,1; +0,7; +0,3 el mayor aumento es +0,7.'],
		'Ese tramo no es el de mayor aumento. Compara solo las variaciones positivas.');
	mk('mayorDisminucion', '¿En qué intervalo hubo la mayor disminución?', EXTREMOS_VAR.maxDecrease,
		['¿Cuáles tramos tienen variación negativa?', 'La mayor disminución es la variación negativa de mayor magnitud (la más alejada de cero).', 'Ejemplo distinto: entre −0,2; −0,6 y −0,1, la mayor disminución es −0,6.'],
		'Ese tramo no es el de mayor disminución. Busca la variación negativa más alejada de cero.');
	const fNet = numField({ unit: 'm', label: 'Variación neta', placeholder: '±0,0' });
	r.task({
		id: 'neto',
		prompt: '¿Cuál fue la variación neta de la semana (domingo − lunes)?',
		body: h('div', { class: 'row' }, fNet.el),
		check: () => checkNumber(fNet.value(), EXTREMOS_VAR.net, { related: [{ value: 1.2, tag: 'range-vs-net' }] }),
		feedback: { 'range-vs-net': 'Ese es el rango (máximo − mínimo). La variación neta compara el último día con el primero.' },
		answer: () => fNet.value(),
		lock: () => fNet.disable(),
		success: '2,7 − 2,4 = +0,3 m. La variación neta compara el primer y el último valor; no resume los cambios intermedios.',
		hints: ['¿Cuál es el valor del domingo y cuál el del lunes?', 'Variación neta = último valor − primer valor.', 'Ejemplo distinto: si una semana empieza en 1,5 m y termina en 1,1 m, la variación neta es −0,4 m.'],
		devKey: '+0,3 m',
	});
	const fInc = numField({ label: 'Número de aumentos', placeholder: '0' });
	const fDec = numField({ label: 'Número de disminuciones', placeholder: '0' });
	r.task({
		id: 'conteo',
		prompt: '¿Cuántos intervalos fueron aumentos y cuántos disminuciones?',
		body: h('div', { class: 'row' }, h('b', {}, 'Aumentos:'), fInc.el, h('b', {}, 'Disminuciones:'), fDec.el),
		check: () => all(checkNumber(fInc.value(), EXTREMOS_VAR.increases), checkNumber(fDec.value(), EXTREMOS_VAR.decreases)),
		answer: () => ({ inc: fInc.value(), dec: fDec.value() }),
		lock: () => { fInc.disable(); fDec.disable(); },
		success: 'Tres aumentos y tres disminuciones, ningún intervalo constante. Por eso, aunque la variación neta sea positiva, la semana no fue siempre creciente.',
		hints: ['Mira los signos de los seis tramos del puente.', 'Cuenta los tramos con signo + y los tramos con signo −.', 'Ejemplo distinto: +0,1; −0,2; +0,3 → dos aumentos y una disminución.'],
		devKey: '3 aumentos, 3 disminuciones',
	});
	r.restoreSolved();
}

/* ---------- Tres tasas medias ---------- */
export function renderTasas(r: Runner): void
{
	r.lead('La tasa media dice cuánto cambió el nivel, en promedio, por cada día: cambio total ÷ tiempo transcurrido.', true);
	const plot = new Plot({ label: 'Gráfica de referencia con el intervalo resaltado' });
	plot.series.ref = { values: REFERENCE, color: '#1e6b6f', labels: true };
	const showInterval = (x0: number, x1: number) =>
	{
		plot.band = { x0, x1 };
		plot.markers = [{ x: x0, label: 'A', color: '#1e6b6f' }, { x: x1, label: 'B', color: '#b4442f' }];
		plot.render();
	};
	r.add(plot.el);
	const mk = (id: string, cfg: { x0: number, x1: number, change: number, rate: number }) =>
	{
		const fc = numField({ unit: 'm', label: 'Cambio total', placeholder: '±0,0' });
		const fr = numField({ unit: 'm/día', label: 'Tasa media', placeholder: '±0,00' });
		const days = cfg.x1 - cfg.x0;
		const t = r.task({
			id,
			prompt: `De ${DAYS[cfg.x0].toLowerCase()} a ${DAYS[cfg.x1].toLowerCase()}: cambio total y tasa media.`,
			body: h('div', { class: 'row' }, h('b', {}, 'Cambio:'), fc.el, h('b', {}, 'Tasa:'), fr.el),
			check: (): Verdict =>
			{
				if (!fc.value().trim() || !fr.value().trim()) return { ok: false, tag: 'empty' };
				const vc = checkNumber(fc.value(), cfg.change, { related: [{ value: cfg.rate, tag: 'rate-vs-change' }] });
				const vr = checkNumber(fr.value(), cfg.rate, { related: [{ value: cfg.change, tag: 'change-vs-rate' }, { value: round(cfg.change / (days + 1), 4), tag: 'interval' }] });
				return all(vc, vr);
			},
			feedback: { interval: 'Revisa el tiempo transcurrido: es x final − x inicial (no el número de días de la lista).' },
			answer: () => ({ change: fc.value(), rate: fr.value() }),
			lock: () => { fc.disable(); fr.disable(); },
			success: `Cambio: ${fmt(REFERENCE[cfg.x1], 1)} − ${fmt(REFERENCE[cfg.x0], 1)} = ${fmt(cfg.change, 1, true)} m. Tiempo: ${days} días. Tasa: ${fmt(cfg.change, 1, true)} ÷ ${days} = ${fmt(cfg.rate, 2, true)} m/día.`,
			hints: [
				`¿Cuántos días transcurren desde x = ${cfg.x0} hasta x = ${cfg.x1}?`,
				'Primero calcula el cambio total (final − inicial) y después divídelo entre el tiempo transcurrido (x final − x inicial).',
				'Ejemplo distinto: de 1,2 m (día 1) a 2,0 m (día 5): cambio +0,8 m en 4 días → +0,20 m/día.',
			],
			devKey: `${fmt(cfg.change, 1, true)} m; ${fmt(cfg.rate, 2, true)} m/día`,
		});
		t.el.addEventListener('focusin', () => showInterval(cfg.x0, cfg.x1));
		t.el.addEventListener('pointerdown', () => showInterval(cfg.x0, cfg.x1));
	};
	mk('e1', TASAS.e1);
	mk('e2', TASAS.e2);
	const faster = chips([{ id: 'lm', label: 'Lunes–miércoles' }, { id: 'jv', label: 'Jueves–viernes' }], { label: 'Intervalo más rápido' });
	const t3 = r.task({
		id: 'e3',
		prompt: '¿En qué intervalo subió más rápido el río: lunes–miércoles o jueves–viernes?',
		body: [faster.el, h('div', { class: 'small muted' }, 'Pista visual: compara la inclinación de cada intervalo en la gráfica.')],
		check: () => checkChoice(faster.value(), TASAS.e3.faster),
		feedback: { 'wrong-choice': 'Compara tasas, no cambios totales: un intervalo más largo puede acumular más cambio y aun así subir más despacio.' },
		answer: () => faster.value(),
		lock: () => faster.disable(),
		success: 'Jueves–viernes: +0,60 m/día frente a +0,45 m/día de lunes–miércoles. Aunque lunes–miércoles cambió más en total (+0,9 m), lo hizo en dos días.',
		hints: ['¿Cuál es la tasa media de cada intervalo?', 'La rapidez del cambio se compara con la tasa (m/día), no con el cambio total.', 'Ejemplo distinto: subir 1,0 m en 4 días (0,25 m/día) es más lento que subir 0,4 m en 1 día (0,4 m/día).'],
		devKey: 'Jueves–viernes',
	});
	t3.el.addEventListener('pointerdown', () => { plot.band = { x0: 0, x1: 2, color: 'rgba(30,107,111,.14)' }; plot.markers = [{ x: 3, label: 'A', color: '#1e6b6f' }, { x: 4, label: 'B', color: '#b4442f' }]; plot.render(); });
	showInterval(TASAS.e1.x0, TASAS.e1.x1);
	r.restoreSolved();
}

/* ---------- Trazador matemático ---------- */
export type TracerSource = 'referencia' | 'experimental' | 'practica' | 'modelo';

export function renderTrazador(r: Runner): void
{
	const ctx = r.ctx;
	const p = ctx.profile;
	r.autoFinish = false;
	r.lead('Recorre la semana con el trazador. Avanza o retrocede día a día, consulta alturas, coloca las marcas A y B y compara. En los puntos de control, predice antes de ver.');
	r.add(h('div', { class: 'disclaimer', style: { marginBottom: '.8rem' } }, 'El tiempo matemático (días) no depende de la rapidez con que muevas el trazador: velocidad, distancia y día son magnitudes distintas.'));

	let source: TracerSource = (p.world.tracerSeries as TracerSource) || 'referencia';
	let series: number[] = [];
	let x = 0;
	let A = 0, B = 2;
	let revealed = 0;
	const getSeries = (src: TracerSource): number[] =>
	{
		if (src === 'experimental') return ctx.experimentalSeries();
		if (src === 'practica') return PRACTICE.slice();
		if (src === 'modelo') return modelTable(QUADRATIC_EXAMPLE).map((v) => round(v, 2));
		return REFERENCE.slice();
	};
	const plot = new Plot({ label: 'Trazador' });
	const readout = h('div', { class: 'stat-chips' });
	const abOut = h('div', { class: 'stat-chips' });
	const cpBox = h('div', { class: 'stack' });
	const slider = h('input', { type: 'range', min: '0', max: '6', step: '0.5', value: '0', 'aria-label': 'Posición del trazador (día)', style: { width: '100%', accentColor: '#1e6b6f' } }) as HTMLInputElement;
	const aSel = chips([0, 1, 2, 3, 4, 5, 6].map((d) => ({ id: String(d), label: 'A ' + DAYS_SHORT[d] })), { label: 'Marca A' });
	const bSel = chips([0, 1, 2, 3, 4, 5, 6].map((d) => ({ id: String(d), label: 'B ' + DAYS_SHORT[d] })), { label: 'Marca B' });
	const srcSel = chips([
		{ id: 'referencia', label: 'Referencia' }, { id: 'experimental', label: 'Datos del laboratorio' },
		{ id: 'practica', label: 'Serie de práctica' }, { id: 'modelo', label: 'Modelo cuadrático' },
	], { label: 'Fuente de datos' });
	const tableHolder = h('div', { style: { display: 'none' } });
	const tableBtn = btn('Ver tabla', () => { tableHolder.style.display = tableHolder.style.display === 'none' ? '' : 'none'; }, 'btn small');

	const checkpoints = () => tracerCheckpoints(series);
	const cpKey = (id: string) => `${source}:${id}`;
	const cpSolved = (id: string) => isSolved(p, r.meta.id, cpKey(id));
	let pending: { id: string, stage: 'predict' | 'rate' } | null = null;

	const draw = () =>
	{
		plot.series = { s: { values: series, color: source === 'modelo' ? '#3b5f9e' : '#1e6b6f', reveal: revealed, labels: true } };
		plot.markers = [{ x: A, label: 'A', color: '#1e6b6f' }, { x: B, label: 'B', color: '#b4442f' }];
		const y = valueAt(series, x);
		plot.extraPoints = x <= revealed + 1e-6 ? [{ x, y, color: '#e9a23b', r: 9, label: `(${fmt(x, 1)}; ${fmt(y, 2)})` }] : [];
		plot.triangle = A !== B && Math.max(A, B) <= revealed ? { x0: Math.min(A, B), x1: Math.max(A, B), y0: series[Math.min(A, B)], y1: series[Math.max(A, B)] } : null;
		plot.render();
		clear(readout);
		const measured = isMeasuredDay(x);
		readout.appendChild(statChip('Día x =', fmt(x, 1)));
		if (x <= revealed + 1e-6)
		{
			readout.appendChild(statChip(measured ? 'Nivel registrado:' : 'Nivel estimado:', fmt(y, 2) + ' m', measured ? '' : 'flat'));
			if (!measured) readout.appendChild(h('span', { class: 'small muted' }, 'Entre registros solo hay interpolación (no es una medición).'));
			const i = Math.min(5, Math.floor(x));
			if (i + 1 <= revealed)
			{
				const ch = variation(series, i, i + 1);
				readout.appendChild(statChip(`Tramo ${intervalShort(i)}:`, `${fmt(ch, 2, true)} m/día`, ch > 0 ? 'up' : ch < 0 ? 'down' : 'flat'));
			}
		}
		else readout.appendChild(statChip('Nivel:', 'oculto hasta revelar'));
		clear(abOut);
		if (A === B) abOut.appendChild(h('span', { class: 'small' }, 'A y B están en el mismo día: la tasa media no está definida.'));
		else if (Math.max(A, B) > revealed) abOut.appendChild(h('span', { class: 'small muted' }, 'Revela los días de A y B para comparar.'));
		else
		{
			const x0 = Math.min(A, B), x1 = Math.max(A, B);
			abOut.appendChild(statChip('Diferencia de niveles:', fmt(series[x1] - series[x0], 2, true) + ' m'));
			abOut.appendChild(statChip('Tiempo transcurrido:', `${x1 - x0} d`));
			abOut.appendChild(statChip('Tasa media:', fmt(meanRate(series, x0, x1), 2, true) + ' m/día'));
		}
		clear(tableHolder);
		tableHolder.appendChild(dataTable(series, { transpose: true, compact: true, hideValues: [0, 1, 2, 3, 4, 5, 6].filter((i) => i > revealed) }));
		slider.value = String(x);
	};

	const predData = (): { [k: string]: { answer: string, ok: boolean } } =>
	{
		const a = getAct(p, r.meta.id);
		a.data = a.data || {};
		a.data.predictions = a.data.predictions || {};
		return a.data.predictions;
	};
	const predDone = (id: string) => !!predData()[cpKey(id)];

	const moveTo = (nx: number) =>
	{
		nx = Math.max(0, Math.min(6, Math.round(nx * 2) / 2));
		const target = Math.ceil(nx - 1e-9);
		while (revealed < target)
		{
			if (pending && pending.stage === 'predict') { draw(); return; }
			const d = revealed + 1;
			const cp = checkpoints().find((c) => c.kind === 'predict' && c.x1 === d && !predDone(c.id));
			if (cp) { x = cp.x0; askPredict(cp); draw(); return; }
			revealed = d;
		}
		x = nx;
		draw();
		ctx.audio.play('step');
	};

	function askPredict(cp: ReturnType<typeof tracerCheckpoints>[number]): void
	{
		pending = { id: cp.id, stage: 'predict' };
		clear(cpBox);
		const pr = chips([{ id: 'aumento', label: '▲ Sube', cls: 'up' }, { id: 'disminucion', label: '▼ Baja', cls: 'down' }, { id: 'constante', label: '■ Igual', cls: 'flat' }], { label: 'Predicción' });
		const go = btn('Registrar predicción y revelar', () =>
		{
			if (!pr.value()) return;
			const truth = classify(cp.change);
			const ok = pr.value() === truth;
			// La predicción se registra una sola vez y no cuenta como error: es una oportunidad de aprendizaje
			predData()[cpKey(cp.id)] = { answer: pr.value(), ok };
			ctx.save();
			revealed = cp.x1;
			x = cp.x1;
			draw();
			askRate(cp, pr.value(), ok);
		}, 'btn primary');
		cpBox.appendChild(h('div', { class: 'task focused' },
			h('div', { class: 'task-head' }, h('span', { class: 'idx' }, '?'), h('div', { class: 'prompt' }, `Punto de control: del día ${cp.x0} al día ${cp.x1}, ¿el nivel sube, baja o se mantiene?`)),
			h('div', { class: 'task-body' }, h('p', { class: 'small muted' }, 'Predice antes de ver. Una predicción equivocada también enseña.'), pr.el), h('div', { class: 'task-foot' }, go),
			ctx.dev ? h('div', { class: 'dev-key' }, 'Clave: ' + CHANGE_LABEL[classify(cp.change)]) : null));
	}

	function askRate(cp: { id: string, x0: number, x1: number, rate: number, change: number }, predicted: string | null, predOk: boolean | null): void
	{
		pending = { id: cp.id, stage: 'rate' };
		clear(cpBox);
		const f = numField({ unit: 'm/día', label: 'Tasa media', placeholder: '±0,00' });
		const fb = h('div', { class: 'feedback' });
		const go = btn('Comprobar', () =>
		{
			const v = checkNumber(f.value(), cp.rate, { related: [{ value: cp.change, tag: 'change-vs-rate' }] });
			if (v.tag === 'empty') return;
			recordAttempt(p, r.meta.id, cpKey(cp.id), f.value(), v.ok, v.tag);
			ctx.save();
			if (v.ok)
			{
				ctx.audio.play('correct');
				fb.className = 'feedback ok show';
				fb.textContent = `¡Correcto! (${fmt(series[cp.x1], 2)} − ${fmt(series[cp.x0], 2)}) ÷ ${cp.x1 - cp.x0} = ${fmt(cp.rate, 2, true)} m/día.`;
				pending = null;
				setTimeout(() => { renderCheckpointList(); }, 1600);
				afterCheckpoint();
			}
			else
			{
				ctx.audio.play('wrong');
				fb.className = 'feedback bad show';
				fb.textContent = v.tag === 'change-vs-rate' ? 'Ese es el cambio total; divídelo entre el tiempo transcurrido.' : v.tag === 'sign' ? 'Revisa el signo: ¿subió o bajó?' : 'Aún no. Usa la diferencia de niveles y el tiempo transcurrido entre A y B.';
			}
		}, 'btn primary');
		A = cp.x0; B = cp.x1;
		aSel.set(String(A)); bSel.set(String(B));
		draw();
		const predMsg = predicted ? (predOk ? 'Tu predicción se confirmó.' : 'Tu predicción no se confirmó: observa el tramo revelado y compara.') : '';
		cpBox.appendChild(h('div', { class: 'task focused' },
			h('div', { class: 'task-head' }, h('span', { class: 'idx' }, '÷'), h('div', { class: 'prompt' }, `Tasa media del día ${cp.x0} al día ${cp.x1}`)),
			h('div', { class: 'task-body' }, predMsg ? h('div', { class: 'feedback info show' }, predMsg) : null, h('div', { class: 'row' }, f.el)),
			h('div', { class: 'task-foot' }, go), fb,
			ctx.dev ? h('div', { class: 'dev-key' }, 'Clave: ' + fmt(cp.rate, 2, true) + ' m/día') : null));
	}

	function afterCheckpoint(): void
	{
		const all4 = checkpoints().every((c) => cpSolved(c.id));
		if (all4)
		{
			getAct(p, r.meta.id).data = Object.assign(getAct(p, r.meta.id).data || {}, { [source]: true });
			if (!isComplete(p, r.meta.id)) { r.finish(); }
			ctx.save();
		}
	}

	function renderCheckpointList(): void
	{
		if (pending) return;
		clear(cpBox);
		const list = checkpoints();
		const rows = list.map((c) =>
		{
			const done = cpSolved(c.id);
			const label = c.kind === 'predict' ? `Predecir y calcular: día ${c.x0} → ${c.x1}` : `Tasa media: día ${c.x0} → ${c.x1}`;
			const b = btn(done ? 'Hecho ✔' : c.kind === 'predict' ? 'Ir' : 'Resolver', () =>
			{
				if (c.kind === 'predict')
				{
					if (!predDone(c.id)) { revealed = Math.min(revealed, c.x0); x = c.x0; moveTo(c.x1); }
					else { revealed = Math.max(revealed, c.x1); askRate(c, null, null); }
				}
				else
				{
					revealed = Math.max(revealed, c.x1);
					askRate(c, null, null);
				}
			}, 'btn small' + (done ? '' : ' primary'), { disabled: done });
			return h('div', { class: 'row between' }, h('span', {}, label), b);
		});
		cpBox.appendChild(h('div', { class: 'task' }, h('div', { class: 'task-head' }, h('span', { class: 'idx' }, '◎'), h('div', { class: 'prompt' }, 'Puntos de control con esta serie')), h('div', { class: 'stack' }, ...rows)));
	}

	const setSource = (src: TracerSource) =>
	{
		source = src;
		p.world.tracerSeries = src;
		series = getSeries(src);
		revealed = 0; x = 0; A = 0; B = 2; pending = null;
		aSel.set('0'); bSel.set('2');
		renderCheckpointList();
		draw();
	};
	srcSel.set(source);
	srcSel.onChange = (v) => setSource(v[0] as TracerSource);
	aSel.onChange = (v) => { A = Number(v[0]); draw(); };
	bSel.onChange = (v) => { B = Number(v[0]); draw(); };
	slider.addEventListener('input', () => moveTo(parseFloat(slider.value)));
	const back = btn(h('span', {}, '◀ Atrás'), () => moveTo(x - 1), 'btn');
	const fwd = btn(h('span', {}, 'Adelante ▶'), () => moveTo(Math.floor(x) + 1), 'btn primary');
	const half = btn('+½ día', () => moveTo(x + 0.5), 'btn small');
	const revealAll = btn('Revelar toda la serie', () => { for (let d = revealed + 1; d <= 6; d++) { moveTo(d); if (pending) break; } }, 'btn small');

	r.add(h('div', { class: 'stack' },
		h('div', {}, h('b', {}, 'Fuente: '), srcSel.el),
		plot.el,
		h('div', { class: 'row' }, back, slider, fwd, half, revealAll, tableBtn),
		readout, tableHolder,
		h('div', { class: 'row' }, aSel.el), h('div', { class: 'row' }, bSel.el),
		abOut,
		cpBox));
	setSource(source);
	void evalModel;
}
