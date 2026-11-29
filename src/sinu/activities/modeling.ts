/**
 * Observatorio de Modelos (profundización opcional): cinco niveles con el ciclo
 * Predecir → Observar → Explicar → Aplicar. 5 predicciones, 5 contrastes,
 * 5 explicaciones y 17 tareas de aplicación. Resultados registrados por separado.
 */
import { h, btn, icon, clear } from '../core/dom';
import { REFERENCE, DAYS, DAYS_SHORT, intervalName, MODEL_EXAMPLES } from '../data/series';
import {
	fmt, Model, evalModel, modelTable, modelMeanRate, derivative, vertexX, modelErrors, formatModel,
	valueAt, isMeasuredDay, meanRate, round, EPS,
} from '../data/mathcore';
import { MOD5_INFO, MOD5_SITUATIONS, QUADRATIC_EXAMPLE } from '../data/keys';
import { checkChoice, checkNumber, checkAtLeast, checkText, all, Verdict } from '../data/check';
import { recordAttempt, getAct, logEvent } from '../game/progress';
import { Runner, Hints } from './framework';
import { chips, choiceList, paramSliders, statChip, select, numField, INTERVAL_OPTIONS } from '../ui/widgets';
import { Plot } from '../ui/plot';

type LabMode = 'model' | 'series' | 'fit';

interface ModelLab { el: HTMLElement; get(): Model; set(m: Model): void; onInteract: () => void; }

function modelLab(mode: LabMode, initial: Model, locked: string[]): ModelLab
{
	const sliders = paramSliders(initial, { locked });
	const plot = new Plot({ label: 'Gráfica del modelo', yMin: mode === 'fit' ? 1.5 : 0, yMax: mode === 'fit' ? 4.5 : 5, yMinor: mode === 'fit' ? 0.1 : 0.25, height: 340 });
	const formula = h('div', { class: 'formula', 'aria-live': 'polite' });
	const info = h('div', { class: 'stat-chips' });
	const tableHolder = h('div', { class: 'table-scroll' });
	let A = 2, B = 4;
	let tx = 3;
	let sx = 1.5;
	const aSel = chips([0, 1, 2, 3, 4, 5, 6].map((d) => ({ id: String(d), label: 'A=' + d })), { label: 'Marca A' });
	const bSel = chips([0, 1, 2, 3, 4, 5, 6].map((d) => ({ id: String(d), label: 'B=' + d })), { label: 'Marca B' });
	aSel.set(String(A)); bSel.set(String(B));
	const xSlider = h('input', { type: 'range', min: '0', max: '6', step: '0.1', 'aria-label': mode === 'series' ? 'Día consultado' : 'Punto de la tangente', style: { width: '100%', accentColor: '#3b5f9e' } }) as HTMLInputElement;
	xSlider.value = String(mode === 'series' ? sx : tx);
	const api: ModelLab = { el: null, get: () => sliders.get(), set: (m) => { sliders.set(m); draw(); }, onInteract: null };
	const touched = () => { if (api.onInteract) api.onInteract(); };

	const draw = () =>
	{
		const m = sliders.get();
		const mt = (x: number) => evalModel(m, x);
		clear(info);
		clear(tableHolder);
		plot.curves = {};
		plot.series = {};
		plot.extraPoints = [];
		plot.tangent = null;
		plot.markers = [{ x: A, label: 'A', color: '#1e6b6f' }, { x: B, label: 'B', color: '#b4442f' }];
		if (mode === 'series')
		{
			formula.textContent = 'Serie de referencia (representación por tramos)';
			plot.series.ref = { values: REFERENCE, color: '#1e6b6f', labels: true };
			const y = valueAt(REFERENCE, sx);
			const measured = isMeasuredDay(sx);
			plot.extraPoints = [{ x: sx, y, color: measured ? '#1e6b6f' : '#e9a23b', r: 8, label: `(${fmt(sx, 1)}; ${fmt(y, 2)})` }];
			info.appendChild(statChip('Día', fmt(sx, 1)));
			info.appendChild(statChip(measured ? 'Valor registrado:' : 'Valor estimado (interpolación):', fmt(y, 2) + ' m', measured ? '' : 'flat'));
			const r = A === B ? null : meanRate(REFERENCE, Math.min(A, B), Math.max(A, B));
			info.appendChild(statChip('Tasa media A→B:', r === null ? 'no definida (A = B)' : fmt(r, 2, true) + ' m/día'));
			plot.triangle = A === B ? null : { x0: Math.min(A, B), x1: Math.max(A, B), y0: REFERENCE[Math.min(A, B)], y1: REFERENCE[Math.max(A, B)] };
		}
		else
		{
			formula.textContent = formatModel(m, 2);
			plot.curves.m = { fn: mt, color: '#3b5f9e' };
			const tbl = modelTable(m);
			if (mode === 'fit')
			{
				plot.series.data = { values: REFERENCE, color: '#b4442f', segments: false, labels: false };
				const er = modelErrors(m, REFERENCE);
				info.appendChild(statChip('EAM:', fmt(er.mae, 4) + ' m'));
				info.appendChild(statChip('Error máximo:', fmt(er.maxAbs, 3) + ' m'));
				tableHolder.appendChild(h('table', { class: 'data compact' },
					h('thead', {}, h('tr', {}, h('th', {}, 'x'), ...DAYS_SHORT.map((d, i) => h('th', {}, `${i}`)))),
					h('tbody', {},
						h('tr', {}, h('th', {}, 'Dato (m)'), ...REFERENCE.map((v) => h('td', { class: 'num' }, fmt(v, 1)))),
						h('tr', {}, h('th', {}, 'Modelo'), ...tbl.map((v) => h('td', { class: 'num' }, fmt(v, 2)))),
						h('tr', {}, h('th', {}, 'Error (modelo − dato)'), ...er.errors.map((e) => h('td', { class: 'num ' + (e > EPS ? 'up' : e < -EPS ? 'down' : '') }, fmt(e, 2, true)))))));
				info.appendChild(h('span', { class: 'small muted' }, 'Error positivo: el modelo sobreestima; negativo: subestima.'));
			}
			else
			{
				plot.series.tbl = { values: tbl, color: '#3b5f9e', segments: false, radius: 5 };
				const rates = [0, 1, 2, 3, 4, 5].map((i) => round(tbl[i + 1] - tbl[i], 4));
				tableHolder.appendChild(h('table', { class: 'data compact' },
					h('thead', {}, h('tr', {}, h('th', {}, 'x'), ...[0, 1, 2, 3, 4, 5, 6].map((i) => h('th', {}, String(i))))),
					h('tbody', {},
						h('tr', {}, h('th', {}, 'h(x) (m)'), ...tbl.map((v) => h('td', { class: 'num' }, fmt(v, 2)))),
						h('tr', {}, h('th', {}, 'Tasa al día siguiente'), ...rates.map((v) => h('td', { class: 'num' }, fmt(v, 2, true))), h('td', {}, '—')))));
				const r = modelMeanRate(m, A, B);
				info.appendChild(statChip(`h(A) = h(${A}):`, fmt(mt(A), 2) + ' m'));
				info.appendChild(statChip(`h(B) = h(${B}):`, fmt(mt(B), 2) + ' m'));
				info.appendChild(statChip('Tasa media A→B:', r === null ? 'no definida (A = B)' : fmt(r, 2, true) + ' m/día'));
				plot.triangle = A === B ? null : { x0: Math.min(A, B), x1: Math.max(A, B), y0: mt(Math.min(A, B)), y1: mt(Math.max(A, B)) };
				const v = vertexX(m);
				if (Math.abs(m.a) > EPS)
				{
					info.appendChild(statChip('Vértice x = −b/(2a):', fmt(v, 2)));
					if (v >= 0 && v <= 6) plot.extraPoints.push({ x: v, y: mt(v), color: '#8a5a9e', r: 7, label: 'V' });
					info.appendChild(statChip('Concavidad:', m.a > 0 ? 'hacia arriba (a > 0)' : 'hacia abajo (a < 0)'));
				}
				else info.appendChild(h('span', { class: 'small muted' }, 'a = 0: no hay vértice parabólico ni eje de simetría de ese tipo.'));
				plot.tangent = { x: tx, y: mt(tx), slope: derivative(m, tx) };
				info.appendChild(statChip(`Pendiente instantánea h′(${fmt(tx, 1)}) = 2ax + b:`, fmt(derivative(m, tx), 2, true) + ' m/día'));
			}
		}
		plot.render();
	};
	sliders.onChange = () => { draw(); touched(); };
	aSel.onChange = (v) => { A = Number(v[0]); draw(); touched(); };
	bSel.onChange = (v) => { B = Number(v[0]); draw(); touched(); };
	xSlider.addEventListener('input', () => { if (mode === 'series') sx = parseFloat(xSlider.value); else tx = parseFloat(xSlider.value); draw(); touched(); });
	const presets = mode === 'fit' ? h('div', { class: 'row' },
		h('span', { class: 'small muted' }, 'Modelos de ejemplo:'),
		btn('Recta', () => { sliders.set(MODEL_EXAMPLES.fitLine); draw(); touched(); }, 'btn small'),
		btn('Parábola', () => { sliders.set(MODEL_EXAMPLES.fitParabola); draw(); touched(); }, 'btn small'),
		btn('Constante 3', () => { sliders.set({ a: 0, b: 0, c: 3 }); draw(); touched(); }, 'btn small')) : null;
	api.el = h('div', { class: 'stack' },
		mode === 'series' ? null : h('div', { class: 'two-col' }, h('div', { class: 'stack' }, formula, sliders.el, presets), plot.el),
		mode === 'series' ? h('div', { class: 'stack' }, formula, plot.el) : null,
		mode === 'fit' ? null : h('div', { class: 'row' }, h('b', {}, mode === 'series' ? 'Consultar día:' : 'Tangente en x:'), xSlider),
		mode === 'fit' ? null : h('div', { class: 'stack' }, aSel.el, bSel.el),
		info, tableHolder);
	draw();
	return api;
}

interface AppDef
{
	id: string;
	prompt: string;
	build: (lab: ModelLab) => { body: Node[], check: () => Verdict, answer: () => any, lock: () => void };
	success: string;
	hints: Hints;
	devKey: string;
	feedback?: any;
}

interface LevelDef
{
	id: string;
	mode: LabMode;
	initial: Model;
	locked: string[];
	predict: { q: string, options: { id: string, text: string }[], correct: string, reveal: string };
	observe: string;
	explain: string;
	apps: AppDef[];
	reflection?: boolean;
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.001;
const modelIs = (target: Model) => (lab: ModelLab) => ({
	body: [h('p', { class: 'small muted' }, 'Usa los controles de a, b y c de arriba.')],
	check: (): Verdict =>
	{
		const m = lab.get();
		return near(m.a, target.a) && near(m.b, target.b) && near(m.c, target.c) ? { ok: true } : { ok: false, tag: 'magnitude' as const };
	},
	answer: () => lab.get(),
	lock: () => undefined,
});
const numApp = (expected: number, unit: string, related: any[] = []) => () =>
{
	const f = numField({ unit, label: 'Respuesta' });
	return { body: [h('div', { class: 'row' }, f.el)], check: () => checkNumber(f.value(), expected, { related }), answer: () => f.value(), lock: () => f.disable() };
};

const LEVELS: LevelDef[] = [
	{
		id: 'mod1', mode: 'model', initial: MODEL_EXAMPLES.constant, locked: ['a', 'b'],
		predict: {
			q: 'Para h(x) = 2,50 m entre los días 0 y 6, ¿cuánto vale la tasa media entre dos días distintos?',
			options: [{ id: 'cero', text: '0 m/día' }, { id: 'altura', text: '2,50 m/día' }, { id: 'depende', text: 'Depende de los días elegidos' }],
			correct: 'cero', reveal: 'La tasa es 0 m/día: 2,50 m es la altura, no la tasa. Si la altura no cambia, el cambio por día es cero.',
		},
		observe: 'Cambia c en h(x) = c. Compara la tabla, la gráfica y los valores en A y B.',
		explain: '¿Por qué la tasa siempre es cero aunque la altura sea grande?',
		apps: [
			{ id: 'a1', prompt: 'Construye el modelo h(x) = 3,20 (a = b = 0).', build: modelIs({ a: 0, b: 0, c: 3.2 }), success: 'h(x) = 3,20: una recta horizontal a 3,20 m.', hints: ['¿Qué parámetro fija la altura en una función constante?', 'En h(x) = c, el valor de c es la altura en todos los días.', 'Ejemplo distinto: h(x) = 1,80 es una recta horizontal a 1,80 m.'], devKey: 'a = 0, b = 0, c = 3,20' },
			{ id: 'a2', prompt: 'Para h(x) = 3,20, calcula la tasa media entre el día 2 y el día 6.', build: numApp(0, 'm/día', [{ value: 3.2, tag: 'height-vs-rate' }]), success: '(3,20 − 3,20) ÷ 4 = 0 m/día.', hints: ['¿Cambia el valor entre A = 2 y B = 6?', 'Tasa = (h(6) − h(2)) ÷ (6 − 2).', 'Ejemplo distinto: h(x) = 1,80 tiene tasa 0 entre los días 1 y 4.'], devKey: '0 m/día' },
		],
	},
	{
		id: 'mod2', mode: 'model', initial: MODEL_EXAMPLES.affine, locked: ['a'],
		predict: {
			q: 'En h(x) = 0,30x + 2,00, ¿qué representa 0,30?',
			options: [{ id: 'pendiente', text: 'El aumento de 0,30 m por día' }, { id: 'inicial', text: 'La altura inicial, 0,30 m' }, { id: 'final', text: 'La altura del domingo' }],
			correct: 'pendiente', reveal: '0,30 es la pendiente: el nivel aumenta 0,30 m por día. 2,00 m es la altura inicial (valor en x = 0).',
		},
		observe: 'Varía la pendiente b y la altura inicial c. Observa los efectos en los valores, la fórmula y la gráfica.',
		explain: '¿Qué cambia al modificar b? ¿Y al modificar c?',
		apps: [
			{ id: 'a1', prompt: 'Altura inicial 1,50 m y aumento de 0,40 m/día: construye el modelo.', build: modelIs({ a: 0, b: 0.4, c: 1.5 }), success: 'h(x) = 0,40x + 1,50.', hints: ['¿Qué número multiplica a x y cuál es el valor en x = 0?', 'b es el cambio por día; c es la altura en x = 0.', 'Ejemplo distinto: g(x) = 0,50x + 1,00 empieza en 1,00 m y sube 0,50 m por día.'], devKey: 'b = 0,40, c = 1,50' },
			{ id: 'a2', prompt: 'Inicio en 4,20 m y disminución de 0,30 m/día: construye el modelo.', build: modelIs({ a: 0, b: -0.3, c: 4.2 }), success: 'h(x) = −0,30x + 4,20.', hints: ['Si el nivel disminuye, ¿qué signo tiene la pendiente?', 'Una disminución por día se escribe con b negativo.', 'Ejemplo distinto: empieza en 3,00 m y baja 0,20 m/día → h(x) = −0,20x + 3,00.'], devKey: 'b = −0,30, c = 4,20' },
			{ id: 'a3', prompt: 'En h(x) = 0,30x + 2,00, ¿en qué día x el nivel llega a 3,50 m?', build: numApp(5, 'día', [{ value: 1.5, tag: 'magnitude' }]), success: '0,30x + 2,00 = 3,50 → 0,30x = 1,50 → x = 5.', hints: ['¿Cuánto debe subir desde la altura inicial hasta 3,50 m?', 'Resuelve 0,30x + 2,00 = 3,50: resta 2,00 y divide entre 0,30.', 'Ejemplo distinto: g(x) = 0,50x + 1,00 alcanza 3,00 m en x = 4.'], devKey: 'x = 5' },
		],
	},
	{
		id: 'mod3', mode: 'series', initial: MODEL_EXAMPLES.constant, locked: [],
		predict: {
			q: 'Entre el martes (2,8 m) y el miércoles (3,3 m), ¿qué es 3,05 m en el día 1,5?',
			options: [{ id: 'interp', text: 'Una interpolación lineal: una estimación, no un registro medido.' }, { id: 'medicion', text: 'Una medición tomada el martes por la noche.' }, { id: 'max', text: 'El máximo de la semana.' }],
			correct: 'interp', reveal: 'Es una interpolación lineal: una estimación en el tramo, no un registro medido. Solo los días enteros tienen registros.',
		},
		observe: 'Explora la serie: consulta días enteros e intermedios y compara tasas entre A y B.',
		explain: '¿Qué indica y qué NO indica la tasa de un tramo?',
		apps: [
			{
				id: 'a1', prompt: '¿Qué tramo de un día tuvo el mayor aumento y cuál fue su tasa?',
				build: () =>
				{
					const iv = chips(INTERVAL_OPTIONS, { label: 'Tramo' });
					const f = numField({ unit: 'm/día', label: 'Tasa' });
					return { body: [iv.el, h('div', { class: 'row' }, h('b', {}, 'Tasa:'), f.el)], check: () => (!iv.value() || !f.value().trim() ? { ok: false, tag: 'empty' } : all(checkChoice(iv.value(), '3'), checkNumber(f.value(), 0.6))), answer: () => ({ iv: iv.value(), rate: f.value() }), lock: () => { iv.disable(); f.disable(); } };
				},
				success: 'Jueves–viernes: +0,60 m/día.', hints: ['En tramos de un día, ¿la tasa coincide con la variación?', 'Compara las seis tasas de un día; busca la mayor positiva.', 'Ejemplo distinto: con tasas +0,1; +0,4; −0,2, el mayor aumento es +0,4 m/día.'], devKey: 'Jueves–viernes, +0,60 m/día',
			},
			{ id: 'a2', prompt: 'Calcula la tasa media del día 0 al día 6.', build: numApp(0.05, 'm/día', [{ value: 0.3, tag: 'change-vs-rate' }]), success: '(2,7 − 2,4) ÷ 6 = +0,05 m/día.', hints: ['¿Cuál es el cambio total y cuántos días transcurren?', 'Tasa media = (h(6) − h(0)) ÷ 6.', 'Ejemplo distinto: de 1,0 m a 1,6 m en 6 días → +0,10 m/día.'], devKey: '+0,05 m/día' },
			{
				id: 'a3', prompt: 'Interpola el nivel en el día 3,5 (entre 3,0 y 3,6 m) e indica qué tipo de valor es.',
				build: () =>
				{
					const f = numField({ unit: 'm', label: 'Nivel estimado' });
					const kind = chips([{ id: 'estimacion', label: 'Estimación' }, { id: 'medicion', label: 'Medición registrada' }], { label: 'Tipo de valor' });
					return { body: [h('div', { class: 'row' }, f.el), kind.el], check: () => (!kind.value() || !f.value().trim() ? { ok: false, tag: 'empty' } : all(checkNumber(f.value(), 3.3), checkChoice(kind.value(), 'estimacion'))), answer: () => ({ v: f.value(), k: kind.value() }), lock: () => { f.disable(); kind.disable(); } };
				},
				success: '3,0 + (3,6 − 3,0) × 0,5 = 3,30 m: una estimación, no un registro.', hints: ['¿Qué fracción del tramo jueves–viernes es el día 3,5?', 'En la mitad del tramo, el valor interpolado es el punto medio de los dos registros.', 'Ejemplo distinto: si los días 2 y 3 valen 1,0 y 2,0 m, el día 2,5 se estima en 1,5 m (no medido).'], devKey: '3,30 m, estimación',
			},
		],
	},
	{
		id: 'mod4', mode: 'model', initial: QUADRATIC_EXAMPLE, locked: [],
		predict: {
			q: 'En h(x) = −0,10x² + 0,60x + 2,00, ¿cómo cambian las tasas de un día al siguiente?',
			options: [{ id: 'decrecen', text: 'Decrecen 0,20 m/día de un intervalo al siguiente y pasan de positivas a negativas.' }, { id: 'iguales', text: 'Son todas iguales, como en una recta.' }, { id: 'crecen', text: 'Crecen siempre.' }],
			correct: 'decrecen', reveal: 'Las tasas +0,50; +0,30; +0,10; −0,10; −0,30; −0,50 bajan 0,20 m/día en cada intervalo y cambian de signo después del vértice.',
		},
		observe: 'Varía a, b y c. Observa la concavidad, el vértice, la simetría, las tasas y la tangente.',
		explain: 'En x = 3 la pendiente instantánea es 0, pero las tasas vecinas son +0,10 y −0,10. ¿Por qué ambas cosas son ciertas?',
		apps: [
			{ id: 'a1', prompt: 'Construye una parábola con a > 0 y vértice entre x = 2 y x = 4.', build: (lab) => ({ body: [h('p', { class: 'small muted' }, 'Usa los controles. Vértice x = −b/(2a).')], check: (): Verdict => { const m = lab.get(); const v = vertexX(m); if (m.a <= EPS) return { ok: false, tag: 'sign' }; return v !== null && v >= 2 - EPS && v <= 4 + EPS ? { ok: true } : { ok: false, tag: 'magnitude' }; }, answer: () => lab.get(), lock: () => undefined }), feedback: { sign: 'Para abrir hacia arriba, a debe ser positivo.', magnitude: 'El vértice aún no está entre x = 2 y x = 4. Ajusta b: x = −b/(2a).' }, success: 'Parábola cóncava hacia arriba con vértice en [2; 4].', hints: ['¿Qué signo de a hace que la parábola abra hacia arriba?', 'El vértice está en x = −b/(2a): con a > 0, b debe ser negativo para que el vértice quede a la derecha.', 'Ejemplo distinto: a = 0,50 y b = −1,00 dan vértice en x = −b/(2a) = 1 (fuera del intervalo pedido).'], devKey: 'p. ej. a = 0,10, b = −0,60' },
			{ id: 'a2', prompt: 'Construye una parábola con a < 0 y máximo en x = 2.', build: (lab) => ({ body: [h('p', { class: 'small muted' }, 'Usa los controles.')], check: (): Verdict => { const m = lab.get(); const v = vertexX(m); if (m.a >= -EPS) return { ok: false, tag: 'sign' }; return v !== null && near(v, 2) ? { ok: true } : { ok: false, tag: 'magnitude' }; }, answer: () => lab.get(), lock: () => undefined }), feedback: { sign: 'Para tener un máximo, a debe ser negativo.', magnitude: 'El máximo aún no está en x = 2. Recuerda: −b/(2a) = 2 → b = −4a.' }, success: 'Parábola cóncava hacia abajo con máximo en x = 2.', hints: ['¿Qué signo de a produce un máximo?', 'Si −b/(2a) = 2, entonces b = −4a.', 'Ejemplo distinto: a = −0,20 y b = 1,20 dan máximo en x = 3.'], devKey: 'p. ej. a = −0,10, b = 0,40' },
			{ id: 'a3', prompt: 'En el ejemplo h(x) = −0,10x² + 0,60x + 2,00, ¿cuál es la pendiente instantánea en x = 3?', build: numApp(0, 'm/día', [{ value: 2.9, tag: 'height-vs-rate' }]), success: 'h′(3) = 2(−0,10)(3) + 0,60 = 0 m/día (vértice).', hints: ['¿Qué ocurre con la tangente en el vértice?', 'h′(x) = 2ax + b.', 'Ejemplo distinto: en p(x) = −0,20x² + 1,20x + 1,00, el vértice (3; 2,80) tiene pendiente instantánea 0.'], devKey: '0 m/día' },
			{ id: 'a4', prompt: 'En el ejemplo, ¿cuál es la tasa media en [3; 4]?', build: numApp(-0.1, 'm/día'), success: 'a(x₁ + x₂) + b = −0,10 × 7 + 0,60 = −0,10 m/día.', hints: ['¿Cuánto valen h(3) y h(4)?', 'Tasa media cuadrática = a(x₁ + x₂) + b, o (h(4) − h(3)) ÷ 1.', 'Ejemplo distinto: en p(x) = −0,20x² + 1,20x + 1,00, las tasas vecinas al vértice son +0,20 y −0,20.'], devKey: '−0,10 m/día' },
			{ id: 'a5', prompt: 'En el ejemplo, ¿qué día es simétrico a x = 1 respecto del eje x = 3?', build: numApp(5, ''), success: 'El simétrico de 1 respecto de 3 es 2·3 − 1 = 5.', hints: ['¿A qué distancia está x = 1 del eje?', 'El simétrico queda a la misma distancia, al otro lado del eje: 2·eje − x.', 'Ejemplo distinto: respecto de x = 4, el simétrico de x = 2 es x = 6.'], devKey: 'x = 5' },
		],
	},
	{
		id: 'mod5', mode: 'fit', initial: { a: 0, b: 0, c: 3 }, locked: [], reflection: true,
		predict: {
			q: 'Si se ajustan una recta y una parábola a los siete registros, ¿cuál tendrá siempre menos error?',
			options: [{ id: 'depende', text: 'No necesariamente una u otra: depende de los parámetros y de la medida de error.' }, { id: 'parabola', text: 'Siempre la parábola, porque tiene más parámetros.' }, { id: 'recta', text: 'Siempre la recta, porque es más simple.' }],
			correct: 'depende', reveal: 'Depende de los parámetros elegidos y de cómo se mide el error. Más parámetros no garantizan mejor capacidad predictiva.',
		},
		observe: 'Contrasta la serie de referencia con modelos: cambia parámetros y analiza los errores por día, el EAM y el error máximo.',
		explain: '¿Cuál modelo describe mejor los datos? Justifica con cifras e indica qué conclusiones no se pueden obtener de siete registros simulados.',
		apps: [
			{ id: 'a1', prompt: 'Ajusta una recta: función afín no constante (a = 0, b ≠ 0) con EAM ≤ 0,30 m.', build: (lab) => ({ body: [h('p', { class: 'small muted' }, 'Ajusta b y c (a = 0).')], check: (): Verdict => { const m = lab.get(); if (Math.abs(m.a) > EPS) return { ok: false, tag: 'wrong-choice' }; if (Math.abs(m.b) < EPS) return { ok: false, tag: 'condition' }; return modelErrors(m, REFERENCE).mae <= 0.3 + 1e-9 ? { ok: true } : { ok: false, tag: 'magnitude' }; }, answer: () => lab.get(), lock: () => undefined }), feedback: { 'wrong-choice': 'Una recta tiene a = 0.', condition: 'La recta no puede ser constante: b debe ser distinto de 0.', magnitude: 'El EAM aún supera 0,30 m. Acerca la recta a los puntos rojos.' }, success: 'EAM ≤ 0,30 m con una recta no constante.', hints: ['¿Qué parámetros controlan una recta?', 'Empieza con c cerca del promedio de los datos y una pendiente pequeña; observa el EAM.', 'Ejemplo distinto: con datos 1; 2; 2 y el modelo 0,5x + 1,2, los errores son +0,2; −0,3; +0,2 y el EAM ≈ 0,23.'], devKey: 'p. ej. 0,07x + 2,79 (EAM ≈ 0,2743)' },
			{ id: 'a2', prompt: 'Ajusta una parábola (a ≠ 0) con EAM estrictamente menor que 0,20 m.', build: (lab) => ({ body: [h('p', { class: 'small muted' }, 'Ajusta a, b y c.')], check: (): Verdict => { const m = lab.get(); if (Math.abs(m.a) < EPS) return { ok: false, tag: 'wrong-choice' }; return modelErrors(m, REFERENCE).mae < 0.2 - 1e-9 ? { ok: true } : { ok: false, tag: 'magnitude' }; }, answer: () => lab.get(), lock: () => undefined }), feedback: { 'wrong-choice': 'Una parábola necesita a ≠ 0.', magnitude: 'El EAM aún no es menor que 0,20 m. ¿Dónde está el pico de los datos?' }, success: 'EAM < 0,20 m con una parábola.', hints: ['Los datos suben y luego bajan: ¿qué signo de a conviene?', 'Ubica el vértice cerca del día con el nivel más alto y ajusta c para acercarte.', 'Ejemplo distinto: p(x) = −0,20x² + 1,20x + 1,00 tiene vértice (3; 2,80).'], devKey: 'p. ej. −0,09x² + 0,59x + 2,36 (EAM ≈ 0,1486)' },
			{
				id: 'a3', prompt: 'Clasifica cada situación: descripción, interpolación o extrapolación.',
				build: () =>
				{
					const opts = [{ id: 'descripcion', label: 'Descripción' }, { id: 'interpolacion', label: 'Interpolación' }, { id: 'extrapolacion', label: 'Extrapolación' }];
					const sels = MOD5_SITUATIONS.map((s0) => ({ s: s0, sel: select(opts, s0.text) }));
					return {
						body: sels.map((x) => h('div', { class: 'row between' }, h('span', {}, `${x.s.id}) ${x.s.text}`), x.sel.el)),
						check: (): Verdict => { if (sels.some((x) => !x.sel.value())) return { ok: false, tag: 'empty' }; const bad = sels.filter((x) => x.sel.value() !== x.s.answer).length; return bad ? { ok: false, tag: 'wrong-choice', detail: { bad } } : { ok: true }; },
						answer: () => sels.map((x) => x.sel.value()), lock: () => sels.forEach((x) => x.sel.disable()),
					};
				},
				success: 'a) Descripción. b) Interpolación (día 3,5, dentro del dominio). c) Extrapolación (día 9, fuera del dominio observado: mayor incertidumbre).',
				hints: ['¿Cuáles días están dentro del intervalo observado [0; 6]?', 'Describir es contar lo que dicen los datos; interpolar es estimar dentro del dominio; extrapolar es estimar fuera.', 'Ejemplo distinto: con datos de enero a junio, estimar abril es interpolar y estimar diciembre es extrapolar.'],
				devKey: 'a) descripción · b) interpolación · c) extrapolación',
			},
			{
				id: 'a4', prompt: '¿Qué información adicional sería pertinente para predecir el río real?',
				build: () =>
				{
					const c = choiceList(MOD5_INFO.map((x) => ({ id: x.id, text: x.text })), { multi: true, label: 'Información adicional' });
					return { body: [c.el], check: () => checkAtLeast(c.values(), MOD5_INFO.filter((x) => x.relevant).map((x) => x.id), 3), answer: () => c.values(), lock: () => c.disable() };
				},
				feedback: { extra: 'Una de tus opciones no cambia lo que sabemos del río real.', incomplete: 'Selecciona al menos tres fuentes de información pertinentes.' },
				success: 'Mediciones reales durante más días; lluvias y caudal aguas arriba; ubicación, método y unidades; temporada e historial. El color de la gráfica no aporta información.',
				hints: ['¿Qué datos del mundo real influyen en el nivel de un río?', 'Piensa en más datos, en causas (lluvia, caudal), en cómo se mide y en el contexto temporal.', 'Ejemplo distinto: para predecir la venta de helados servirían la temperatura y las ventas de años anteriores, no el color del cartel.'],
				devKey: '≥ 3 de: mediciones, lluvias, método, temporada (sin “color”)',
			},
		],
	},
];

export function modelLevel(id: string): LevelDef { return LEVELS.find((l) => l.id === id); }

export function renderModelLevel(r: Runner, id: string): void
{
	const ctx = r.ctx;
	const p = ctx.profile;
	const L = modelLevel(id);
	const act = getAct(p, id);
	act.data = act.data || {};
	const st: { pred?: string, observed?: boolean, contrast?: string, explanation?: string, reflection?: string } = r.review ? {} : act.data;
	r.autoFinish = !L.reflection;
	r.add(h('div', { class: 'disclaimer', style: { marginBottom: '.8rem' } }, 'Profundización opcional: no afecta el recorrido principal. Un modelo no es una medición real.'));
	const cycle = h('div', { class: 'cycle', role: 'list' });
	const stage = h('div');
	r.add(cycle, stage);
	const lab = modelLab(L.mode, L.initial, L.locked);
	lab.onInteract = () => { if (!st.observed) { st.observed = true; ctx.save(); drawCycle(currentStep); } };
	let appsBox: HTMLElement | null = null;
	let currentStep = 0;

	const reached = (): number => (st.pred === undefined ? 0 : !st.observed ? 1 : st.explanation === undefined ? 2 : 3);
	const drawCycle = (active: number) =>
	{
		clear(cycle);
		const labels = [['P', 'Predecir'], ['O', 'Observar'], ['E', 'Explicar'], ['A', 'Aplicar']];
		const rc = reached();
		labels.forEach(([k, l], i) =>
		{
			cycle.appendChild(h('button', { type: 'button', role: 'listitem', class: i < rc ? 'done' : '', 'aria-current': i === active ? 'step' : null, disabled: i > rc, onclick: () => show(i) },
				h('span', {}, k), h('small', {}, l)));
		});
	};
	const show = (i: number) =>
	{
		currentStep = i;
		drawCycle(i);
		clear(stage);
		if (i === 0) predict();
		else if (i === 1) observe();
		else if (i === 2) explain();
		else apply();
	};

	function predict(): void
	{
		const c = choiceList(L.predict.options, { label: 'Predicción' });
		const rev = h('div', { class: 'feedback' });
		const showReveal = () =>
		{
			const ok = st.pred === L.predict.correct;
			rev.className = 'feedback show ' + (ok ? 'ok' : 'info');
			rev.textContent = (ok ? 'Tu predicción fue acertada. ' : 'Tu predicción no coincide; es una oportunidad para aprender. ') + L.predict.reveal;
		};
		const go = btn('Registrar predicción', () =>
		{
			if (!c.value()) return;
			st.pred = c.value();
			const ok = st.pred === L.predict.correct;
			if (!r.review) p.modelPredictions[id] = { answer: st.pred, ok };
			logEvent(p, 'model-prediction', id, { ok });
			ctx.save();
			c.disable();
			go.disabled = true;
			showReveal();
			drawCycle(0);
		}, 'btn primary');
		if (st.pred) { c.set(st.pred); c.disable(); go.disabled = true; showReveal(); }
		stage.appendChild(h('div', { class: 'task focused' },
			h('div', { class: 'task-head' }, h('span', { class: 'idx' }, 'P'), h('div', { class: 'prompt' }, L.predict.q)),
			h('div', { class: 'task-body' }, c.el), h('div', { class: 'task-foot' }, go, btn('Ir a observar ▶', () => show(1), 'btn', { disabled: false })), rev,
			ctx.dev ? h('div', { class: 'dev-key' }, 'Clave: ' + L.predict.options.find((o) => o.id === L.predict.correct).text) : null));
	}

	function observe(): void
	{
		if (!st.pred) { stage.appendChild(h('p', {}, 'Primero registra tu predicción.')); return; }
		stage.appendChild(h('p', { class: 'lead' }, L.observe));
		stage.appendChild(lab.el);
		stage.appendChild(h('div', { class: 'row end', style: { marginTop: '1rem' } }, btn('Continuar a explicar ▶', () => { st.observed = true; ctx.save(); show(2); }, 'btn primary')));
	}

	function explain(): void
	{
		const pred = L.predict.options.find((o) => o.id === st.pred);
		const q = choiceList([{ id: 'si', text: 'Sí, lo observado coincide con mi predicción.' }, { id: 'no', text: 'No, lo observado es distinto de mi predicción.' }], { label: 'Contraste' });
		const ta = h('textarea', { class: 'text', 'aria-label': 'Explicación', placeholder: 'Explica con tus palabras (mínimo 20 caracteres).' }) as HTMLTextAreaElement;
		ta.value = st.explanation || p.texts[id + '-explicacion'] || '';
		const counter = h('span', { class: 'counter' });
		const upd = () => { counter.textContent = `${ta.value.trim().length} caracteres (mínimo 20)`; };
		ta.addEventListener('input', upd);
		upd();
		const fb = h('div', { class: 'feedback' });
		const go = btn('Guardar y continuar', () =>
		{
			if (!st.contrast)
			{
				if (!q.value()) { fb.className = 'feedback bad show'; fb.textContent = 'Primero contrasta tu predicción.'; return; }
				const expected = st.pred === L.predict.correct ? 'si' : 'no';
				const ok = q.value() === expected;
				recordAttempt(p, id, 'contraste', q.value(), ok);
				ctx.save();
				if (!ok) { ctx.audio.play('wrong'); fb.className = 'feedback bad show'; fb.textContent = 'Revisa el contraste: compara tu predicción con la corrección mostrada en el paso P.'; return; }
				st.contrast = q.value();
				q.disable();
			}
			const v = checkText(ta.value, 20);
			if (!v.ok) { fb.className = 'feedback bad show'; fb.textContent = 'Tu explicación necesita al menos 20 caracteres.'; return; }
			st.explanation = ta.value.trim();
			p.texts[id + '-explicacion'] = st.explanation;
			ctx.save();
			ctx.audio.play('pop');
			show(3);
		}, 'btn primary');
		if (st.contrast) { q.set(st.contrast); q.disable(); }
		stage.appendChild(h('div', { class: 'task focused' },
			h('div', { class: 'task-head' }, h('span', { class: 'idx' }, 'E'), h('div', { class: 'prompt' }, 'Contrasta y explica')),
			h('div', { class: 'task-body' },
				h('div', { class: 'evidence-text small' }, h('b', {}, 'Tu predicción: '), pred ? pred.text : '—'),
				q.el,
				h('b', {}, L.explain), ta, counter),
			h('div', { class: 'task-foot' }, go), fb));
	}

	function apply(): void
	{
		if (!appsBox)
		{
			appsBox = h('div');
			const holder = h('div');
			appsBox.appendChild(h('p', { class: 'lead' }, 'Resuelve las tareas de aplicación. Las que piden construir un modelo usan los controles de arriba.'));
			if (L.apps.some((a) => a.build.length > 0 || L.mode === 'fit')) appsBox.appendChild(lab.el);
			appsBox.appendChild(holder);
			for (const a of L.apps)
			{
				const b = a.build(lab);
				const t = r.task({ id: a.id, prompt: a.prompt, body: b.body, check: b.check, answer: b.answer, lock: b.lock, success: a.success, hints: a.hints, devKey: a.devKey, feedback: a.feedback });
				holder.appendChild(t.el);
			}
			r.restoreSolved();
			if (L.reflection)
			{
				const ta = h('textarea', { class: 'text', 'aria-label': 'Reflexión final', placeholder: '¿Qué límites tienen estos datos y modelos? ¿Qué no podemos concluir?' }) as HTMLTextAreaElement;
				ta.value = st.reflection || p.texts['mod5-reflexion'] || '';
				const fb = h('div', { class: 'feedback' });
				const go = btn('Guardar reflexión y terminar', () =>
				{
					if (r.tasks.some((t) => !t.opts.optional && !t.solved)) { fb.className = 'feedback bad show'; fb.textContent = 'Primero resuelve las cuatro tareas de aplicación.'; return; }
					if (!checkText(ta.value, 20).ok) { fb.className = 'feedback bad show'; fb.textContent = 'Escribe una reflexión de al menos 20 caracteres.'; return; }
					st.reflection = ta.value.trim();
					p.texts['mod5-reflexion'] = st.reflection;
					ctx.save();
					r.finish();
				}, 'btn primary');
				appsBox.appendChild(h('div', { class: 'task' },
					h('div', { class: 'task-head' }, h('span', { class: 'idx' }, '✎'), h('div', { class: 'prompt' }, 'Reflexión final sobre los límites de los datos y modelos')),
					h('div', { class: 'task-body' }, h('p', { class: 'small muted' }, 'Tu docente podrá revisarla con la rúbrica de cuatro criterios (exactitud, evidencia, coherencia y límites).'), ta),
					h('div', { class: 'task-foot' }, go), fb));
			}
		}
		else if (L.apps.some((a) => a.build.length > 0) || L.mode === 'fit')
		{
			appsBox.insertBefore(lab.el, appsBox.children[1] || null);
		}
		stage.appendChild(appsBox);
	}

	show(Math.min(reached(), 3));
	void DAYS; void intervalName;
}
