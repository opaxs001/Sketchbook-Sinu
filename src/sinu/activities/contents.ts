/** Casa de los Saberes: 8 temas (explicación breve + demostración manipulable + práctica) y biblioteca de refuerzo. */
import { h, btn, clear, shuffle, seedFrom } from '../core/dom';
import { REFERENCE, PRACTICE, DAYS, DAYS_SHORT, intervalName, intervalShort } from '../data/series';
import { fmt, variation, meanRate, summarize, classify, CHANGE_LABEL, evalModel, formatModel, EPS } from '../data/mathcore';
import { PRACTICE_INTERVALS, WRONG_GRAPH, INTERVALS } from '../data/keys';
import { checkChoice, checkNumber, checkPoint, checkOrder, checkSetWithOptional, all, Verdict } from '../data/check';
import { Runner, block } from './framework';
import { numField, chips, select, sortable, matcher, dataTable, statChip, paramSliders, KIND_OPTIONS, DAY_OPTIONS } from '../ui/widgets';
import { Plot, pointPad } from '../ui/plot';

const DAY_SELECT = DAYS.map((d, i) => ({ id: String(i), label: d }));

function explainBox(...paras: string[]): HTMLElement
{
	return h('div', { class: 'evidence-text', style: { marginBottom: '1rem', background: '#fffaf0' } }, ...paras.map((p) => h('p', { style: { margin: '.25rem 0' } }, p)));
}

/* 1. Lectura de datos */
function tema1(r: Runner): void
{
	r.add(explainBox('Cada registro aparece tres veces: como fila de la tabla, como día del calendario y como punto de la gráfica. Leer datos es reconocer que las tres cosas cuentan lo mismo.'));
	const plot = new Plot({ label: 'Gráfica vinculada a la tabla', height: 300 });
	plot.series.ref = { values: REFERENCE, color: '#6f6a3a', labels: false };
	const rows = REFERENCE.map((v, i) => h('tr', { tabindex: 0, style: { cursor: 'pointer' } }, h('td', {}, DAYS[i]), h('td', {}, String(i)), h('td', { class: 'num' }, fmt(v, 1))));
	const sel = (i: number) => { rows.forEach((rw, k) => rw.classList.toggle('hl', k === i)); plot.series.ref.ring = [i]; plot.render(); };
	rows.forEach((rw, i) => { rw.addEventListener('mouseenter', () => sel(i)); rw.addEventListener('focus', () => sel(i)); rw.addEventListener('click', () => sel(i)); });
	r.add(block('Demostración: toca una fila', h('div', { class: 'two-col' }, h('table', { class: 'data compact' }, h('thead', {}, h('tr', {}, h('th', {}, 'Día'), h('th', {}, 'x'), h('th', {}, 'Nivel (m)'))), h('tbody', {}, ...rows)), plot.el)));
	const d = select(DAY_SELECT, 'Día de mayor nivel');
	const f = numField({ unit: 'm', label: 'Nivel' });
	r.task({
		id: 'practica', prompt: 'Práctica: ¿qué día tuvo el mayor nivel y cuál fue ese nivel?',
		body: h('div', { class: 'row' }, d.el, f.el),
		check: (): Verdict => (!d.value() || !f.value().trim() ? { ok: false, tag: 'empty' } : d.value() !== '4' ? { ok: false, tag: 'day' } : checkNumber(f.value(), 3.6)),
		answer: () => ({ d: d.value(), v: f.value() }), lock: () => { d.disable(); f.disable(); },
		success: 'Viernes, 3,6 m: la fila más alta en valor, el punto más alto de la gráfica.',
		hints: ['¿Qué punto está más arriba en la gráfica?', 'Compara los siete valores de la columna “Nivel”.', 'Ejemplo distinto: en 1,1; 1,7; 1,3 el mayor es 1,7 (segundo día).'], devKey: 'Viernes, 3,6 m',
	});
}

/* 2. Plano cartesiano */
function tema2(r: Runner): void
{
	r.add(explainBox('Un par ordenado (x; y) indica primero cuánto avanzar en horizontal (el día) y luego cuánto subir (el nivel). El orden importa: (2; 3,3) no es lo mismo que (3,3; 2).'));
	const demo = new Plot({ label: 'Punto móvil', height: 280 });
	let x = 1, y = 2.5;
	const out = h('div', { class: 'formula' });
	const upd = () => { demo.extraPoints = [{ x, y, color: '#6f6a3a', r: 9 }]; demo.render(); out.textContent = `(${x}; ${fmt(y, 1)}) → ${DAYS[x]}, ${fmt(y, 1)} m`; };
	const sx = h('input', { type: 'range', min: '0', max: '6', step: '1', value: String(x), 'aria-label': 'Coordenada x' }) as HTMLInputElement;
	const sy = h('input', { type: 'range', min: '1.5', max: '4.5', step: '0.1', value: String(y), 'aria-label': 'Coordenada y' }) as HTMLInputElement;
	sx.addEventListener('input', () => { x = Number(sx.value); upd(); });
	sy.addEventListener('input', () => { y = Math.round(Number(sy.value) * 10) / 10; upd(); });
	upd();
	r.add(block('Demostración: mueve x e y', h('div', { class: 'two-col' }, demo.el, h('div', { class: 'stack' }, h('label', {}, 'x (día) ', sx), h('label', {}, 'y (nivel) ', sy), out))));
	const plot = new Plot({ label: 'Plano de práctica' });
	plot.enablePlacing(false);
	r.task({
		id: 'practica', prompt: 'Práctica: ubica el punto (jueves; 3,0 m).',
		body: [plot.el, pointPad(plot, { multi: false })],
		check: () => { const k = Object.keys(plot.placed); return checkPoint(k.length ? { x: Number(k[0]), y: plot.placed[Number(k[0])] } : null, { x: 3, y: 3.0 }); },
		answer: () => Object.assign({}, plot.placed), lock: () => plot.disablePlacing(),
		success: 'Jueves es x = 3; el punto es (3; 3,0).',
		hints: ['¿Qué número corresponde al jueves si lunes es 0?', 'Primero el día (horizontal), luego el nivel (vertical).', 'Ejemplo distinto: (martes; 2,2) es el punto (1; 2,2).'], devKey: '(3; 3,0)',
	});
}

/* 3. Gráficas */
function tema3(r: Runner): void
{
	r.add(explainBox('Para graficar una serie, primero se ubican los puntos y después se unen en orden con segmentos. Un punto mal ubicado cambia la forma de toda la gráfica.'));
	const demo = new Plot({ label: 'Construcción paso a paso', height: 280 });
	let n = -1, joined = false;
	const draw = () => { demo.series.s = { values: REFERENCE, color: '#6f6a3a', reveal: Math.max(-1, n), segments: joined, points: n >= 0, labels: true }; if (n < 0) delete demo.series.s; demo.render(); };
	const add = btn('Agregar punto', () => { n = Math.min(6, n + 1); draw(); }, 'btn small');
	const join = btn('Unir con segmentos', () => { joined = !joined; draw(); }, 'btn small');
	const reset = btn('Reiniciar', () => { n = -1; joined = false; draw(); }, 'btn small');
	draw();
	r.add(block('Demostración: primero puntos, luego segmentos', demo.el, h('div', { class: 'row' }, add, join, reset)));
	const plot = new Plot({ label: 'Gráfica con un error' });
	plot.series.w = { values: WRONG_GRAPH, color: '#b4442f', labels: true };
	plot.tapPoints = 'w';
	plot.render();
	const f = numField({ unit: 'm', label: 'Valor correcto' });
	r.add(dataTable(REFERENCE, { transpose: true, compact: true }));
	r.task({
		id: 'practica', prompt: 'Práctica: un punto de esta gráfica no coincide con la tabla. Tócalo y escribe su valor correcto.',
		body: [plot.el, h('div', { class: 'row' }, h('b', {}, 'Valor correcto:'), f.el)],
		check: (): Verdict => (plot.selectedDay === null || !f.value().trim() ? { ok: false, tag: 'empty' } : plot.selectedDay !== 4 ? { ok: false, tag: 'day' } : checkNumber(f.value(), 3.6)),
		answer: () => ({ day: plot.selectedDay, v: f.value() }), lock: () => { plot.tapPoints = null; f.disable(); plot.series.fix = { values: REFERENCE, color: '#2c7a47', dashed: true, points: false }; plot.render(); },
		success: 'El viernes aparece como 3,0 m en vez de 3,6 m. Los otros seis puntos son correctos.',
		hints: ['Compara cada punto con su valor en la tabla.', 'Revisa la etiqueta de cada punto: ¿coincide con la fila del mismo día?', 'Ejemplo distinto: si la tabla dice martes 2,2 y el punto del martes está en 1,2, ese es el error.'], devKey: 'Viernes; 3,6 m',
	});
}

/* 4. Variaciones */
function tema4(r: Runner): void
{
	r.add(explainBox('La variación entre dos días es valor final − valor inicial. Si es positiva, el nivel aumentó; si es negativa, disminuyó; si es cero, se mantuvo igual.'));
	const a = chips(DAY_OPTIONS, { label: 'Día inicial' });
	const b = chips(DAY_OPTIONS, { label: 'Día final' });
	a.set('0'); b.set('1');
	const out = h('div', { class: 'formula' });
	const upd = () =>
	{
		const i = Number(a.value()), j = Number(b.value());
		const v = variation(REFERENCE, i, j);
		out.textContent = `${fmt(REFERENCE[j], 1)} − ${fmt(REFERENCE[i], 1)} = ${fmt(v, 1, true)} m → ${CHANGE_LABEL[classify(v)]}`;
	};
	a.onChange = upd; b.onChange = upd; upd();
	r.add(block('Demostración (serie de referencia): elige dos días', h('div', {}, h('b', {}, 'Inicial: '), a.el), h('div', {}, h('b', {}, 'Final: '), b.el), out));
	r.add(h('h3', {}, 'Práctica con la serie de práctica'), dataTable(PRACTICE, { transpose: true, compact: true, title: 'Práctica (m)' }));
	const rows = PRACTICE_INTERVALS.map((iv) => ({ iv, k: chips(KIND_OPTIONS, { label: 'Clasificación ' + intervalShort(iv.i) }), f: numField({ unit: 'm', label: 'Cambio ' + intervalShort(iv.i), placeholder: '±0,0' }) }));
	r.task({
		id: 'practica', prompt: 'Clasifica los seis tramos de la serie de práctica y escribe sus cambios.',
		body: rows.map((x) => h('div', { class: 'row', style: { borderBottom: '1px dashed var(--paper-3)', paddingBottom: '.4rem' } }, h('b', { style: { minWidth: '7em' } }, intervalShort(x.iv.i)), x.k.el, x.f.el)),
		check: (): Verdict =>
		{
			if (rows.some((x) => !x.k.value() || !x.f.value().trim())) return { ok: false, tag: 'empty' };
			const bad = rows.filter((x) => !(x.k.value() === x.iv.kind && checkNumber(x.f.value(), x.iv.change).ok)).length;
			return bad ? { ok: false, tag: 'incomplete', detail: { missing: bad } } : { ok: true };
		},
		feedback: { incomplete: 'Algunos tramos no coinciden. Recuerda que un cambio de 0 m es “constante”.' },
		answer: () => rows.map((x) => [x.k.value(), x.f.value()]), lock: () => rows.forEach((x) => { x.k.disable(); x.f.disable(); }),
		success: 'Aumenta (+0,4), igual (0), disminuye (−0,3), igual (0), aumenta (+0,5), aumenta (+0,3).',
		hints: ['¿Hay tramos donde los dos días tienen el mismo valor?', 'Para cada tramo: final − inicial; el signo indica la clasificación.', 'Ejemplo distinto: 1,4 → 1,4 es constante (0 m); 1,4 → 1,1 es disminución (−0,3 m).'],
		devKey: '+0,4; 0; −0,3; 0; +0,5; +0,3',
	});
}

/* 5. Extremos y rango */
function tema5(r: Runner): void
{
	r.add(explainBox('El máximo es el nivel más alto y el mínimo el más bajo. El rango es su diferencia: máximo − mínimo. Mide qué tan separados están los extremos, no cuánto subió el río.'));
	const plot = new Plot({ label: 'Extremos de la semana', height: 300 });
	const sm = summarize(REFERENCE);
	plot.series.ref = { values: REFERENCE, color: '#6f6a3a', labels: true };
	let on = false;
	const toggle = btn('Mostrar / ocultar extremos', () =>
	{
		on = !on;
		plot.hLines = on ? [{ y: sm.max, label: 'Máximo', color: '#2c7a47' }, { y: sm.min, label: 'Mínimo', color: '#b4442f' }] : [];
		plot.series.ref.ring = on ? sm.maxDays.concat(sm.minDays) : [];
		plot.render();
	}, 'btn small');
	r.add(block('Demostración', plot.el, toggle));
	const f = numField({ unit: 'm', label: 'Rango' });
	r.task({
		id: 'practica', prompt: 'Práctica: calcula el rango de la serie de referencia.',
		body: h('div', { class: 'row' }, f.el),
		check: () => checkNumber(f.value(), 1.2, { related: [{ value: 0.3, tag: 'range-vs-net' }] }),
		answer: () => f.value(), lock: () => f.disable(),
		success: '3,6 − 2,4 = 1,2 m.',
		hints: ['¿Cuál es el máximo y cuál el mínimo?', 'Rango = máximo − mínimo.', 'Ejemplo distinto: máximo 2,9, mínimo 2,0 → rango 0,9.'], devKey: '1,2 m',
	});
}

/* 6. Tasa media */
function tema6(r: Runner): void
{
	r.add(explainBox('La tasa media compara el cambio con el tiempo: tasa = (valor final − valor inicial) ÷ (días transcurridos). Se mide en m/día.'));
	const plot = new Plot({ label: 'Triángulo de la tasa', height: 300 });
	plot.series.ref = { values: REFERENCE, color: '#6f6a3a' };
	const a = chips(DAY_OPTIONS, { label: 'A' }); const b = chips(DAY_OPTIONS, { label: 'B' });
	a.set('0'); b.set('2');
	const out = h('div', { class: 'stat-chips' });
	const upd = () =>
	{
		const i = Number(a.value()), j = Number(b.value());
		clear(out);
		if (i === j) { plot.triangle = null; out.appendChild(h('span', {}, 'A = B: la tasa no está definida.')); }
		else
		{
			const x0 = Math.min(i, j), x1 = Math.max(i, j);
			plot.triangle = { x0, x1, y0: REFERENCE[x0], y1: REFERENCE[x1] };
			out.appendChild(statChip('Cambio:', fmt(variation(REFERENCE, x0, x1), 1, true) + ' m'));
			out.appendChild(statChip('Tiempo:', `${x1 - x0} d`));
			out.appendChild(statChip('Tasa:', fmt(meanRate(REFERENCE, x0, x1), 2, true) + ' m/día'));
		}
		plot.render();
	};
	a.onChange = upd; b.onChange = upd; upd();
	r.add(block('Demostración: mueve A y B', plot.el, h('div', {}, h('b', {}, 'A: '), a.el), h('div', {}, h('b', {}, 'B: '), b.el), out));
	const f = numField({ unit: 'm/día', label: 'Tasa media', placeholder: '±0,00' });
	r.task({
		id: 'practica', prompt: 'Práctica: ¿cuál es la tasa media de miércoles a viernes?',
		body: h('div', { class: 'row' }, f.el),
		check: () => checkNumber(f.value(), 0.15, { related: [{ value: 0.3, tag: 'change-vs-rate' }, { value: 0.1, tag: 'interval' }] }),
		feedback: { interval: 'Revisa el tiempo transcurrido: de x = 2 a x = 4.' },
		answer: () => f.value(), lock: () => f.disable(),
		success: '(3,6 − 3,3) ÷ 2 = +0,15 m/día.',
		hints: ['¿Cuántos días hay entre el miércoles (x = 2) y el viernes (x = 4)?', 'Divide el cambio total entre el tiempo transcurrido.', 'Ejemplo distinto: de 2,0 m a 2,6 m en 3 días → +0,20 m/día.'], devKey: '+0,15 m/día',
	});
}

/* 7. Argumentación */
function tema7(r: Runner): void
{
	r.add(explainBox('Argumentar es unir una afirmación con evidencia pertinente: los datos que la sostienen. Un dato verdadero que no habla del intervalo de la afirmación no sirve como evidencia.'));
	const claims = [
		{ text: '«El nivel bajó del viernes al domingo».', days: [4, 5, 6] },
		{ text: '«El jueves el nivel fue menor que el miércoles».', days: [2, 3] },
	];
	const plot = new Plot({ label: 'Evidencia resaltada', height: 280 });
	plot.series.ref = { values: REFERENCE, color: '#6f6a3a', labels: true };
	const c = chips(claims.map((x, i) => ({ id: String(i), label: x.text })), { label: 'Afirmación' });
	c.onChange = (v) => { const cl = claims[Number(v[0])]; plot.series.ref.ring = cl.days; plot.band = { x0: Math.min(...cl.days), x1: Math.max(...cl.days) }; plot.render(); };
	r.add(block('Demostración: elige una afirmación y mira su evidencia', c.el, plot.el));
	const ev = chips(DAY_OPTIONS, { multi: true, label: 'Días de evidencia' });
	r.task({
		id: 'practica', prompt: 'Práctica: «El nivel subió entre lunes y miércoles». ¿Qué días sirven como evidencia?',
		body: [dataTable(REFERENCE, { transpose: true, compact: true }), ev.el],
		check: () => checkSetWithOptional(ev.values(), ['0', '2'], ['1']),
		feedback: { extra: 'Incluiste días fuera del intervalo lunes–miércoles.', incomplete: 'Falta un extremo del intervalo: para decir que subió hay que comparar el inicio y el final.' },
		answer: () => ev.values(), lock: () => ev.disable(),
		success: 'Lunes (2,4 m) y miércoles (3,3 m) son indispensables; el martes es evidencia adicional admisible. Los demás días no hablan de ese intervalo.',
		hints: ['¿Qué días delimitan el intervalo de la afirmación?', 'Para afirmar que algo subió entre dos días, necesitas el valor de ambos días; lo de en medio puede ayudar.', 'Ejemplo distinto: para “subió de enero a marzo” necesitas enero y marzo; febrero es opcional; junio no aplica.'], devKey: 'Lunes y miércoles (martes opcional)',
	});
}

/* 8. Modelación */
function tema8(r: Runner): void
{
	r.add(explainBox('Un modelo es una fórmula que aproxima datos: h(x) = ax² + bx + c. El parámetro c es el valor en x = 0; b controla la inclinación inicial; a curva la gráfica. Un modelo no es una medición.'));
	const sl = paramSliders({ a: 0, b: 0.3, c: 2 });
	const plot = new Plot({ label: 'Modelo', yMin: 0, yMax: 5, yMinor: 0.25, height: 280 });
	const f0 = h('div', { class: 'formula' });
	const upd = () => { const m = sl.get(); plot.curves.m = { fn: (x) => evalModel(m, x), color: '#3b5f9e' }; plot.render(); f0.textContent = formatModel(m); };
	sl.onChange = upd; upd();
	r.add(block('Demostración: explora a, b y c', h('div', { class: 'two-col' }, h('div', { class: 'stack' }, f0, sl.el), plot.el)));
	const f = numField({ unit: 'm', label: 'Valor de y' });
	r.task({
		id: 'practica', prompt: 'Práctica: para y = 0,30x + 2, calcula y en x = 5.',
		body: h('div', { class: 'row' }, f.el),
		check: () => checkNumber(f.value(), 3.5, { related: [{ value: 1.5, tag: 'magnitude' }] }),
		answer: () => f.value(), lock: () => f.disable(),
		success: '0,30 × 5 + 2 = 3,50 m.',
		hints: ['Sustituye x por 5 en la fórmula.', 'Primero multiplica 0,30 × 5 y después suma 2.', 'Ejemplo distinto: y = 0,50x + 1 en x = 4 da 3.'], devKey: '3,50 m',
	});
}

/* Biblioteca */
function libOrdenar(r: Runner): void
{
	r.lead('Reconstruye la semana: ordena los días de lunes a domingo.');
	const order = shuffle([0, 1, 2, 3, 4, 5, 6], seedFrom(r.ctx.profile.id + 'lib'));
	if (order.every((v, i) => v === i)) order.reverse();
	const list = sortable(order.map((d) => ({ id: String(d), node: h('b', {}, DAYS_SHORT[d]) })), { label: 'Días', horizontal: true });
	r.task({
		id: 'orden', prompt: 'Ordena la semana.', body: list.el,
		check: () => checkOrder(list.order(), ['0', '1', '2', '3', '4', '5', '6']), answer: () => list.order(), lock: () => list.disable(),
		success: 'Lunes, martes, miércoles, jueves, viernes, sábado, domingo.',
		hints: ['¿Qué día empieza la semana en los registros?', 'Lunes es x = 0 y domingo es x = 6.', 'Ejemplo distinto: las estaciones de un recorrido se numeran desde la primera parada.'], devKey: 'Lun → Dom',
	});
}

function libRelacionar(r: Runner): void
{
	r.lead('Relaciona cada intervalo con su cambio. Toca un intervalo y luego su cambio.', true);
	r.add(dataTable(REFERENCE, { transpose: true, compact: true }));
	const left = [0, 1, 2, 3].map((i) => ({ id: String(i), label: intervalName(i) }));
	const rightIds = shuffle([0, 1, 2, 3], seedFrom(r.ctx.profile.id + 'rel'));
	const right = rightIds.map((i) => ({ id: String(i), label: fmt(INTERVALS[i].change, 1, true) + ' m' }));
	const m = matcher(left, right, 'Intervalos y cambios');
	r.task({
		id: 'relacion', prompt: 'Empareja los primeros cuatro intervalos.', body: m.el,
		check: (): Verdict => { const p = m.pairs(); if (Object.keys(p).length < 4) return { ok: false, tag: 'incomplete' }; const bad = left.filter((l) => p[l.id] !== l.id).length; return bad ? { ok: false, tag: 'wrong-choice' } : { ok: true }; },
		answer: () => m.pairs(), lock: () => m.disable(),
		success: 'Lun–mar +0,4 · mar–mié +0,5 · mié–jue −0,3 · jue–vie +0,6 m.',
		hints: ['¿Cuál de los cuatro intervalos bajó?', 'Calcula final − inicial en cada intervalo y busca el resultado.', 'Ejemplo distinto: 1,5 → 1,8 corresponde a +0,3 (y 1,8 → 1,5 sería −0,3).'], devKey: '+0,4; +0,5; −0,3; +0,6',
	});
}

function libCompletar(r: Runner): void
{
	r.lead('Completa la ficha del máximo de la semana.', true);
	r.add(dataTable(REFERENCE, { transpose: true, compact: true }));
	const d = select(DAY_SELECT, 'Día');
	const f = numField({ unit: 'm', label: 'Valor máximo' });
	r.task({
		id: 'completar', prompt: 'El máximo ocurrió el día ____ con ____ m.',
		body: h('div', { class: 'row' }, d.el, f.el),
		check: (): Verdict => (!d.value() || !f.value().trim() ? { ok: false, tag: 'empty' } : all(checkChoice(d.value(), '4'), checkNumber(f.value(), 3.6))),
		answer: () => ({ d: d.value(), v: f.value() }), lock: () => { d.disable(); f.disable(); },
		success: 'Viernes, 3,6 m.',
		hints: ['¿Cuál es el valor más alto de la tabla?', 'Busca el mayor valor y lee el día de su columna.', 'Ejemplo distinto: en 2,0; 2,5; 2,2 el máximo es 2,5 (segundo día).'], devKey: 'Viernes, 3,6 m',
	});
}

const RENDER: { [id: string]: (r: Runner) => void } = {
	tema1, tema2, tema3, tema4, tema5, tema6, tema7, tema8,
	'lib-ordenar': libOrdenar, 'lib-relacionar': libRelacionar, 'lib-completar': libCompletar,
};

export function renderContent(r: Runner, id: string): void
{
	RENDER[id](r);
	r.restoreSolved();
	void EPS;
}
