/** Torre de Calibración: cinco desafíos (acción inicial + comprobación de registro/interpretación). */
import { h } from '../core/dom';
import { REFERENCE, DAYS, intervalName } from '../data/series';
import { fmt } from '../data/mathcore';
import { DESAFIOS, INTERVALS } from '../data/keys';
import { checkChoice, checkNumber, all, Verdict } from '../data/check';
import { Runner } from './framework';
import { numField, chips, choiceList, select, levelTube, KIND_OPTIONS, dataTable } from '../ui/widgets';
import { Plot } from '../ui/plot';

const DAY_SELECT = DAYS.map((d, i) => ({ id: String(i), label: d }));

function tapPlot(label: string, mode: 'points' | 'segments'): Plot
{
	const plot = new Plot({ label });
	plot.series.ref = { values: REFERENCE, color: '#8a5a9e', labels: true };
	if (mode === 'points') plot.tapPoints = 'ref'; else plot.tapSegments = 'ref';
	plot.render();
	return plot;
}

function extremeChallenge(r: Runner, which: 'max' | 'min'): void
{
	const target = which === 'max' ? DESAFIOS.des1 : DESAFIOS.des2;
	const word = which === 'max' ? 'mayor' : 'menor';
	r.lead(which === 'max'
		? 'Calibra la alarma de creciente: necesita el día de mayor nivel y su altura exacta.'
		: 'Calibra la alarma de estiaje: necesita el día de menor nivel y su valor.', true);
	const plot = tapPlot('Gráfica de la semana: toca un punto', 'points');
	r.task({
		id: 'accion',
		prompt: `Acción: toca en la gráfica el punto de ${word} nivel.`,
		body: plot.el,
		check: (): Verdict => (plot.selectedDay === null ? { ok: false, tag: 'empty' } : checkChoice(plot.selectedDay, target.day)),
		feedback: { 'wrong-choice': `Ese punto no es el de ${word} nivel. Compara todos los puntos, no solo los vecinos.` },
		answer: () => plot.selectedDay,
		lock: () => { plot.tapPoints = null; plot.render(); },
		success: `El ${DAYS[target.day].toLowerCase()} es el punto ${which === 'max' ? 'más alto' : 'más bajo'} de la gráfica.`,
		hints: [`¿Qué punto queda ${which === 'max' ? 'más arriba' : 'más abajo'} en la gráfica?`, `Compara los siete valores: el ${which === 'max' ? 'máximo' : 'mínimo'} es ${which === 'max' ? 'mayor' : 'menor'} o igual que todos los demás.`, `Ejemplo distinto: en 1,2; 1,9; 1,4 el ${which === 'max' ? 'máximo es 1,9 (segundo día)' : 'mínimo es 1,2 (primer día)'}.`],
		devKey: DAYS[target.day],
	});
	const day = select(DAY_SELECT, 'Día');
	const f = numField({ unit: 'm', label: 'Nivel' });
	r.task({
		id: 'registro',
		prompt: `Registro: escribe el día y la altura exacta del ${which === 'max' ? 'máximo' : 'mínimo'}.`,
		body: h('div', { class: 'row' }, h('b', {}, 'Día:'), day.el, h('b', {}, 'Nivel:'), f.el),
		check: (): Verdict =>
		{
			if (!day.value() || !f.value().trim()) return { ok: false, tag: 'empty' };
			if (day.value() !== String(target.day)) return { ok: false, tag: 'day' };
			return checkNumber(f.value(), target.value, { related: which === 'max' ? [{ value: 0.6, tag: 'max-vs-increase' }] : [{ value: -0.5, tag: 'min-vs-decrease' }, { value: 0.5, tag: 'min-vs-decrease' }] });
		},
		answer: () => ({ day: day.value(), value: f.value() }),
		lock: () => { day.disable(); f.disable(); },
		success: `${DAYS[target.day]}, ${fmt(target.value, 1)} m. La solución necesita ambos datos: el día y el nivel.`,
		hints: ['¿Qué dos datos debe tener el registro?', 'El día viene del eje horizontal; la altura, del eje vertical (o de la etiqueta del punto).', 'Ejemplo distinto: “martes, 1,9 m” es un registro completo; “1,9” solo, no.'],
		devKey: `${DAYS[target.day]}, ${fmt(target.value, 1)} m`,
	});
	r.restoreSolved();
}

export function renderDes1(r: Runner): void { extremeChallenge(r, 'max'); }
export function renderDes2(r: Runner): void { extremeChallenge(r, 'min'); }

export function renderDes3(r: Runner): void
{
	r.lead('La compuerta se calibra con el intervalo de mayor incremento. Primero ubícalo; luego calcula su variación.', true);
	const plot = tapPlot('Gráfica de la semana: toca un tramo', 'segments');
	r.task({
		id: 'accion',
		prompt: 'Acción: toca en la gráfica el tramo con el mayor aumento.',
		body: plot.el,
		check: (): Verdict => (plot.selectedSegment === null ? { ok: false, tag: 'empty' } : checkChoice(plot.selectedSegment, DESAFIOS.des3.interval)),
		feedback: { 'wrong-choice': 'Ese tramo no es el de mayor aumento. Busca el segmento que sube con más inclinación (no el punto más alto).' },
		answer: () => plot.selectedSegment,
		lock: () => { plot.tapSegments = null; plot.render(); },
		success: `${intervalName(DESAFIOS.des3.interval)}: es el segmento que más sube.`,
		hints: ['¿Qué segmentos suben? ¿Cuál sube más?', 'El mayor incremento es la variación positiva más grande; no es el día de nivel máximo.', 'Ejemplo distinto: con cambios +0,1; +0,8; −0,2, el mayor incremento es el segundo tramo.'],
		devKey: intervalName(DESAFIOS.des3.interval),
	});
	const f = numField({ unit: 'm', label: 'Variación firmada', placeholder: '±0,0' });
	r.task({
		id: 'registro',
		prompt: 'Registro: calcula la variación firmada de ese tramo.',
		body: h('div', { class: 'row' }, f.el),
		check: () => checkNumber(f.value(), DESAFIOS.des3.change, { related: [{ value: 3.6, tag: 'max-vs-increase' }] }),
		answer: () => f.value(),
		lock: () => f.disable(),
		success: '3,6 − 3,0 = +0,6 m.',
		hints: ['¿Cuál es el valor final y cuál el inicial del tramo?', 'Variación = final − inicial, con su signo.', 'Ejemplo distinto: de 2,2 m a 2,9 m → +0,7 m.'],
		devKey: '+0,6 m',
	});
	r.restoreSolved();
}

export function renderDes4(r: Runner): void
{
	r.lead('El sensor del tramo sábado–domingo perdió sus datos. El sábado se puede leer en el limnímetro de respaldo y el domingo llegó en un registro corregido. Reconstruye el tramo.', true);
	const hidden = [5, 6];
	const corrected = h('div', { class: 'evidence-text', style: { background: '#fff3d6' } }, h('b', {}, 'Registro corregido · '), `Domingo: ${fmt(DESAFIOS.des4.sunday, 1)} m`);
	const fs = numField({ unit: 'm', label: 'Nivel del sábado' });
	const fd = numField({ unit: 'm', label: 'Nivel del domingo' });
	r.task({
		id: 'accion',
		prompt: 'Acción: completa los extremos del intervalo sábado–domingo.',
		body: [dataTable(REFERENCE, { transpose: true, compact: true, hideValues: hidden }), h('div', { class: 'gauge-pair' }, levelTube(DESAFIOS.des4.saturday, 'Limnímetro del sábado', { showValue: false }), corrected),
			h('div', { class: 'row' }, h('b', {}, 'Sábado:'), fs.el, h('b', {}, 'Domingo:'), fd.el)],
		check: () => all(checkNumber(fs.value(), DESAFIOS.des4.saturday), checkNumber(fd.value(), DESAFIOS.des4.sunday)),
		answer: () => ({ sat: fs.value(), sun: fd.value() }),
		lock: () => { fs.disable(); fd.disable(); },
		success: 'Sábado = 3,2 m (lectura del limnímetro) y domingo = 2,7 m (registro corregido).',
		hints: ['¿De dónde sale cada dato: del limnímetro o del registro corregido?', 'En el limnímetro, cada marca con número está cada 0,5 m; cuenta las divisiones hasta el agua.', 'Ejemplo distinto: si el agua llega 2 divisiones por encima de 2,5, el nivel es 2,7 m.'],
		devKey: 'Sábado 3,2 m; domingo 2,7 m',
	});
	const kind = chips(KIND_OPTIONS, { label: 'Tipo de cambio' });
	const fc = numField({ unit: 'm', label: 'Cambio firmado', placeholder: '±0,0' });
	const fm = numField({ unit: 'm', label: 'Magnitud de la disminución' });
	r.task({
		id: 'registro',
		prompt: 'Registro: clasifica el tramo, calcula el cambio y la magnitud de la disminución.',
		body: [kind.el, h('div', { class: 'row' }, h('b', {}, 'Cambio (final − inicial):'), fc.el), h('div', { class: 'row' }, h('b', {}, 'Magnitud:'), fm.el)],
		check: (): Verdict =>
		{
			if (!kind.value() || !fc.value().trim() || !fm.value().trim()) return { ok: false, tag: 'empty' };
			const vc = checkNumber(fc.value(), DESAFIOS.des4.change);
			const vm = checkNumber(fm.value(), DESAFIOS.des4.magnitude);
			if (!vm.ok && vm.tag === 'sign') return { ok: false, tag: 'magnitude-vs-signed' };
			return all(checkChoice(kind.value(), DESAFIOS.des4.kind), vc, vm);
		},
		feedback: { sign: 'El cambio firmado debe mostrar si el nivel subió o bajó. ¿El domingo es mayor o menor que el sábado?', 'magnitude-vs-signed': 'La magnitud es el tamaño del cambio, sin signo.' },
		answer: () => ({ kind: kind.value(), change: fc.value(), magnitude: fm.value() }),
		lock: () => { kind.disable(); fc.disable(); fm.disable(); },
		success: 'Disminución: 2,7 − 3,2 = −0,5 m. La magnitud de la disminución es 0,5 m (sin signo).',
		hints: ['¿El nivel subió o bajó del sábado al domingo?', 'El cambio firmado lleva signo (−0,…); la magnitud es su valor absoluto.', 'Ejemplo distinto: de 1,8 m a 1,1 m el cambio es −0,7 m y la magnitud de la disminución es 0,7 m.'],
		devKey: 'Disminución, −0,5 m, magnitud 0,5 m',
	});
	r.restoreSolved();
	void INTERVALS;
}

export function renderDes5(r: Runner): void
{
	r.lead('La regla de calibración necesita los extremos de la semana y su diferencia. Después, interpreta qué significa ese número.', true);
	r.add(dataTable(REFERENCE, { transpose: true }));
	const fmax = numField({ unit: 'm', label: 'Máximo' });
	const fmin = numField({ unit: 'm', label: 'Mínimo' });
	r.task({
		id: 'extremos',
		prompt: 'Identifica por separado el máximo y el mínimo.',
		body: h('div', { class: 'row' }, h('b', {}, 'Máximo:'), fmax.el, h('b', {}, 'Mínimo:'), fmin.el),
		check: () => all(checkNumber(fmax.value(), DESAFIOS.des5.max, { related: [{ value: 0.6, tag: 'max-vs-increase' }] }), checkNumber(fmin.value(), DESAFIOS.des5.min, { related: [{ value: -0.5, tag: 'min-vs-decrease' }] })),
		answer: () => ({ max: fmax.value(), min: fmin.value() }),
		lock: () => { fmax.disable(); fmin.disable(); },
		success: 'Máximo 3,6 m (viernes) y mínimo 2,4 m (lunes).',
		hints: ['¿Cuál es el valor más alto de la tabla? ¿Y el más bajo?', 'Máximo y mínimo son niveles, no variaciones entre días.', 'Ejemplo distinto: en 1,3; 2,1; 1,7 el máximo es 2,1 y el mínimo 1,3.'],
		devKey: 'Máx 3,6 m · Mín 2,4 m',
	});
	const fr = numField({ unit: 'm', label: 'Rango' });
	r.task({
		id: 'rango',
		prompt: 'Calcula el rango (diferencia entre máximo y mínimo).',
		body: h('div', { class: 'row' }, fr.el),
		check: () => checkNumber(fr.value(), DESAFIOS.des5.range, { related: [{ value: 0.3, tag: 'range-vs-net' }] }),
		answer: () => fr.value(),
		lock: () => fr.disable(),
		success: '3,6 − 2,4 = 1,2 m.',
		hints: ['¿Qué dos valores se restan para obtener el rango?', 'Rango = máximo − mínimo (no domingo − lunes).', 'Ejemplo distinto: si el máximo es 2,1 y el mínimo 1,3, el rango es 0,8.'],
		devKey: '1,2 m',
	});
	const meaning = choiceList([
		{ id: 'supera', text: 'El nivel más alto de la semana supera al más bajo en 1,2 m.' },
		{ id: 'subio', text: 'El río subió 1,2 m durante toda la semana.' },
		{ id: 'promedio', text: 'El nivel promedio de la semana fue 1,2 m.' },
	], { label: 'Interpretación del rango' });
	r.task({
		id: 'interpretacion',
		prompt: '¿Qué significa ese rango?',
		body: meaning.el,
		check: () => checkChoice(meaning.value(), DESAFIOS.des5.meaning),
		feedback: { 'wrong-choice': 'Revisa: el rango compara el máximo con el mínimo; no es el cambio neto (domingo − lunes) ni un promedio.' },
		answer: () => meaning.value(),
		lock: () => meaning.disable(),
		success: 'El rango mide la distancia entre los extremos. No indica cuánto subió el río en la semana (cambio neto +0,3 m) ni su promedio.',
		hints: ['¿Qué dos valores intervienen en el rango? ¿Son el primer y último día?', 'Rango ≠ cambio neto: el cambio neto compara domingo y lunes; el rango compara el máximo y el mínimo.', 'Ejemplo distinto: si las temperaturas de un día van de 18 °C a 30 °C, el rango 12 °C no dice que “subió 12 °C” al final del día.'],
		devKey: 'El más alto supera al más bajo en 1,2 m',
	});
	r.restoreSolved();
}
