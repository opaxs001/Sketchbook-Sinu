/**
 * Gráfica cartesiana en SVG (día vs. nivel) con capas y modos de interacción:
 * colocar puntos (ajuste a días enteros y décimas de metro), tocar puntos o tramos,
 * marcas A/B, curvas de modelos y revelado progresivo para el trazador.
 */
import { s, clear } from '../core/dom';
import { fmt } from '../data/mathcore';
import { DAYS, DAYS_SHORT } from '../data/series';

export interface SeriesLayer
{
	values: ReadonlyArray<number>;
	color: string;
	points?: boolean;
	segments?: boolean;
	labels?: boolean;
	/** Mostrar solo hasta este índice (inclusive). */
	reveal?: number;
	dashed?: boolean;
	ring?: number[];
	ringColor?: string;
	radius?: number;
	opacity?: number;
}

export interface PlotOptions
{
	xMin?: number; xMax?: number; yMin?: number; yMax?: number;
	yStep?: number; yMinor?: number;
	xTitle?: string | null; yTitle?: string | null;
	dayLabels?: boolean;
	width?: number; height?: number;
	label: string;
}

export interface PlacedPoint { x: number; y: number; }

export class Plot
{
	public el: SVGSVGElement;
	public o: Required<PlotOptions>;
	public series: { [k: string]: SeriesLayer } = {};
	public curves: { [k: string]: { fn: (x: number) => number, color: string, dashed?: boolean, from?: number, to?: number, width?: number } } = {};
	public markers: { x: number, label: string, color: string }[] = [];
	public hLines: { y: number, label: string, color: string }[] = [];
	public band: { x0: number, x1: number, color?: string } | null = null;
	public placed: { [day: number]: number } = {};
	public placedColor = '#b4442f';
	public placedRing: number[] = [];
	public extraPoints: { x: number, y: number, color: string, label?: string, r?: number }[] = [];
	public triangle: { x0: number, x1: number, y0: number, y1: number } | null = null;
	public tangent: { x: number, y: number, slope: number } | null = null;

	/** Callbacks de interacción. */
	public onPlace: (p: PlacedPoint) => void;
	public onPointTap: (day: number) => void;
	public onSegmentTap: (i: number) => void;
	public placing = false;
	public multiPlace = false;
	public tapPoints: string | null = null;
	public tapSegments: string | null = null;
	public selectedDay: number | null = null;
	public selectedSegment: number | null = null;

	private W: number; private H: number;
	private L = 58; private R = 18; private T = 16; private B = 46;
	private ghost: SVGElement;
	private ghostText: SVGTextElement;
	private content: SVGGElement;

	constructor(opts: PlotOptions)
	{
		this.o = Object.assign({
			xMin: -0.4, xMax: 6.4, yMin: 1.5, yMax: 4.5, yStep: 0.5, yMinor: 0.1,
			xTitle: 'Tiempo (días)', yTitle: 'Nivel del agua (m)', dayLabels: true, width: 640, height: 380,
		}, opts) as Required<PlotOptions>;
		this.W = this.o.width; this.H = this.o.height;
		this.el = s('svg', { class: 'plot', viewBox: `0 0 ${this.W} ${this.H}`, role: 'img', 'aria-label': opts.label }) as SVGSVGElement;
		this.content = s('g') as SVGGElement;
		this.el.appendChild(this.content);
		this.ghost = s('g', { visibility: 'hidden', 'pointer-events': 'none' });
		this.ghost.appendChild(s('circle', { r: 7, class: 'ghost' }));
		this.ghostText = s('text', { 'font-size': 13, 'font-weight': 700, fill: '#1f1a14', class: 'pt-label' }) as SVGTextElement;
		this.ghost.appendChild(this.ghostText);
		this.el.appendChild(this.ghost);
		this.bindPointer();
		this.render();
	}

	public sx(x: number): number { return this.L + (x - this.o.xMin) / (this.o.xMax - this.o.xMin) * (this.W - this.L - this.R); }
	public sy(y: number): number { return this.H - this.B - (y - this.o.yMin) / (this.o.yMax - this.o.yMin) * (this.H - this.T - this.B); }
	public ix(px: number): number { return this.o.xMin + (px - this.L) / (this.W - this.L - this.R) * (this.o.xMax - this.o.xMin); }
	public iy(py: number): number { return this.o.yMin + (this.H - this.B - py) / (this.H - this.T - this.B) * (this.o.yMax - this.o.yMin); }

	public setRange(yMin: number, yMax: number, yStep = 0.5): void
	{
		this.o.yMin = yMin; this.o.yMax = yMax; this.o.yStep = yStep;
		this.render();
	}

	public render(): void
	{
		const g = this.content;
		clear(g);
		const o = this.o;
		const x0 = this.sx(Math.max(0, o.xMin)), x1 = this.sx(o.xMax);
		const yb = this.sy(o.yMin), yt = this.sy(o.yMax);

		// Rejilla
		if (o.yMinor)
		{
			const n = Math.round((o.yMax - o.yMin) / o.yMinor);
			for (let i = 0; i <= n; i++)
			{
				const v = o.yMin + i * o.yMinor;
				const major = Math.abs(v / o.yStep - Math.round(v / o.yStep)) < 1e-6;
				g.appendChild(s('line', { x1: this.L, x2: x1, y1: this.sy(v), y2: this.sy(v), class: major ? 'grid-major' : 'grid-minor' }));
				if (major) g.appendChild(s('text', { x: this.L - 8, y: this.sy(v) + 4, 'text-anchor': 'end', class: 'tick', text: fmt(v, 1) }));
			}
		}
		for (let d = Math.ceil(o.xMin); d <= Math.floor(o.xMax); d++)
		{
			g.appendChild(s('line', { x1: this.sx(d), x2: this.sx(d), y1: yt, y2: yb, class: 'grid-major' }));
			g.appendChild(s('text', { x: this.sx(d), y: yb + 17, 'text-anchor': 'middle', class: 'tick', text: String(d) }));
			if (o.dayLabels && d >= 0 && d <= 6) g.appendChild(s('text', { x: this.sx(d), y: yb + 31, 'text-anchor': 'middle', class: 'tick', 'font-size': 11, fill: '#4a4036', text: DAYS_SHORT[d] }));
		}

		// Banda de intervalo
		if (this.band)
		{
			g.appendChild(s('rect', { x: this.sx(this.band.x0), y: yt, width: this.sx(this.band.x1) - this.sx(this.band.x0), height: yb - yt, fill: this.band.color || 'rgba(233,162,59,.18)' }));
		}

		// Ejes
		g.appendChild(s('line', { x1: this.L, x2: x1 + 6, y1: yb, y2: yb, class: 'axis' }));
		g.appendChild(s('line', { x1: this.L, x2: this.L, y1: yb, y2: yt - 6, class: 'axis' }));
		g.appendChild(s('path', { d: `M${x1 + 6} ${yb} l-8 -4 v8z`, fill: '#1f1a14' }));
		g.appendChild(s('path', { d: `M${this.L} ${yt - 6} l-4 8 h8z`, fill: '#1f1a14' }));
		if (o.xTitle) g.appendChild(s('text', { x: x1, y: this.H - 2, 'text-anchor': 'end', class: 'axis-title', text: o.xTitle }));
		if (o.yTitle) g.appendChild(s('text', { x: 12, y: yt - 2, transform: `rotate(-90 12 ${yt - 2})`, 'text-anchor': 'end', class: 'axis-title', text: o.yTitle }));
		void x0;

		// Líneas horizontales
		for (const hl of this.hLines)
		{
			g.appendChild(s('line', { x1: this.L, x2: x1, y1: this.sy(hl.y), y2: this.sy(hl.y), stroke: hl.color, 'stroke-width': 2, 'stroke-dasharray': '6 4' }));
			g.appendChild(s('text', { x: x1 - 4, y: this.sy(hl.y) - 5, 'text-anchor': 'end', class: 'pt-label', fill: hl.color, text: hl.label }));
		}

		// Curvas de modelos
		for (const k of Object.keys(this.curves))
		{
			const c = this.curves[k];
			const from = c.from !== undefined ? c.from : Math.max(o.xMin, 0);
			const to = c.to !== undefined ? c.to : Math.min(o.xMax, 6);
			let d = '';
			const N = 120;
			for (let i = 0; i <= N; i++)
			{
				const x = from + (to - from) * i / N;
				const y = Math.max(o.yMin - 1, Math.min(o.yMax + 1, c.fn(x)));
				d += (i ? 'L' : 'M') + this.sx(x).toFixed(1) + ' ' + this.sy(y).toFixed(1);
			}
			g.appendChild(s('path', { d, fill: 'none', stroke: c.color, 'stroke-width': c.width || 3, 'stroke-dasharray': c.dashed ? '7 5' : null, 'clip-path': null }));
		}

		// Triángulo de tasa
		if (this.triangle)
		{
			const t = this.triangle;
			const ax = this.sx(t.x0), ay = this.sy(t.y0), bx = this.sx(t.x1), by = this.sy(t.y1);
			g.appendChild(s('path', { d: `M${ax} ${ay} L${bx} ${ay} L${bx} ${by}`, fill: 'none', stroke: '#8a5a9e', 'stroke-width': 2.5, 'stroke-dasharray': '5 4' }));
			g.appendChild(s('line', { x1: ax, y1: ay, x2: bx, y2: by, stroke: '#8a5a9e', 'stroke-width': 3 }));
			g.appendChild(s('text', { x: (ax + bx) / 2, y: ay + (by < ay ? 18 : -8), 'text-anchor': 'middle', class: 'pt-label', fill: '#8a5a9e', text: `Δt = ${fmt(t.x1 - t.x0, 1)} d` }));
			g.appendChild(s('text', { x: bx + 6, y: (ay + by) / 2 + 4, class: 'pt-label', fill: '#8a5a9e', text: `Δh = ${fmt(t.y1 - t.y0, 2, true)} m` }));
		}

		// Tangente
		if (this.tangent)
		{
			const t = this.tangent;
			const dx = 1.2;
			g.appendChild(s('line', { x1: this.sx(t.x - dx), y1: this.sy(t.y - t.slope * dx), x2: this.sx(t.x + dx), y2: this.sy(t.y + t.slope * dx), stroke: '#e9a23b', 'stroke-width': 3 }));
		}

		// Series
		for (const k of Object.keys(this.series))
		{
			const sr = this.series[k];
			const n = sr.reveal !== undefined ? Math.min(sr.reveal, sr.values.length - 1) : sr.values.length - 1;
			const grp = s('g', { opacity: sr.opacity !== undefined ? sr.opacity : 1 });
			if (sr.segments !== false && n >= 1)
			{
				for (let i = 0; i < n; i++)
				{
					const seg = s('line', {
						x1: this.sx(i), y1: this.sy(sr.values[i]), x2: this.sx(i + 1), y2: this.sy(sr.values[i + 1]),
						stroke: this.tapSegments === k && this.selectedSegment === i ? '#e9a23b' : sr.color, 'stroke-width': this.tapSegments === k && this.selectedSegment === i ? 6 : 3,
						'stroke-dasharray': sr.dashed ? '7 5' : null, 'stroke-linecap': 'round',
					});
					grp.appendChild(seg);
					if (this.tapSegments === k)
					{
						const hit = s('line', {
							x1: this.sx(i), y1: this.sy(sr.values[i]), x2: this.sx(i + 1), y2: this.sy(sr.values[i + 1]),
							stroke: 'transparent', 'stroke-width': 26, style: 'cursor:pointer', tabindex: 0, role: 'button',
							'aria-label': `Tramo ${DAYS[i]}–${DAYS[i + 1].toLowerCase()}`,
						});
						hit.addEventListener('click', (e) => { e.stopPropagation(); this.selectedSegment = i; this.render(); if (this.onSegmentTap) this.onSegmentTap(i); });
						hit.addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.selectedSegment = i; this.render(); if (this.onSegmentTap) this.onSegmentTap(i); } });
						grp.appendChild(hit);
					}
				}
			}
			if (sr.points !== false)
			{
				for (let i = 0; i <= n; i++)
				{
					const cx = this.sx(i), cy = this.sy(sr.values[i]);
					const sel = this.tapPoints === k && this.selectedDay === i;
					if (sr.ring && sr.ring.indexOf(i) >= 0) grp.appendChild(s('circle', { cx, cy, r: 13, fill: 'none', stroke: sr.ringColor || '#e9a23b', 'stroke-width': 3 }));
					const c = s('circle', { cx, cy, r: sel ? 10 : (sr.radius || 6.5), fill: sel ? '#e9a23b' : sr.color, class: 'pt' });
					grp.appendChild(c);
					if (sr.labels) grp.appendChild(s('text', { x: cx, y: cy - 12, 'text-anchor': 'middle', class: 'pt-label', text: fmt(sr.values[i], 1) }));
					if (this.tapPoints === k)
					{
						const hit = s('circle', { cx, cy, r: 20, fill: 'transparent', style: 'cursor:pointer', tabindex: 0, role: 'button', 'aria-label': `Punto del ${DAYS[i]}` });
						hit.addEventListener('click', (e) => { e.stopPropagation(); this.selectedDay = i; this.render(); if (this.onPointTap) this.onPointTap(i); });
						hit.addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.selectedDay = i; this.render(); if (this.onPointTap) this.onPointTap(i); } });
						grp.appendChild(hit);
					}
				}
			}
			g.appendChild(grp);
		}

		// Puntos colocados por el estudiante
		const days = Object.keys(this.placed).map(Number).sort((a, b) => a - b);
		for (const d of days)
		{
			const cx = this.sx(d), cy = this.sy(this.placed[d]);
			if (this.placedRing.indexOf(d) >= 0) g.appendChild(s('circle', { cx, cy, r: 14, fill: 'none', stroke: '#e9a23b', 'stroke-width': 3, 'stroke-dasharray': '4 3' }));
			g.appendChild(s('circle', { cx, cy, r: 7.5, fill: this.placedColor, class: 'pt' }));
			g.appendChild(s('text', { x: cx, y: cy - 13, 'text-anchor': 'middle', class: 'pt-label', text: `(${d}; ${fmt(this.placed[d], 1)})` }));
		}

		for (const p of this.extraPoints)
		{
			g.appendChild(s('circle', { cx: this.sx(p.x), cy: this.sy(p.y), r: p.r || 7, fill: p.color, class: 'pt' }));
			if (p.label) g.appendChild(s('text', { x: this.sx(p.x), y: this.sy(p.y) - 12, 'text-anchor': 'middle', class: 'pt-label', text: p.label }));
		}

		// Marcas A/B
		for (const m of this.markers)
		{
			const mx = this.sx(m.x);
			g.appendChild(s('line', { x1: mx, x2: mx, y1: yt, y2: yb, stroke: m.color, 'stroke-width': 2.5, 'stroke-dasharray': '3 3' }));
			g.appendChild(s('rect', { x: mx - 11, y: yt - 2, width: 22, height: 20, rx: 6, fill: m.color }));
			g.appendChild(s('text', { x: mx, y: yt + 13, 'text-anchor': 'middle', fill: '#fff', 'font-weight': 800, 'font-size': 13, text: m.label }));
		}
	}

	private bindPointer(): void
	{
		const toLocal = (e: PointerEvent) =>
		{
			const r = this.el.getBoundingClientRect();
			return { px: (e.clientX - r.left) / r.width * this.W, py: (e.clientY - r.top) / r.height * this.H };
		};
		const snap = (px: number, py: number): PlacedPoint | null =>
		{
			const x = Math.round(this.ix(px));
			const y = Math.round(this.iy(py) * 10) / 10;
			if (x < Math.max(0, Math.ceil(this.o.xMin)) || x > Math.min(6, Math.floor(this.o.xMax))) return null;
			if (y < this.o.yMin - 1e-6 || y > this.o.yMax + 1e-6) return null;
			return { x, y };
		};
		this.el.addEventListener('pointermove', (e: PointerEvent) =>
		{
			if (!this.placing) { this.ghost.setAttribute('visibility', 'hidden'); return; }
			const { px, py } = toLocal(e);
			const p = snap(px, py);
			if (!p) { this.ghost.setAttribute('visibility', 'hidden'); return; }
			this.ghost.setAttribute('visibility', 'visible');
			this.ghost.setAttribute('transform', `translate(${this.sx(p.x)} ${this.sy(p.y)})`);
			this.ghostText.setAttribute('x', '10');
			this.ghostText.setAttribute('y', '-10');
			this.ghostText.textContent = `(${p.x}; ${fmt(p.y, 1)})`;
		});
		this.el.addEventListener('pointerleave', () => this.ghost.setAttribute('visibility', 'hidden'));
		this.el.addEventListener('click', (e: MouseEvent) =>
		{
			if (!this.placing) return;
			const { px, py } = toLocal(e as any);
			const p = snap(px, py);
			if (!p) return;
			if (!this.multiPlace) this.placed = {};
			this.placed[p.x] = p.y;
			this.render();
			if (this.onPlace) this.onPlace(p);
		});
	}

	/** Activa la colocación de puntos. */
	public enablePlacing(multi: boolean, cb?: (p: PlacedPoint) => void): void
	{
		this.placing = true;
		this.multiPlace = multi;
		this.el.classList.add('interactive');
		if (cb) this.onPlace = cb;
	}

	public disablePlacing(): void
	{
		this.placing = false;
		this.el.classList.remove('interactive');
		this.ghost.setAttribute('visibility', 'hidden');
	}
}

/** Control accesible de colocación por teclado (alternativa al clic en la gráfica). */
import { h } from '../core/dom';
export function pointPad(plot: Plot, opts: { multi: boolean, onPlace?: (p: PlacedPoint) => void }): HTMLElement
{
	let day = 0;
	let level = 3.0;
	const dayLbl = h('b', { class: 'num' });
	const lvlLbl = h('b', { class: 'num' });
	const upd = () => { dayLbl.textContent = `${DAYS_SHORT[day]} (x = ${day})`; lvlLbl.textContent = fmt(level, 1) + ' m'; };
	const step = (dd: number, dl: number) =>
	{
		day = Math.max(0, Math.min(6, day + dd));
		level = Math.round(Math.max(plot.o.yMin, Math.min(plot.o.yMax, level + dl)) * 10) / 10;
		upd();
	};
	const place = () =>
	{
		if (!opts.multi) plot.placed = {};
		plot.placed[day] = level;
		plot.render();
		if (opts.onPlace) opts.onPlace({ x: day, y: level });
		else if (plot.onPlace) plot.onPlace({ x: day, y: level });
	};
	upd();
	const b = (t: string, l: string, f: () => void) => h('button', { type: 'button', class: 'btn small', 'aria-label': l, onclick: f }, t);
	return h('div', { class: 'row small', role: 'group', 'aria-label': 'Colocar punto con botones' },
		h('span', { class: 'muted' }, 'Sin ratón:'),
		b('◀', 'Día anterior', () => step(-1, 0)), dayLbl, b('▶', 'Día siguiente', () => step(1, 0)),
		b('▼', 'Bajar 0,1 m', () => step(0, -0.1)), lvlLbl, b('▲', 'Subir 0,1 m', () => step(0, 0.1)),
		b('Colocar', 'Colocar punto', place));
}
