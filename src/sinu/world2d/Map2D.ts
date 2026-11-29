/**
 * Perfil Bajo: mapa ilustrado 2D del río Sinú (SVG, sin renderizado 3D).
 * Comparte la disposición del mundo 3D (layout.ts), las estaciones y el progreso.
 * Navegación por toque, clic o teclado (Tab + Enter / flechas).
 */
import { s, h, clear } from '../core/dom';
import { STATIONS, StationId, station } from '../data/catalog';
import { STATION_POS, ROADS, BRIDGE, HELI_PAD, PLAYER_SPAWN, riverX, riverHalfWidth, distToRoads, mulberry32 } from '../data/layout';
import { REFERENCE, DAYS_SHORT, DISCLAIMER_SHORT } from '../data/series';
import { stationGlyph } from '../ui/art';
import { StationVisual } from '../world3d/RiverWorld';

const VB = { x: -92, y: -100, w: 205, h: 192 };

export class Map2D
{
	public root: HTMLElement;
	public onEnter: (id: StationId) => void;
	public onFocusStation: (id: StationId | null) => void;
	private svg: SVGSVGElement;
	private nodes: { [id: string]: SVGGElement } = {};
	private token: SVGGElement;
	private beacon: SVGCircleElement;
	private spans: SVGRectElement[] = [];
	private at: { x: number, z: number };
	private moving = false;
	private reduceMotion: boolean;
	private states: { [id: string]: StationVisual } = {};
	public current: StationId | null = null;

	constructor(container: HTMLElement, reduceMotion: boolean, startStation?: StationId)
	{
		this.reduceMotion = reduceMotion;
		this.root = h('div', { class: 'map2d', role: 'application', 'aria-label': 'Mapa del río Sinú. Usa Tab para recorrer las estaciones y Enter para entrar.' });
		this.svg = s('svg', { class: 'map', viewBox: `${VB.x} ${VB.y} ${VB.w} ${VB.h}`, preserveAspectRatio: 'xMidYMid meet' }) as SVGSVGElement;
		this.root.appendChild(this.svg);
		container.appendChild(this.root);
		this.draw();
		const L = startStation ? STATION_POS[startStation] : null;
		this.at = L ? { x: L.ix, z: L.iz } : { x: PLAYER_SPAWN.x, z: PLAYER_SPAWN.z };
		this.current = startStation || null;
		this.placeToken(false);
		this.root.appendChild(this.legend());
		this.root.appendChild(this.levelPanel());
		this.svg.addEventListener('keydown', (e) => this.onKey(e));
	}

	private draw(): void
	{
		const svg = this.svg;
		svg.innerHTML = '';
		const defs = s('defs');
		defs.innerHTML = `
			<radialGradient id="hill" cx="50%" cy="45%" r="55%"><stop offset="0" stop-color="#a7ae6a"/><stop offset="1" stop-color="#a7ae6a" stop-opacity="0"/></radialGradient>
			<linearGradient id="water" x1="0" x2="1"><stop offset="0" stop-color="#2f7b74"/><stop offset=".5" stop-color="#3d8c82"/><stop offset="1" stop-color="#2f7b74"/></linearGradient>
			<pattern id="paper" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#cdd6a8"/><circle cx="1" cy="1" r=".35" fill="#b9c391"/><circle cx="4" cy="4" r=".3" fill="#d9e0b6"/></pattern>
			<filter id="soft"><feGaussianBlur stdDeviation=".6"/></filter>`;
		svg.appendChild(defs);
		svg.appendChild(s('rect', { x: -200, y: -200, width: 400, height: 400, fill: 'url(#paper)' }));
		// Colinas con curvas de nivel
		const hills = [[90, -66, 26], [48, 38, 16], [120, 40, 30], [-120, -100, 35], [-110, 110, 30], [60, 120, 25]];
		for (const [x, z, r] of hills)
		{
			svg.appendChild(s('circle', { cx: x, cy: z, r: r * 1.6, fill: 'url(#hill)' }));
			for (let k = 1; k <= 3; k++) svg.appendChild(s('circle', { cx: x + k, cy: z - k * 0.6, r: r * (1.3 - k * 0.3), fill: 'none', stroke: '#8f9658', 'stroke-width': 0.35, 'stroke-dasharray': '1.5 1.2', opacity: 0.7 }));
		}
		// Río
		const left: string[] = [], right: string[] = [], mid: string[] = [];
		for (let z = -200; z <= 200; z += 3)
		{
			const cx = riverX(z), w = riverHalfWidth(z);
			left.push(`${(cx - w).toFixed(2)},${z}`);
			right.unshift(`${(cx + w).toFixed(2)},${z}`);
			mid.push(`${cx.toFixed(2)},${z}`);
		}
		svg.appendChild(s('polygon', { points: left.concat(right).join(' '), fill: '#a99263', stroke: '#a99263', 'stroke-width': 4, 'stroke-linejoin': 'round' }));
		svg.appendChild(s('polygon', { points: left.concat(right).join(' '), fill: 'url(#water)' }));
		svg.appendChild(s('polyline', { points: mid.join(' '), fill: 'none', stroke: '#9fd0c4', 'stroke-width': 0.7, 'stroke-dasharray': '6 10', class: 'river-flow', opacity: 0.8 }));
		svg.appendChild(s('text', { x: riverX(-85) + 2, y: -85, 'font-size': 5, fill: '#e9f3ee', 'font-style': 'italic', 'font-family': 'Fraunces, serif', transform: `rotate(80 ${riverX(-85) + 2} -85)` }, 'río Sinú'));
		// Árboles
		const rnd = mulberry32(77);
		const trees = s('g', { 'aria-hidden': 'true' });
		for (let i = 0; i < 520; i++)
		{
			const x = VB.x + rnd() * VB.w, z = VB.y + rnd() * VB.h;
			if (Math.abs(x - riverX(z)) < riverHalfWidth(z) + 3 || distToRoads(x, z) < 4) continue;
			if (Object.keys(STATION_POS).some((k) => Math.hypot(x - STATION_POS[k].x, z - STATION_POS[k].z) < STATION_POS[k].pad + 4)) continue;
			const r = 1.4 + rnd() * 1.3;
			trees.appendChild(s('circle', { cx: x + 0.5, cy: z + 0.7, r, fill: '#6f8a43', opacity: 0.45 }));
			trees.appendChild(s('circle', { cx: x, cy: z, r, fill: rnd() < 0.5 ? '#5a8a36' : '#4d7d31' }));
		}
		svg.appendChild(trees);
		// Caminos
		for (const road of ROADS)
		{
			const pts = road.map((p) => p.join(',')).join(' ');
			svg.appendChild(s('polyline', { points: pts, fill: 'none', stroke: '#8d7650', 'stroke-width': 4.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
			svg.appendChild(s('polyline', { points: pts, fill: 'none', stroke: '#c7ad7b', 'stroke-width': 3.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
		}
		// Puente de seis tramos
		const bw = (BRIDGE.x1 - BRIDGE.x0) / BRIDGE.spans;
		for (let i = 0; i < BRIDGE.spans; i++)
		{
			const r = s('rect', { x: BRIDGE.x0 + i * bw, y: BRIDGE.z - 2.5, width: bw - 0.3, height: 5, fill: '#8b7d6b', stroke: '#3a2a1a', 'stroke-width': 0.5 }) as SVGRectElement;
			this.spans.push(r);
			svg.appendChild(r);
		}
		// Helipuerto
		svg.appendChild(s('circle', { cx: HELI_PAD.x, cy: HELI_PAD.z, r: 4.5, fill: '#5d6466', stroke: '#f2c46b', 'stroke-width': 0.8 }));
		svg.appendChild(s('text', { x: HELI_PAD.x, y: HELI_PAD.z + 1.8, 'text-anchor': 'middle', 'font-size': 5, fill: '#f4ecda', 'font-weight': 800 }, 'H'));
		// Rosa de los vientos
		const rose = s('g', { transform: `translate(${VB.x + VB.w - 14} ${VB.y + 16})`, 'aria-hidden': 'true' });
		rose.innerHTML = '<circle r="8" fill="#f4ecda" stroke="#1f1a14" stroke-width=".6"/><path d="M0 -7 L2 0 L0 7 L-2 0Z" fill="#1f1a14"/><path d="M0 -7 L2 0 L-2 0Z" fill="#b4442f"/><text y="-9.5" text-anchor="middle" font-size="4" font-weight="800">N</text>';
		svg.appendChild(rose);

		// Haz del objetivo
		this.beacon = s('circle', { r: 9, fill: 'none', stroke: '#f2b441', 'stroke-width': 1.6, class: 'beacon', style: 'display:none' }) as SVGCircleElement;
		svg.appendChild(this.beacon);

		// Estaciones
		for (const meta of STATIONS)
		{
			const L = STATION_POS[meta.id];
			const g = s('g', { class: 'st-node', transform: `translate(${L.ix} ${L.iz})`, tabindex: 0, role: 'button', 'data-id': meta.id }) as SVGGElement;
			g.appendChild(s('circle', { class: 'halo', r: 16, fill: meta.color, opacity: 0.22 }));
			g.appendChild(s('circle', { class: 'ring-focus', r: 11.5, fill: 'none', stroke: 'transparent', 'stroke-width': 0 }));
			g.appendChild(s('circle', { class: 'body', r: 10, fill: meta.color, stroke: '#1f1a14', 'stroke-width': 1.2 }));
			const glyph = s('g', { fill: 'none', stroke: '#f4ecda', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: 'scale(.62)' });
			glyph.innerHTML = stationGlyph(meta.icon);
			g.appendChild(glyph);
			const badge = s('g', { class: 'badge', transform: 'translate(8 -8)' });
			g.appendChild(badge);
			const label = s('text', { y: 17, 'text-anchor': 'middle', 'font-size': 4.6, 'font-weight': 800, fill: '#1f1a14', stroke: '#f4ecda', 'stroke-width': 1.6, 'paint-order': 'stroke', 'font-family': 'Atkinson Hyperlegible, sans-serif' }, meta.name);
			g.appendChild(label);
			const title = s('title', {}, meta.name);
			g.appendChild(title);
			g.addEventListener('click', () => this.go(meta.id));
			g.addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.go(meta.id); } });
			g.addEventListener('focus', () => { if (this.onFocusStation) this.onFocusStation(meta.id); });
			this.nodes[meta.id] = g;
			svg.appendChild(g);
		}

		// Ficha del jugador
		this.token = s('g', { class: 'player-token', 'aria-hidden': 'true' }) as SVGGElement;
		this.token.innerHTML = '<ellipse cx="0" cy="3.4" rx="3.6" ry="1.4" fill="#000" opacity=".25"/><rect x="-2.6" y="-3" width="5.2" height="6" rx="1.4" fill="#f4ecda" stroke="#1f1a14" stroke-width=".8"/><circle cy="-5.6" r="2.6" fill="#f4ecda" stroke="#1f1a14" stroke-width=".8"/><path d="M-3.4 -6.8 h6.8 l-1 -2.2 h-4.8z" fill="#1f1a14"/><path d="M-3.4 -6.8 h6.8" stroke="#e9a23b" stroke-width=".8"/>';
		svg.appendChild(this.token);
	}

	private legend(): HTMLElement
	{
		const item = (color: string, text: string, ring = false) => h('div', { class: 'row', style: { gap: '.35rem', margin: '.1rem 0' } },
			h('span', { style: { width: '12px', height: '12px', borderRadius: '50%', background: ring ? 'transparent' : color, border: `2px solid ${ring ? color : '#1f1a14'}`, display: 'inline-block' } }), text);
		return h('div', { class: 'map-legend', 'aria-hidden': 'true' },
			h('b', {}, 'Río Sinú · perfil 2D'),
			item('#58b368', 'Completada'), item('#f4ecda', 'Disponible'), item('#8a8f91', 'Bloqueada'), item('#f2b441', 'Siguiente objetivo', true),
			h('div', { class: 'tiny muted' }, 'Toca una estación para viajar y entrar.'));
	}

	private levelPanel(): HTMLElement
	{
		const max = 4.5, H = 46;
		const bars = s('svg', { viewBox: '0 0 140 64', width: '100%', 'aria-hidden': 'true' });
		REFERENCE.forEach((v, i) =>
		{
			const bh = (v / max) * H;
			bars.appendChild(s('rect', { x: 6 + i * 19, y: 52 - bh, width: 13, height: bh, rx: 2, fill: '#2f8a86' }));
			bars.appendChild(s('text', { x: 12.5 + i * 19, y: 62, 'text-anchor': 'middle', 'font-size': 7 }, DAYS_SHORT[i]));
		});
		return h('div', { class: 'level-panel' }, h('b', {}, 'Limnímetro · semana de referencia'), bars, h('div', { class: 'tiny muted' }, DISCLAIMER_SHORT));
	}

	private placeToken(animate: boolean): void
	{
		this.token.style.transition = animate && !this.reduceMotion ? '' : 'none';
		this.token.setAttribute('transform', `translate(${this.at.x + 9} ${this.at.z + 4})`);
		(this.token as any).style.transform = `translate(${this.at.x + 9}px, ${this.at.z + 4}px)`;
	}

	public go(id: StationId): void
	{
		if (this.moving) return;
		const L = STATION_POS[id];
		const dist = Math.hypot(L.ix - this.at.x, L.iz - this.at.z);
		this.at = { x: L.ix, z: L.iz };
		this.current = id;
		if (dist < 1 || this.reduceMotion)
		{
			this.placeToken(false);
			if (this.onEnter) this.onEnter(id);
			return;
		}
		this.moving = true;
		this.placeToken(true);
		setTimeout(() => { this.moving = false; if (this.onEnter) this.onEnter(id); }, 950);
	}

	public focusStation(id: StationId): void
	{
		const n = this.nodes[id];
		if (n) (n as any).focus();
	}

	private onKey(e: KeyboardEvent): void
	{
		const order = STATIONS.map((m) => m.id);
		const active = document.activeElement as Element;
		const cur = active && active.getAttribute ? active.getAttribute('data-id') : null;
		if (!cur) return;
		const i = order.indexOf(cur as StationId);
		if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); this.focusStation(order[(i + 1) % order.length]); }
		if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); this.focusStation(order[(i - 1 + order.length) % order.length]); }
	}

	public setStates(states: { [id: string]: StationVisual }): void
	{
		this.states = states;
		let obj: StationId | null = null;
		const color = { locked: '#8a8f91', open: '#f4ecda', done: '#58b368', objective: '#f2b441' };
		for (const meta of STATIONS)
		{
			const g = this.nodes[meta.id];
			const st = states[meta.id] || 'open';
			const body = g.querySelector('.body');
			body.setAttribute('fill', st === 'locked' ? '#8a8f91' : meta.color);
			g.style.opacity = st === 'locked' ? '0.75' : '1';
			const badge = g.querySelector('.badge');
			clear(badge as any);
			if (st !== 'open')
			{
				const b = s('g');
				b.innerHTML = st === 'done'
					? `<circle r="4" fill="${color.done}" stroke="#1f1a14" stroke-width=".7"/><path d="M-2 0 l1.4 1.5 l2.8 -3" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/>`
					: st === 'locked'
						? '<circle r="4" fill="#1f1a14"/><rect x="-1.8" y="-.6" width="3.6" height="2.8" rx=".5" fill="#f4ecda"/><path d="M-1.1 -.6 v-1 a1.1 1.1 0 0 1 2.2 0 v1" fill="none" stroke="#f4ecda" stroke-width=".7"/>'
						: `<circle r="4" fill="${color.objective}" stroke="#1f1a14" stroke-width=".7"/><text y="1.6" text-anchor="middle" font-size="5" font-weight="900">!</text>`;
				badge.appendChild(b);
			}
			const name = station(meta.id).name;
			g.setAttribute('aria-label', `${name}: ${st === 'done' ? 'completada' : st === 'locked' ? 'bloqueada' : st === 'objective' ? 'siguiente objetivo' : 'disponible'}`);
			if (st === 'objective') obj = meta.id;
		}
		if (obj)
		{
			const L = STATION_POS[obj];
			this.beacon.setAttribute('cx', String(L.ix));
			this.beacon.setAttribute('cy', String(L.iz));
			this.beacon.style.display = '';
		}
		else this.beacon.style.display = 'none';
	}

	public setBridgeRepaired(repaired: boolean[]): void
	{
		this.spans.forEach((r, i) =>
		{
			const ch = REFERENCE[i + 1] - REFERENCE[i];
			r.setAttribute('fill', repaired[i] ? (ch > 0 ? '#5aa36a' : ch < 0 ? '#c9654e' : '#cfc7b4') : '#8b7d6b');
		});
	}

	public dispose(): void
	{
		this.root.remove();
	}
}
