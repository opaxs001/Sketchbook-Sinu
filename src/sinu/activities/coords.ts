/** Muelle de las Coordenadas: ejes y unidades; construcción de la gráfica. */
import { h, btn } from '../core/dom';
import { REFERENCE, DAYS } from '../data/series';
import { fmt } from '../data/mathcore';
import { checkPoint, checkChoice, all, Verdict } from '../data/check';
import { Runner } from './framework';
import { select, choiceList } from '../ui/widgets';
import { Plot, pointPad } from '../ui/plot';

const AXIS_OPTIONS = [
	{ id: 'tiempo', label: 'Tiempo (días)' },
	{ id: 'nivel', label: 'Nivel del agua (m)' },
	{ id: 'caudal', label: 'Velocidad de la lancha (km/h)' },
];

export function renderEjes(r: Runner): void
{
	r.lead('En el muelle hay un tablero cuadriculado. Antes de ubicar datos, cada eje necesita una magnitud y una unidad.', true);
	const xs = select(AXIS_OPTIONS, 'Magnitud del eje horizontal');
	const ys = select(AXIS_OPTIONS, 'Magnitud del eje vertical');
	const preview = new Plot({ label: 'Tablero de ejes', xTitle: '¿?', yTitle: '¿?', dayLabels: false });
	const upd = () =>
	{
		preview.o.xTitle = xs.value() ? AXIS_OPTIONS.find((o) => o.id === xs.value()).label : '¿?';
		preview.o.yTitle = ys.value() ? AXIS_OPTIONS.find((o) => o.id === ys.value()).label : '¿?';
		preview.render();
	};
	xs.el.addEventListener('change', upd);
	ys.el.addEventListener('change', upd);
	r.task({
		id: 'ejes',
		prompt: 'Asigna a cada eje su magnitud y unidad.',
		body: [h('div', { class: 'row' }, h('b', {}, 'Eje horizontal (X):'), xs.el), h('div', { class: 'row' }, h('b', {}, 'Eje vertical (Y):'), ys.el), preview.el],
		check: (): Verdict =>
		{
			if (!xs.value() || !ys.value()) return { ok: false, tag: 'empty' };
			if (xs.value() === 'nivel' && ys.value() === 'tiempo') return { ok: false, tag: 'swapped' };
			return all(checkChoice(xs.value(), 'tiempo'), checkChoice(ys.value(), 'nivel'));
		},
		feedback: { 'wrong-choice': 'Alguna magnitud no corresponde a los registros del río. ¿Qué se midió y cada cuánto?', swapped: 'Están intercambiados: el tiempo avanza hacia la derecha y la altura del agua se mide hacia arriba.' },
		answer: () => ({ x: xs.value(), y: ys.value() }),
		lock: () => { xs.disable(); ys.disable(); },
		success: 'Eje X: tiempo en días. Eje Y: nivel del agua en metros. La velocidad de la lancha no forma parte de los registros.',
		hints: ['¿Qué dos magnitudes aparecen en cada registro de la semana?', 'Por convención, la variable que avanza (el tiempo) va en el eje horizontal y la que se mide (el nivel) en el vertical.', 'Ejemplo distinto: en una gráfica de la estatura de un niño por año, los años van en X y la estatura (cm) en Y.'],
		devKey: 'X: tiempo (días) · Y: nivel (m)',
	});

	const plot = new Plot({ label: 'Plano para ubicar el miércoles' });
	plot.enablePlacing(false);
	r.task({
		id: 'punto',
		prompt: 'Ubica el registro del miércoles: 3,3 m (lunes es x = 0).',
		body: [plot.el, pointPad(plot, { multi: false })],
		check: () =>
		{
			const k = Object.keys(plot.placed);
			return checkPoint(k.length ? { x: Number(k[0]), y: plot.placed[Number(k[0])] } : null, { x: 2, y: 3.3 });
		},
		answer: () => Object.assign({}, plot.placed),
		lock: () => plot.disablePlacing(),
		success: 'El miércoles es x = 2 (lunes 0, martes 1, miércoles 2). El punto es (2; 3,3), también escrito (miércoles; 3,3 m).',
		hints: ['Si el lunes es x = 0, ¿qué número le corresponde al miércoles?', 'Primero avanza por el eje horizontal hasta el día; luego sube hasta la altura en metros.', 'Ejemplo distinto: el sábado con 1,8 m sería el punto (5; 1,8).'],
		devKey: '(2; 3,3)',
	});
	r.restoreSolved();
}

export function renderGrafica(r: Runner): void
{
	r.lead('Construye la gráfica de la semana: coloca los siete registros (toca el plano en el día y la altura) y luego únelos con segmentos.', true);
	const plot = new Plot({ label: 'Gráfica a construir' });
	plot.enablePlacing(true);
	const counter = h('span', { class: 'small muted' });
	const tableEl = h('table', { class: 'data compact' },
		h('thead', {}, h('tr', {}, h('th', {}, 'Día'), h('th', {}, 'x'), h('th', {}, 'Nivel (m)'))),
		h('tbody', {}, ...REFERENCE.map((v, i) => h('tr', {}, h('td', {}, DAYS[i]), h('td', {}, String(i)), h('td', { class: 'num' }, fmt(v, 1))))));
	const updCount = () => { counter.textContent = `${Object.keys(plot.placed).length} de 7 puntos colocados`; };
	plot.onPlace = () => { plot.placedRing = []; updCount(); };
	updCount();
	const clearBtn = btn('Borrar puntos', () => { plot.placed = {}; plot.placedRing = []; plot.render(); updCount(); }, 'btn small');
	let segmentsOn = false;
	const pts = r.task({
		id: 'puntos',
		prompt: 'Coloca los siete pares ordenados (día; nivel).',
		body: [h('div', { class: 'two-col' }, h('div', {}, plot.el, pointPad(plot, { multi: true, onPlace: () => updCount() })), h('div', { class: 'stack' }, tableEl, h('div', { class: 'row' }, counter, clearBtn)))],
		check: (): Verdict =>
		{
			const days = Object.keys(plot.placed).map(Number);
			if (days.length < 7) return { ok: false, tag: 'incomplete', detail: { missing: 7 - days.length } };
			const wrong = REFERENCE.map((v, i) => checkPoint({ x: i, y: plot.placed[i] }, { x: i, y: v }).ok ? -1 : i).filter((i) => i >= 0);
			if (wrong.length) { plot.placedRing = wrong; plot.render(); return { ok: false, tag: 'y-coord', detail: { wrong: wrong.length } }; }
			return { ok: true };
		},
		feedback: { incomplete: 'Faltan puntos: cada día de la semana necesita su registro.', 'y-coord': 'Los puntos marcados con un anillo no coinciden con la tabla. Revisa su altura.' },
		answer: () => Object.assign({}, plot.placed),
		lock: () => { plot.disablePlacing(); clearBtn.disabled = true; },
		success: '(0; 2,4), (1; 2,8), (2; 3,3), (3; 3,0), (4; 3,6), (5; 3,2), (6; 2,7). Ambas coordenadas coinciden.',
		hints: ['¿Cuántos puntos debe tener la gráfica y qué día corresponde a cada valor de x?', 'Cada punto tiene dos coordenadas: x (día, de 0 a 6) e y (nivel en metros). Verifica ambas con la tabla.', 'Ejemplo distinto: con los datos 1,0; 1,4; 1,2 los puntos serían (0; 1,0), (1; 1,4) y (2; 1,2).'],
		devKey: REFERENCE.map((v, i) => `(${i}; ${fmt(v, 1)})`).join(' '),
		onSolved: () =>
		{
			plot.series.unidos = { values: REFERENCE, color: '#1e6b6f', points: false, segments: false };
			plot.render();
		},
	});
	void pts;
	const join = btn('Unir con segmentos', () =>
	{
		segmentsOn = !segmentsOn;
		plot.series.unidos = { values: Object.keys(plot.placed).length === 7 ? REFERENCE.map((_, i) => plot.placed[i]) : REFERENCE, color: '#1e6b6f', points: false, segments: segmentsOn };
		plot.render();
	}, 'btn');
	const why = choiceList([
		{ id: 'estimacion', text: 'Unen registros consecutivos; los puntos intermedios del segmento son estimaciones, no nuevas mediciones.' },
		{ id: 'horas', text: 'Representan mediciones tomadas cada hora entre un día y el siguiente.' },
		{ id: 'extremo', text: 'Muestran que entre dos registros el río pudo alcanzar un nuevo máximo que sí fue medido.' },
	], { label: 'Significado de los segmentos' });
	r.task({
		id: 'segmentos',
		prompt: 'Une los puntos en orden. ¿Qué representan los segmentos?',
		body: [h('div', { class: 'row' }, join, h('span', { class: 'small muted' }, 'Une solo puntos consecutivos: del lunes al martes, del martes al miércoles…')), why.el],
		check: () => all(checkChoice(why.value(), 'estimacion')),
		answer: () => why.value(),
		lock: () => why.disable(),
		success: 'Los segmentos solo conectan registros consecutivos. No agregan mediciones ni extremos: entre dos días no sabemos con certeza qué pasó.',
		hints: ['¿Cuántas veces al día se midió el nivel en estos registros?', 'Entre dos registros solo hay interpolaciones: el segmento ayuda a ver la tendencia, pero no inventa datos.', 'Ejemplo distinto: si mides tu estatura cada cumpleaños, la línea entre dos años no significa que te midieron cada mes.'],
		devKey: 'Unen registros consecutivos; intermedios = estimaciones',
	});
	r.restoreSolved();
}
