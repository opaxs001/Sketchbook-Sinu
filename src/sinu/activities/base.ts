/** Base Sinú: comparación, limnímetro, organización de registros y terminal de registros. */
import { h, s, shuffle, seedFrom } from '../core/dom';
import { REFERENCE, DAYS, DAYS_SHORT } from '../data/series';
import { fmt, classify, CHANGE_LABEL } from '../data/mathcore';
import { COMPARACION_PAIRS, ESCALA, INFO_FIELDS } from '../data/keys';
import { checkChoice, checkNumber, checkOrder, checkExactSet, all, Verdict } from '../data/check';
import { Runner } from './framework';
import { numField, chips, choiceList, sortable, levelTube, KIND_OPTIONS, select } from '../ui/widgets';

/* ---------- Comparación de niveles ---------- */
export function renderComparacion(r: Runner): void
{
	r.lead('Tres pares de días. Para cada uno, decide si el nivel subió, bajó o se mantuvo y calcula el cambio con signo: valor final − valor inicial.', true);
	COMPARACION_PAIRS.forEach((pair, k) =>
	{
		const kind = chips(KIND_OPTIONS, { label: 'Tipo de cambio' });
		const f = numField({ unit: 'm', label: 'Cambio con signo', placeholder: '±0,0' });
		const a = DAYS[pair.a], b = DAYS[pair.b];
		r.task({
			id: 'par' + k,
			prompt: `${a} → ${b}`,
			body: [
				h('div', { class: 'gauge-pair' }, levelTube(REFERENCE[pair.a], a + ' (inicial)'), levelTube(REFERENCE[pair.b], b + ' (final)')),
				h('div', {}, h('b', {}, '¿Qué ocurrió?'), kind.el),
				h('div', { class: 'row' }, h('b', {}, 'Cambio (final − inicial):'), f.el),
			],
			check: () =>
			{
				if (!kind.value() || !f.value().trim()) return { ok: false, tag: 'empty' };
				const vk = checkChoice(kind.value(), pair.kind);
				const vn = checkNumber(f.value(), pair.change);
				if (!vk.ok && vn.ok) return { ok: false, tag: 'wrong-choice' };
				return all(vn, vk);
			},
			feedback: { 'wrong-choice': 'El tipo de cambio no corresponde. Si el valor final es mayor que el inicial, la resta es positiva y el nivel aumentó.' },
			answer: () => ({ kind: kind.value(), change: f.value() }),
			lock: () => { kind.disable(); f.disable(); },
			success: () => `${fmt(REFERENCE[pair.b], 1)} − ${fmt(REFERENCE[pair.a], 1)} = ${fmt(pair.change, 1, true)} m → ${CHANGE_LABEL[pair.kind].toLowerCase()}. El signo de la resta indica si el nivel subió (+) o bajó (−).`,
			hints: [
				`¿Cuál de los dos días es el final? ¿Su nivel es mayor o menor que el del ${a.toLowerCase()}?`,
				'El cambio se calcula como valor final − valor inicial. Si el resultado es positivo, aumentó; si es negativo, disminuyó; si es 0, se mantuvo.',
				'Ejemplo con otros números: de 1,7 m a 1,2 m el cambio es 1,2 − 1,7 = −0,5 m, una disminución de 0,5 m.',
			],
			devKey: `${CHANGE_LABEL[pair.kind]}, ${fmt(pair.change, 1, true)} m`,
		});
	});
	r.restoreSolved();
}

/* ---------- Limnímetro (escala graduada) ---------- */
function staffGauge(level: number, opts: { min: number, max: number }): { el: HTMLElement, set(v: number): void }
{
	const top = 20, bottom = 560, X = 70;
	const yOf = (v: number) => bottom - (v - opts.min) / (opts.max - opts.min) * (bottom - top);
	const svg = s('svg', { viewBox: '0 0 200 600', role: 'img', 'aria-label': 'Limnímetro: regla graduada de 1,5 a 4,5 m con divisiones de 0,1 m' });
	let marks = '';
	const n = Math.round((opts.max - opts.min) / 0.1);
	for (let i = 0; i <= n; i++)
	{
		const v = opts.min + i * 0.1;
		const y = yOf(v);
		const isInt = Math.abs(v - Math.round(v)) < 1e-6;
		const isHalf = Math.abs(v * 2 - Math.round(v * 2)) < 1e-6;
		const len = isInt ? 46 : isHalf ? 34 : 18;
		marks += `<line x1="${X}" x2="${X + len}" y1="${y}" y2="${y}" stroke="#1f1a14" stroke-width="${isInt ? 3 : isHalf ? 2.2 : 1.3}"/>`;
		if (isHalf) marks += `<text x="${X + 52}" y="${y + 6}" font-size="${isInt ? 20 : 15}" font-weight="${isInt ? 800 : 600}" fill="#1f1a14">${fmt(v, 1)}</text>`;
	}
	svg.innerHTML = `
		<defs><linearGradient id="gw" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#4fa39b" stop-opacity=".85"/><stop offset="1" stop-color="#0d3a3f" stop-opacity=".95"/></linearGradient></defs>
		<rect x="0" y="0" width="200" height="600" fill="#cfe1d6"/>
		<rect x="${X - 6}" y="${top - 12}" width="128" height="${bottom - top + 30}" rx="6" fill="#fff7e2" stroke="#1f1a14" stroke-width="3"/>
		<rect x="${X - 6}" y="${top - 12}" width="10" height="${bottom - top + 30}" fill="#e9a23b"/>
		${marks}
		<text x="${X + 118}" y="${top + 4}" font-size="14" text-anchor="end" font-weight="800" fill="#1e6b6f">m</text>`;
	const water = s('rect', { x: 0, width: 200, fill: 'url(#gw)' });
	const line = s('path', { fill: 'none', stroke: '#e6fffb', 'stroke-width': 3 });
	svg.appendChild(water);
	svg.appendChild(line);
	const set = (v: number) =>
	{
		const y = yOf(v);
		water.setAttribute('y', String(y));
		water.setAttribute('height', String(600 - y));
		line.setAttribute('d', `M0 ${y} q12 -5 25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0`);
	};
	set(level);
	return { el: h('div', { class: 'gauge' }, svg), set };
}

export function renderEscala(r: Runner): void
{
	r.lead('El limnímetro es una regla graduada clavada en el río. Las marcas largas con número están cada 0,5 m. Observa con la lupa dónde toca el agua.', true);
	let day = ESCALA.days[0];
	const gauge = staffGauge(REFERENCE[day], { min: ESCALA.min, max: ESCALA.max });
	// Lupa: clon ampliado del limnímetro centrado en la superficie
	const loupeSvgHolder = h('div', { class: 'loupe', 'aria-hidden': 'true' });
	const updateLoupe = () =>
	{
		const clone = gauge.el.querySelector('svg').cloneNode(true) as SVGSVGElement;
		const yOf = (v: number) => 560 - (v - ESCALA.min) / (ESCALA.max - ESCALA.min) * 540;
		const y = yOf(REFERENCE[day]);
		clone.setAttribute('viewBox', `40 ${y - 45} 110 90`);
		clone.querySelectorAll('linearGradient').forEach((g) => g.setAttribute('id', 'gw2'));
		clone.querySelectorAll('rect[fill="url(#gw)"]').forEach((g) => g.setAttribute('fill', 'url(#gw2)'));
		loupeSvgHolder.innerHTML = '';
		loupeSvgHolder.appendChild(clone);
	};
	const daySel = chips(ESCALA.days.map((d) => ({ id: String(d), label: DAYS[d] })), { label: 'Día observado' });
	daySel.set(String(day));
	daySel.onChange = (v) => { day = Number(v[0]); gauge.set(REFERENCE[day]); updateLoupe(); };
	updateLoupe();
	r.add(h('div', { class: 'two-col' },
		h('div', { class: 'gauge-wrap' }, gauge.el, h('div', { class: 'stack', style: { alignItems: 'center' } }, h('b', {}, 'Lupa'), loupeSvgHolder)),
		h('div', { class: 'stack' }, h('div', {}, h('b', {}, 'Día en el limnímetro: '), daySel.el), h('div', { id: 'escala-tasks' }))));
	const host = r.body.querySelector('#escala-tasks') as HTMLElement;

	const fDiv = numField({ unit: 'm', label: 'Valor de cada división pequeña' });
	const t0 = r.task({
		id: 'division',
		prompt: '¿Cuánto vale cada división pequeña de la regla?',
		body: h('div', { class: 'row' }, fDiv.el),
		check: () => checkNumber(fDiv.value(), ESCALA.division, { related: [{ value: 0.5, tag: 'magnitude' }, { value: 1, tag: 'magnitude' }] }),
		feedback: { magnitude: 'Cuenta cuántas divisiones pequeñas hay entre dos números consecutivos (por ejemplo, entre 2,0 y 2,5) y reparte esa distancia.' },
		answer: () => fDiv.value(),
		lock: () => fDiv.disable(),
		success: 'Entre 2,0 y 2,5 hay 5 divisiones: cada una vale 0,1 m (un decímetro).',
		hints: ['¿Qué distancia hay entre dos marcas con número? ¿Cuántas rayitas hay entre ellas?', 'Si 0,5 m se divide en partes iguales, cada parte vale 0,5 ÷ (número de partes).', 'Ejemplo distinto: si entre 10 y 20 cm hubiera 5 divisiones, cada una valdría 2 cm.'],
		devKey: '0,1 m',
	});
	host.appendChild(t0.el);
	ESCALA.days.forEach((d, k) =>
	{
		const f = numField({ unit: 'm', label: `Nivel del ${DAYS[d]}` });
		const t = r.task({
			id: 'lectura' + k,
			prompt: `Lee el nivel del ${DAYS[d].toLowerCase()} (elige ese día arriba).`,
			body: h('div', { class: 'row' }, f.el),
			check: () =>
			{
				const v = checkNumber(f.value(), ESCALA.values[k]);
				if (!v.ok && v.tag !== 'empty' && v.tag !== 'nan' && Math.abs(Number(f.value().replace(',', '.')) * 100 - ESCALA.values[k] * 100) < 1e-6) return { ok: false, tag: 'value' };
				return v;
			},
			feedback: { magnitude: 'Busca la marca con número más cercana por debajo del agua y cuenta las divisiones de 0,1 m hasta la superficie.', value: 'Escribe el valor en metros, no en centímetros.' },
			answer: () => f.value(),
			lock: () => f.disable(),
			success: `El agua toca la marca de ${fmt(ESCALA.values[k], 1)} m.`,
			hints: ['¿Cuál es la última marca con número que queda bajo el agua?', 'Desde esa marca, suma 0,1 m por cada división pequeña hasta la superficie.', 'Ejemplo distinto: si el agua pasa 4 divisiones por encima de 1,5, el nivel es 1,5 + 0,4 = 1,9 m.'],
			devKey: fmt(ESCALA.values[k], 1) + ' m',
		});
		host.appendChild(t.el);
	});
	r.restoreSolved();
}

/* ---------- Organización de registros ---------- */
export function renderOrganizacion(r: Runner): void
{
	r.lead('La tormenta mezcló las fichas de la semana. Ordénalas de lunes a domingo sin separar cada día de su nivel. Arrastra, usa las flechas o toca dos fichas para intercambiarlas.', true);
	const order = shuffle([0, 1, 2, 3, 4, 5, 6], seedFrom(r.ctx.profile.id + 'org'));
	if (order.every((v, i) => v === i)) order.reverse();
	const list = sortable(order.map((d) => ({ id: String(d), node: h('div', { class: 'row between', style: { width: '100%' } }, h('b', {}, DAYS[d]), h('span', { class: 'num' }, fmt(REFERENCE[d], 1) + ' m')) })), { label: 'Fichas de registros' });
	const preview = h('div', { class: 'tubes', style: { marginTop: '.5rem' } });
	const drawPreview = () =>
	{
		preview.innerHTML = '';
		for (const id of list.order()) preview.appendChild(levelTube(REFERENCE[Number(id)], DAYS_SHORT[Number(id)], { showValue: false }));
	};
	list.onChange = drawPreview;
	drawPreview();
	r.task({
		id: 'orden',
		prompt: 'Ordena cronológicamente los siete registros.',
		body: [list.el, h('div', { class: 'small muted' }, 'Vista previa de los niveles en el orden actual:'), preview],
		check: () => checkOrder(list.order(), ['0', '1', '2', '3', '4', '5', '6']),
		answer: () => list.order(),
		lock: () => list.disable(),
		success: 'Lunes 2,4 · martes 2,8 · miércoles 3,3 · jueves 3,0 · viernes 3,6 · sábado 3,2 · domingo 2,7 m. Ningún día se omitió ni se repitió.',
		hints: ['¿Con qué día empieza la semana en nuestros registros? ¿Cuál le sigue?', 'El orden cronológico sigue los días, no los valores: no ordenes de menor a mayor nivel.', 'Ejemplo distinto: enero, febrero, marzo… se ordenan por el calendario, no por la temperatura de cada mes.'],
		feedback: { order: 'Aún hay fichas fuera de lugar. Recuerda: el orden es por días de la semana, no por nivel.' },
		devKey: 'Lunes → Domingo',
	});
	r.restoreSolved();
}

/* ---------- Terminal de registros (información necesaria) ---------- */
export function renderInformacion(r: Runner): void
{
	r.lead('La terminal de la base solo acepta registros que se puedan interpretar. Decide qué información es necesaria y completa los siete registros a partir de la libreta de campo.', true);
	const fields = chips(INFO_FIELDS.map((f) => ({ id: f.id, label: f.label })), { multi: true, label: 'Campos del registro' });
	r.task({
		id: 'campos',
		prompt: '¿Qué información necesita cada registro para que la medición tenga sentido?',
		body: fields.el,
		check: () => checkExactSet(fields.values(), INFO_FIELDS.filter((f) => f.needed).map((f) => f.id), INFO_FIELDS.length),
		answer: () => fields.values(),
		lock: () => fields.disable(),
		success: 'Día (o momento), valor del nivel y unidad. Sin el día no sabemos cuándo se midió; sin la unidad, “3” podría ser metros o centímetros.',
		hints: ['Si alguien te dice solo “3,2”, ¿qué preguntas harías para entender esa medición?', 'Un dato útil responde: ¿cuándo?, ¿cuánto? y ¿en qué unidad? Lo demás no cambia la interpretación.', 'Ejemplo distinto: en una receta, “2” no sirve sin la unidad (tazas, gramos) y sin saber a qué ingrediente corresponde.'],
		feedback: { extra: 'Incluiste un campo que no cambia la interpretación de la medición.', incomplete: 'Falta un campo indispensable para interpretar la medición.' },
		devKey: 'Día, valor, unidad',
	});

	// Libreta de campo (en desorden y con distintos formatos)
	const notes = [
		'Mié.: 3,3', 'Lunes → 2,4', 'Viernes: 3,6', 'Dom.: 2,7', 'Martes → 2,8', 'Jue.: 3,0', 'Sáb.: 3,2',
	];
	const book = h('div', { class: 'evidence-text', style: { fontFamily: 'var(--font-title)', fontStyle: 'italic', columns: '2', background: '#fff8e6' } },
		h('b', {}, 'Libreta de campo (metros)'), h('br'), ...notes.map((n) => h('div', {}, '✎ ' + n)));
	const inputs = DAYS.map((d) => numField({ label: `Valor del ${d}` }));
	const unit = select([{ id: 'm', label: 'metros (m)' }, { id: 'cm', label: 'centímetros (cm)' }, { id: 'km', label: 'kilómetros (km)' }], 'Unidad de la columna de nivel');
	const table = h('table', { class: 'data compact' },
		h('thead', {}, h('tr', {}, h('th', {}, 'Día'), h('th', {}, 'x'), h('th', {}, 'Nivel'))),
		h('tbody', {}, ...DAYS.map((d, i) => h('tr', {}, h('td', {}, d), h('td', {}, String(i)), h('td', {}, inputs[i].el)))));
	r.task({
		id: 'registros',
		prompt: 'Completa la terminal con los siete registros y elige la unidad de la columna.',
		body: [h('div', { class: 'two-col' }, book, h('div', { class: 'stack' }, h('div', { class: 'row' }, h('b', {}, 'Unidad:'), unit.el), h('div', { class: 'table-scroll' }, table)))],
		check: (): Verdict =>
		{
			if (inputs.some((f) => !f.value().trim()) || !unit.value()) return { ok: false, tag: 'empty' };
			const bad = inputs.map((f, i) => checkNumber(f.value(), REFERENCE[i])).filter((v) => !v.ok).length;
			if (bad) return { ok: false, tag: 'value', detail: { bad } };
			if (unit.value() !== 'm') return { ok: false, tag: 'magnitude' };
			return { ok: true };
		},
		feedback: { value: 'Algún valor no coincide con la libreta. Busca cada día con cuidado: las notas están en desorden y con abreviaturas.', magnitude: 'Los valores están bien, pero revisa la unidad: ¿2,4 qué? La libreta indica la unidad en su título.' },
		answer: () => ({ values: inputs.map((f) => f.value()), unit: unit.value() }),
		lock: () => { inputs.forEach((f) => f.disable()); unit.disable(); },
		success: 'Registros completos: cada fila tiene día, valor y unidad (m).',
		hints: ['¿Qué abreviatura corresponde a cada día? (Mié., Jue., Sáb., Dom.)', 'Busca primero el lunes en la libreta y escribe su valor; luego sigue con el martes, y así hasta el domingo.', 'Ejemplo distinto: “Vie.: 1,9” se registraría como Viernes · 1,9 · m.'],
		devKey: REFERENCE.map((v) => fmt(v, 1)).join(' · ') + ' (m)',
	});
	r.restoreSolved();
	void classify; void choiceList;
}
