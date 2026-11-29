/** Controles reutilizables de las actividades (accesibles con teclado y táctiles). */
import { h, s, icon, clear } from '../core/dom';
import { fmt } from '../data/mathcore';
import { DAYS, DAYS_SHORT, Series, intervalShort } from '../data/series';

/* ---------- Campo numérico ---------- */
export interface NumField { el: HTMLElement; input: HTMLInputElement; value(): string; set(v: string): void; disable(d?: boolean): void; }

export function numField(opts: { unit?: string, label: string, placeholder?: string, wide?: boolean, onEnter?: () => void, onInput?: () => void } ): NumField
{
	const input = h('input', {
		type: 'text', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false',
		'aria-label': opts.label, placeholder: opts.placeholder || '0,0', enterkeyhint: 'done',
	}) as HTMLInputElement;
	input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && opts.onEnter) { e.preventDefault(); opts.onEnter(); } });
	if (opts.onInput) input.addEventListener('input', opts.onInput);
	const el = h('label', { class: 'field' + (opts.wide ? ' wide' : '') }, input, opts.unit ? h('span', { class: 'unit' }, opts.unit) : null);
	return {
		el, input,
		value: () => input.value,
		set: (v: string) => { input.value = v; },
		disable: (d = true) => { input.disabled = d; },
	};
}

export function labeled(label: string | Node, control: Node, cls = ''): HTMLElement
{
	return h('div', { class: 'row ' + cls }, h('span', { style: { fontWeight: '700' } }, label), control);
}

/* ---------- Fichas de selección (única o múltiple) ---------- */
export interface ChipOption { id: string; label: string | Node; cls?: string; title?: string; }
export interface Chips
{
	el: HTMLElement;
	value(): string | null;
	values(): string[];
	set(ids: string[] | string | null): void;
	disable(d?: boolean): void;
	onChange: (v: string[]) => void;
	buttons: { [id: string]: HTMLButtonElement };
}

export function chips(options: ChipOption[], opts: { multi?: boolean, label: string, max?: number } ): Chips
{
	const selected: string[] = [];
	const buttons: { [id: string]: HTMLButtonElement } = {};
	const el = h('div', { class: 'chips', role: opts.multi ? 'group' : 'radiogroup', 'aria-label': opts.label });
	const api: Chips = {
		el, buttons,
		value: () => (selected.length ? selected[0] : null),
		values: () => selected.slice(),
		set: (ids) =>
		{
			selected.length = 0;
			const arr = ids === null ? [] : Array.isArray(ids) ? ids : [ids];
			for (const i of arr) selected.push(i);
			refresh();
		},
		disable: (d = true) => { for (const k of Object.keys(buttons)) buttons[k].disabled = d; },
		onChange: null,
	};
	const refresh = () =>
	{
		for (const k of Object.keys(buttons))
		{
			buttons[k].setAttribute(opts.multi ? 'aria-pressed' : 'aria-checked', selected.indexOf(k) >= 0 ? 'true' : 'false');
			if (!opts.multi) buttons[k].setAttribute('aria-pressed', selected.indexOf(k) >= 0 ? 'true' : 'false');
		}
	};
	for (const o of options)
	{
		const b = h('button', {
			type: 'button', class: 'chip ' + (o.cls || ''), 'data-id': o.id, role: opts.multi ? undefined : 'radio', title: o.title,
			onclick: () =>
			{
				const i = selected.indexOf(o.id);
				if (opts.multi)
				{
					if (i >= 0) selected.splice(i, 1);
					else if (!opts.max || selected.length < opts.max) selected.push(o.id);
				}
				else
				{
					selected.length = 0;
					selected.push(o.id);
				}
				refresh();
				if (api.onChange) api.onChange(selected.slice());
			},
		}, o.label) as HTMLButtonElement;
		buttons[o.id] = b;
		el.appendChild(b);
	}
	refresh();
	return api;
}

export const KIND_OPTIONS: ChipOption[] = [
	{ id: 'aumento', label: '▲ Aumento', cls: 'up' },
	{ id: 'disminucion', label: '▼ Disminución', cls: 'down' },
	{ id: 'constante', label: '■ Constante', cls: 'flat' },
];
export const DAY_OPTIONS: ChipOption[] = DAYS.map((d, i) => ({ id: String(i), label: DAYS_SHORT[i], title: d }));
export const INTERVAL_OPTIONS: ChipOption[] = [0, 1, 2, 3, 4, 5].map((i) => ({ id: String(i), label: intervalShort(i) }));

/* ---------- Lista de opciones (texto largo) ---------- */
export function choiceList(options: { id: string, text: string | Node }[], opts: { multi?: boolean, label: string }): Chips
{
	const selected: string[] = [];
	const buttons: { [id: string]: HTMLButtonElement } = {};
	const el = h('div', { class: 'choice-list', role: opts.multi ? 'group' : 'radiogroup', 'aria-label': opts.label });
	const api: Chips = {
		el, buttons,
		value: () => (selected.length ? selected[0] : null),
		values: () => selected.slice(),
		set: (ids) =>
		{
			selected.length = 0;
			const arr = ids === null ? [] : Array.isArray(ids) ? ids : [ids];
			for (const i of arr) selected.push(i);
			refresh();
		},
		disable: (d = true) => { for (const k of Object.keys(buttons)) buttons[k].disabled = d; },
		onChange: null,
	};
	const refresh = () =>
	{
		for (const k of Object.keys(buttons)) buttons[k].setAttribute('aria-checked', selected.indexOf(k) >= 0 ? 'true' : 'false');
	};
	for (const o of options)
	{
		const b = h('button', {
			type: 'button', class: 'choice' + (opts.multi ? ' multi' : ''), 'data-id': o.id, role: opts.multi ? 'checkbox' : 'radio',
			onclick: () =>
			{
				const i = selected.indexOf(o.id);
				if (opts.multi) { if (i >= 0) selected.splice(i, 1); else selected.push(o.id); }
				else { selected.length = 0; selected.push(o.id); }
				refresh();
				if (api.onChange) api.onChange(selected.slice());
			},
		}, h('span', {}, o.text)) as HTMLButtonElement;
		buttons[o.id] = b;
		el.appendChild(b);
	}
	refresh();
	return api;
}

/* ---------- Selector desplegable ---------- */
export function select(options: { id: string, label: string }[], label: string, placeholder = 'Elige…'): { el: HTMLSelectElement, value(): string | null, disable(d?: boolean): void }
{
	const el = h('select', { 'aria-label': label, class: 'plain-select', style: { minHeight: '44px', border: '2px solid var(--ink)', borderRadius: '10px', padding: '0 .6rem', font: 'inherit', background: '#fff' } }) as HTMLSelectElement;
	el.appendChild(h('option', { value: '' }, placeholder));
	for (const o of options) el.appendChild(h('option', { value: o.id }, o.label));
	return { el, value: () => el.value || null, disable: (d = true) => { el.disabled = d; } };
}

/* ---------- Tarjetas ordenables (arrastre + botones) ---------- */
export interface Sortable { el: HTMLElement; order(): string[]; disable(d?: boolean): void; onChange: () => void; }

export function sortable(items: { id: string, node: Node }[], opts: { label: string, horizontal?: boolean }): Sortable
{
	const el = h('div', { class: 'sortable' + (opts.horizontal ? ' horizontal' : ''), role: 'list', 'aria-label': opts.label });
	let disabled = false;
	let picked: HTMLElement | null = null;
	const api: Sortable = {
		el,
		order: () => Array.from(el.children).map((c) => (c as HTMLElement).dataset.id),
		disable: (d = true) => { disabled = d; el.querySelectorAll('button').forEach((b) => ((b as HTMLButtonElement).disabled = d)); },
		onChange: null,
	};
	const changed = () => { if (api.onChange) api.onChange(); };
	const move = (card: HTMLElement, dir: number) =>
	{
		if (disabled) return;
		if (dir < 0 && card.previousElementSibling) el.insertBefore(card, card.previousElementSibling);
		else if (dir > 0 && card.nextElementSibling) el.insertBefore(card.nextElementSibling, card);
		changed();
	};
	for (const it of items)
	{
		const up = h('button', { type: 'button', 'aria-label': 'Mover antes', title: 'Mover antes' }, opts.horizontal ? '◀' : '▲');
		const down = h('button', { type: 'button', 'aria-label': 'Mover después', title: 'Mover después' }, opts.horizontal ? '▶' : '▼');
		const card = h('div', { class: 'sort-card wet', role: 'listitem', tabindex: '0', dataset: { id: it.id } }, h('div', { style: { flex: '1' } }, it.node), h('div', { class: 'grip' }, up, down));
		up.addEventListener('click', (e) => { e.stopPropagation(); move(card, -1); card.focus(); });
		down.addEventListener('click', (e) => { e.stopPropagation(); move(card, 1); card.focus(); });
		card.addEventListener('keydown', (e) =>
		{
			if ((e.key === 'ArrowUp' || e.key === 'ArrowLeft') && e.altKey) { e.preventDefault(); move(card, -1); card.focus(); }
			if ((e.key === 'ArrowDown' || e.key === 'ArrowRight') && e.altKey) { e.preventDefault(); move(card, 1); card.focus(); }
		});
		// Tocar dos tarjetas las intercambia (alternativa al arrastre)
		card.addEventListener('click', () =>
		{
			if (disabled) return;
			if (!picked) { picked = card; card.classList.add('picked'); return; }
			if (picked === card) { card.classList.remove('picked'); picked = null; return; }
			const a = picked, b = card;
			const marker = document.createElement('span');
			el.insertBefore(marker, a);
			el.insertBefore(a, b);
			el.insertBefore(b, marker);
			marker.remove();
			a.classList.remove('picked');
			picked = null;
			changed();
		});
		// Arrastre con puntero
		card.addEventListener('pointerdown', (e: PointerEvent) =>
		{
			if (disabled || (e.target as HTMLElement).closest('button')) return;
			const startY = e.clientY, startX = e.clientX;
			let dragging = false;
			const onMove = (ev: PointerEvent) =>
			{
				if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 8)
				{
					dragging = true;
					card.classList.add('dragging');
					if (picked) { picked.classList.remove('picked'); picked = null; }
				}
				if (!dragging) return;
				ev.preventDefault();
				const siblings = Array.from(el.children).filter((c) => c !== card) as HTMLElement[];
				for (const sib of siblings)
				{
					const r = sib.getBoundingClientRect();
					const inside = opts.horizontal
						? ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom
						: ev.clientY > r.top && ev.clientY < r.bottom;
					if (inside)
					{
						const before = opts.horizontal ? ev.clientX < r.left + r.width / 2 : ev.clientY < r.top + r.height / 2;
						el.insertBefore(card, before ? sib : sib.nextSibling);
						break;
					}
				}
			};
			const onUp = () =>
			{
				window.removeEventListener('pointermove', onMove);
				window.removeEventListener('pointerup', onUp);
				if (dragging)
				{
					card.classList.remove('dragging');
					changed();
					// Evita que el clic final se interprete como selección
					const stop = (ce: Event) => { ce.stopPropagation(); card.removeEventListener('click', stop, true); };
					card.addEventListener('click', stop, true);
					setTimeout(() => card.removeEventListener('click', stop, true), 50);
				}
			};
			window.addEventListener('pointermove', onMove, { passive: false });
			window.addEventListener('pointerup', onUp);
		});
		el.appendChild(card);
	}
	return api;
}

/* ---------- Emparejar ---------- */
export interface Matcher { el: HTMLElement; pairs(): { [left: string]: string }; disable(d?: boolean): void; }
const MATCH_COLORS = ['#1e6b6f', '#b4442f', '#8a5a9e', '#c58b3a', '#4f7a3a', '#3b5f9e'];

export function matcher(left: { id: string, label: string }[], right: { id: string, label: string }[], label: string): Matcher
{
	const pairs: { [l: string]: string } = {};
	let selL: string | null = null;
	let disabled = false;
	const lEls: { [id: string]: HTMLElement } = {};
	const rEls: { [id: string]: HTMLElement } = {};
	const colL = h('div', { class: 'stack', role: 'group', 'aria-label': 'Intervalos' });
	const colR = h('div', { class: 'stack', role: 'group', 'aria-label': 'Cambios' });
	const refresh = () =>
	{
		left.forEach((l, i) =>
		{
			const tag = lEls[l.id].querySelector('.tag') as HTMLElement;
			lEls[l.id].classList.toggle('sel', selL === l.id);
			if (pairs[l.id]) { tag.style.background = MATCH_COLORS[i % MATCH_COLORS.length]; tag.textContent = String(i + 1); }
			else { tag.style.background = 'transparent'; tag.textContent = ''; }
			lEls[l.id].setAttribute('aria-pressed', selL === l.id ? 'true' : 'false');
		});
		for (const r of right)
		{
			const tag = rEls[r.id].querySelector('.tag') as HTMLElement;
			const owner = Object.keys(pairs).find((k) => pairs[k] === r.id);
			if (owner) { const i = left.findIndex((l) => l.id === owner); tag.style.background = MATCH_COLORS[i % MATCH_COLORS.length]; tag.textContent = String(i + 1); }
			else { tag.style.background = 'transparent'; tag.textContent = ''; }
		}
	};
	for (const l of left)
	{
		const b = h('button', { type: 'button', class: 'match-item', onclick: () => { if (disabled) return; selL = selL === l.id ? null : l.id; refresh(); } }, l.label, h('span', { class: 'tag' }));
		lEls[l.id] = b;
		colL.appendChild(b);
	}
	for (const r of right)
	{
		const b = h('button', {
			type: 'button', class: 'match-item', onclick: () =>
			{
				if (disabled || !selL) return;
				for (const k of Object.keys(pairs)) if (pairs[k] === r.id) delete pairs[k];
				pairs[selL] = r.id;
				selL = null;
				refresh();
			},
		}, r.label, h('span', { class: 'tag' }));
		rEls[r.id] = b;
		colR.appendChild(b);
	}
	const el = h('div', { class: 'matcher', 'aria-label': label }, colL, colR);
	refresh();
	return {
		el, pairs: () => Object.assign({}, pairs),
		disable: (d = true) => { disabled = d; el.querySelectorAll('button').forEach((b) => ((b as HTMLButtonElement).disabled = d)); },
	};
}

/* ---------- Tabla de datos ---------- */
export function dataTable(series: Series, opts: { highlight?: number[], title?: string, hideValues?: number[], compact?: boolean, transpose?: boolean } = {}): HTMLElement
{
	const hl = opts.highlight || [];
	const hide = opts.hideValues || [];
	if (opts.transpose)
	{
		const head = h('tr', {}, h('th', {}, 'Día'), ...DAYS_SHORT.map((d, i) => h('th', { class: hl.indexOf(i) >= 0 ? 'hl' : '' }, d)));
		const row = h('tr', {}, h('th', {}, opts.title || 'Nivel (m)'), ...series.map((v, i) => h('td', { class: 'num ' + (hl.indexOf(i) >= 0 ? 'hl' : '') }, hide.indexOf(i) >= 0 ? '¿?' : fmt(v, 1))));
		return h('div', { class: 'table-scroll' }, h('table', { class: 'data' + (opts.compact ? ' compact' : '') }, h('thead', {}, head), h('tbody', {}, row)));
	}
	const rows = series.map((v, i) => h('tr', { class: hl.indexOf(i) >= 0 ? 'hl' : '' }, h('td', {}, DAYS[i]), h('td', { class: 'num' }, String(i)), h('td', { class: 'num' }, hide.indexOf(i) >= 0 ? '¿?' : fmt(v, 1))));
	return h('div', { class: 'table-scroll' }, h('table', { class: 'data' + (opts.compact ? ' compact' : '') },
		h('thead', {}, h('tr', {}, h('th', {}, 'Día'), h('th', {}, 'x'), h('th', {}, opts.title || 'Nivel (m)'))),
		h('tbody', {}, ...rows)));
}

/* ---------- Tubo de nivel (lectura) ---------- */
export function levelTube(value: number, label: string, opts: { min?: number, max?: number, showValue?: boolean, color?: string } = {}): HTMLElement
{
	const min = opts.min !== undefined ? opts.min : 1.5, max = opts.max !== undefined ? opts.max : 4.5;
	const H = 180, top = 10, bottom = 170;
	const y = (v: number) => bottom - (v - min) / (max - min) * (bottom - top);
	const svg = s('svg', { viewBox: `0 0 90 ${H + 10}`, role: 'img', 'aria-label': `${label}: ${opts.showValue === false ? 'nivel' : fmt(value, 1) + ' metros'}` });
	let marks = '';
	for (let v = min; v <= max + 1e-6; v += 0.5) marks += `<line x1="58" x2="66" y1="${y(v)}" y2="${y(v)}" stroke="#1f1a14" stroke-width="1.5"/><text x="70" y="${y(v) + 4}" font-size="10">${fmt(v, 1)}</text>`;
	svg.innerHTML = `<rect x="18" y="${top}" width="36" height="${bottom - top}" rx="8" fill="#fffdf6" stroke="#1f1a14" stroke-width="2.5"/>
		<rect x="20.5" y="${y(value)}" width="31" height="${bottom - y(value) - 1.5}" rx="6" fill="${opts.color || '#2f8a86'}" opacity=".85"/>
		<path d="M20.5 ${y(value) + 3} q8 -4 15.5 0 t15.5 0" fill="none" stroke="#bff7f0" stroke-width="2"/>
		${marks}`;
	return h('div', { class: 'mini-gauge' }, svg, h('div', {}, label), opts.showValue === false ? null : h('div', { class: 'num' }, fmt(value, 1) + ' m'));
}

/* ---------- Editor de serie con tubos (laboratorio) ---------- */
export interface TubeEditor { el: HTMLElement; values(): number[]; set(v: number[]): void; disable(d?: boolean): void; onChange: (v: number[]) => void; }

export function tubeEditor(initial: number[], opts: { min: number, max: number, step: number, label: string }): TubeEditor
{
	const vals = initial.slice();
	let disabled = false;
	const el = h('div', { class: 'tubes', role: 'group', 'aria-label': opts.label });
	const api: TubeEditor = {
		el,
		values: () => vals.slice(),
		set: (v: number[]) => { for (let i = 0; i < 7; i++) vals[i] = v[i]; draw(); },
		disable: (d = true) => { disabled = d; el.querySelectorAll('button,input').forEach((b) => ((b as HTMLButtonElement).disabled = d)); },
		onChange: null,
	};
	const top = 8, bottom = 212;
	const yOf = (v: number) => bottom - (v - opts.min) / (opts.max - opts.min) * (bottom - top);
	const vOf = (y: number) => opts.min + (bottom - y) / (bottom - top) * (opts.max - opts.min);
	const clampRound = (v: number) => Math.round(Math.min(opts.max, Math.max(opts.min, v)) / opts.step) * opts.step;
	const cols: { svg: SVGElement, water: SVGElement, wave: SVGElement, val: HTMLElement, range: HTMLInputElement }[] = [];
	const setVal = (i: number, v: number) =>
	{
		const nv = Math.round(clampRound(v) * 10) / 10;
		if (nv === vals[i]) return;
		vals[i] = nv;
		draw();
		if (api.onChange) api.onChange(vals.slice());
	};
	for (let i = 0; i < 7; i++)
	{
		const svg = s('svg', { viewBox: '0 0 60 220', 'aria-hidden': 'true' });
		let ticks = '';
		for (let v = opts.min; v <= opts.max + 1e-6; v += 0.5) ticks += `<line x1="2" x2="10" y1="${yOf(v)}" y2="${yOf(v)}" stroke="#1f1a14" stroke-width="1.2"/>`;
		svg.innerHTML = `<rect x="12" y="${top}" width="36" height="${bottom - top}" rx="9" fill="#fffdf6" stroke="#1f1a14" stroke-width="2.5"/>${ticks}`;
		const water = s('rect', { x: 14.5, width: 31, rx: 7, fill: '#2f8a86', opacity: 0.85 });
		const wave = s('path', { fill: 'none', stroke: '#bff7f0', 'stroke-width': 2 });
		svg.appendChild(water);
		svg.appendChild(wave);
		const range = h('input', { type: 'range', min: String(opts.min), max: String(opts.max), step: String(opts.step), class: 'sr-only', 'aria-label': `Nivel del ${DAYS[i]}` }) as HTMLInputElement;
		range.addEventListener('input', () => setVal(i, parseFloat(range.value)));
		svg.addEventListener('pointerdown', (e: PointerEvent) =>
		{
			if (disabled) return;
			e.preventDefault();
			(svg as any).setPointerCapture && (svg as any).setPointerCapture(e.pointerId);
			const upd = (ev: PointerEvent) =>
			{
				const r = svg.getBoundingClientRect();
				const y = (ev.clientY - r.top) / r.height * 220;
				setVal(i, vOf(y));
			};
			upd(e);
			const mv = (ev: PointerEvent) => upd(ev);
			const up = () => { svg.removeEventListener('pointermove', mv); svg.removeEventListener('pointerup', up); svg.removeEventListener('pointercancel', up); };
			svg.addEventListener('pointermove', mv);
			svg.addEventListener('pointerup', up);
			svg.addEventListener('pointercancel', up);
		});
		const val = h('div', { class: 'val' });
		const minus = h('button', { type: 'button', 'aria-label': `Bajar ${DAYS[i]} 0,1 m`, onclick: () => setVal(i, vals[i] - opts.step) }, '−');
		const plus = h('button', { type: 'button', 'aria-label': `Subir ${DAYS[i]} 0,1 m`, onclick: () => setVal(i, vals[i] + opts.step) }, '+');
		el.appendChild(h('div', { class: 'tube-col' }, svg, range, val, h('div', { class: 'steps' }, minus, plus), h('div', { class: 'day' }, DAYS_SHORT[i])));
		cols.push({ svg, water, wave, val, range });
	}
	const draw = () =>
	{
		for (let i = 0; i < 7; i++)
		{
			const y = yOf(vals[i]);
			cols[i].water.setAttribute('y', String(y));
			cols[i].water.setAttribute('height', String(Math.max(0, bottom - y - 2)));
			cols[i].wave.setAttribute('d', `M14.5 ${y + 3} q8 -4 15.5 0 t15.5 0`);
			cols[i].val.textContent = fmt(vals[i], 1);
			cols[i].range.value = String(vals[i]);
		}
	};
	draw();
	return api;
}

/* ---------- Sliders de parámetros a, b, c ---------- */
export interface ParamSliders { el: HTMLElement; get(): { a: number, b: number, c: number }; set(m: { a: number, b: number, c: number }): void; onChange: (m: { a: number, b: number, c: number }) => void; lock(names: string[]): void; }

export function paramSliders(initial: { a: number, b: number, c: number }, opts: { locked?: string[] } = {}): ParamSliders
{
	const ranges: { [k: string]: [number, number, number] } = { a: [-0.5, 0.5, 0.01], b: [-1.5, 1.5, 0.01], c: [0, 5, 0.01] };
	const m = Object.assign({}, initial);
	const rows: { [k: string]: { range: HTMLInputElement, num: HTMLInputElement, row: HTMLElement, minus: HTMLButtonElement, plus: HTMLButtonElement } } = {};
	const el = h('div', { class: 'params' });
	const api: ParamSliders = {
		el,
		get: () => Object.assign({}, m),
		set: (nm) => { m.a = nm.a; m.b = nm.b; m.c = nm.c; draw(); },
		onChange: null,
		lock: (names) =>
		{
			for (const k of Object.keys(rows))
			{
				const lk = names.indexOf(k) >= 0;
				rows[k].row.classList.toggle('locked', lk);
				rows[k].range.disabled = lk; rows[k].num.disabled = lk; rows[k].minus.disabled = lk; rows[k].plus.disabled = lk;
			}
		},
	};
	const fire = () => { if (api.onChange) api.onChange(Object.assign({}, m)); };
	for (const k of ['a', 'b', 'c'])
	{
		const [mn, mx, st] = ranges[k];
		const range = h('input', { type: 'range', min: String(mn), max: String(mx), step: String(st), 'aria-label': `Parámetro ${k}` }) as HTMLInputElement;
		const num = h('input', { type: 'text', inputmode: 'decimal', 'aria-label': `Valor de ${k}` }) as HTMLInputElement;
		const setK = (v: number) => { (m as any)[k] = Math.round(Math.min(mx, Math.max(mn, v)) * 100) / 100; draw(); fire(); };
		range.addEventListener('input', () => setK(parseFloat(range.value)));
		num.addEventListener('change', () =>
		{
			const v = parseFloat(num.value.replace(',', '.').replace('−', '-'));
			if (!isNaN(v)) setK(v); else draw();
		});
		const minus = h('button', { type: 'button', 'aria-label': `Disminuir ${k}`, onclick: () => setK((m as any)[k] - st) }, '−') as HTMLButtonElement;
		const plus = h('button', { type: 'button', 'aria-label': `Aumentar ${k}`, onclick: () => setK((m as any)[k] + st) }, '+') as HTMLButtonElement;
		const row = h('div', { class: 'param' }, h('label', {}, k), range, h('div', { class: 'pv' }, minus, num, plus));
		rows[k] = { range, num, row, minus, plus };
		el.appendChild(row);
	}
	const draw = () =>
	{
		for (const k of Object.keys(rows))
		{
			rows[k].range.value = String((m as any)[k]);
			rows[k].num.value = ((m as any)[k] as number).toFixed(2).replace('.', ',').replace('-', '−');
		}
	};
	draw();
	if (opts.locked) api.lock(opts.locked);
	return api;
}

/* ---------- Pestañas ---------- */
export function tabs(items: { id: string, label: string }[], onSelect: (id: string) => void, initial?: string): { el: HTMLElement, select(id: string): void }
{
	const el = h('div', { class: 'tabs', role: 'tablist' });
	const btns: { [id: string]: HTMLButtonElement } = {};
	const select = (id: string) =>
	{
		for (const k of Object.keys(btns)) btns[k].setAttribute('aria-selected', k === id ? 'true' : 'false');
		onSelect(id);
	};
	for (const it of items)
	{
		const b = h('button', { type: 'button', role: 'tab', onclick: () => select(it.id) }, it.label) as HTMLButtonElement;
		btns[it.id] = b;
		el.appendChild(b);
	}
	setTimeout(() => select(initial || items[0].id), 0);
	return { el, select };
}

export function statChip(label: string, value: string, cls = ''): HTMLElement
{
	return h('span', { class: 'stat ' + cls }, label + ' ', h('b', {}, value));
}

export function sectionTitle(t: string): HTMLElement { return h('h3', {}, t); }

export { clear, icon };
