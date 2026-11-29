/** HUD del recorrido: objetivo, avance, botones rápidos, aviso de interacción, minimapa y avisos. */
import { h, icon, clear } from '../core/dom';
import { progressRing } from '../ui/art';
import { ControlRow } from '../../ts/world/World';
import { STATIONS } from '../data/catalog';
import { STATION_POS, ROADS, BRIDGE, WORLD_HALF, riverX, riverHalfWidth, terrainHeight } from '../data/layout';
import { StationVisual } from '../world3d/RiverWorld';

export interface HudHandlers
{
	progress(): void;
	map(): void;
	tracer(): void;
	contents(): void;
	settings(): void;
	fullscreen(): void;
	pause(): void;
	interact(): void;
	dev?(): void;
}

export class Hud
{
	public root: HTMLElement;
	private objTxt: HTMLElement;
	private objDist: HTMLElement;
	private ringBtn: HTMLButtonElement;
	private prompt: HTMLElement;
	private promptTxt: HTMLElement;
	private promptKey: HTMLElement;
	private controls: HTMLElement;
	private toasts: HTMLElement;
	private fsBtn: HTMLButtonElement;
	public minimap: Minimap | null = null;
	private touch: boolean;

	constructor(handlers: HudHandlers, opts: { minimap: boolean, dev: boolean, touch: boolean, is2D: boolean })
	{
		this.touch = opts.touch;
		this.objTxt = h('div', { class: 'txt' }, '');
		this.objDist = h('div', { class: 'dist' }, '');
		this.ringBtn = h('button', { class: 'ring-btn', type: 'button', title: 'Mi avance (P)', 'aria-label': 'Mi avance' }) as HTMLButtonElement;
		this.ringBtn.addEventListener('click', () => handlers.progress());
		const objective = h('div', { class: 'objective', role: 'status', 'aria-live': 'polite' }, h('div', { class: 'lbl' }, 'Objetivo'), this.objTxt, this.objDist);
		const hb = (name: string, label: string, key: string, fn: () => void) =>
			h('button', { class: 'hud-btn', type: 'button', title: `${label}${key ? ' (' + key + ')' : ''}`, 'aria-label': label, onclick: fn }, icon(name, 22), key ? h('span', { class: 'k', 'aria-hidden': 'true' }, key) : null) as HTMLButtonElement;
		this.fsBtn = hb('full', 'Pantalla completa', '', handlers.fullscreen);
		const buttons = h('div', { class: 'hud-buttons' },
			hb('map', opts.is2D ? 'Lista de estaciones' : 'Mapa y viaje rápido', 'M', handlers.map),
			hb('tracer', 'Trazador matemático', 'T', handlers.tracer),
			hb('book', 'Casa de los Saberes', 'B', handlers.contents),
			hb('gear', 'Configuración', '', handlers.settings),
			this.fsBtn,
			hb('pause', 'Pausa', 'Esc', handlers.pause),
			opts.dev && handlers.dev ? hb('wrench', 'Panel de desarrollo', '`', handlers.dev) : null);
		const right = h('div', { class: 'hud-top-right' }, buttons);
		if (opts.minimap && !opts.is2D)
		{
			this.minimap = new Minimap();
			right.appendChild(this.minimap.el);
		}
		this.promptKey = h('span', { class: 'key' }, 'E');
		this.promptTxt = h('span', {}, '');
		this.prompt = h('button', { class: 'prompt', type: 'button', onclick: () => handlers.interact() }, this.promptKey, this.promptTxt);
		this.controls = h('div', { class: 'controls-help', 'aria-label': 'Controles' });
		this.controls.style.display = 'none';
		this.toasts = h('div', { class: 'toast-area', role: 'status', 'aria-live': 'polite' });
		this.root = h('div', { class: 'hud' }, h('div', { class: 'hud-top-left' }, this.ringBtn, objective), right, this.prompt, this.controls, this.toasts);
		document.body.appendChild(this.root);
		this.setProgress(0);
	}

	public setObjective(text: string, dist?: string): void
	{
		this.objTxt.textContent = text;
		this.objDist.textContent = dist || '';
	}

	public setDistance(dist: string): void
	{
		if (this.objDist.textContent !== dist) this.objDist.textContent = dist;
	}

	public setProgress(pct: number): void
	{
		clear(this.ringBtn);
		this.ringBtn.appendChild(progressRing(pct, 54, '#e9a23b'));
		this.ringBtn.appendChild(h('span', { class: 'pct' }, Math.round(pct * 100) + '%'));
		this.ringBtn.setAttribute('aria-label', `Mi avance: ${Math.round(pct * 100)} %`);
	}

	public setPrompt(text: string | null, locked = false): void
	{
		if (!text) { this.prompt.classList.remove('show'); return; }
		this.promptKey.textContent = this.touch ? '👆' : 'E';
		this.promptTxt.textContent = text;
		this.prompt.classList.toggle('locked', locked);
		this.prompt.classList.add('show');
	}

	public setControls(rows: ControlRow[], visible: boolean): void
	{
		clear(this.controls);
		for (const r of rows)
		{
			const keys = r.keys.map((k) => (k === '+' || k === 'o' || k === 'or') ? h('span', {}, k === '+' ? '+' : 'o') : h('kbd', {}, k));
			this.controls.appendChild(h('div', { class: 'r' }, ...keys, h('span', {}, r.desc)));
		}
		this.controls.style.display = visible && rows.length && !this.touch ? '' : 'none';
	}

	public get controlsVisible(): boolean { return this.controls.style.display !== 'none'; }

	public setFullscreenIcon(on: boolean): void
	{
		clear(this.fsBtn);
		this.fsBtn.appendChild(icon(on ? 'unfull' : 'full', 22));
	}

	public toast(msg: string, kind: 'unlock' | 'info' | 'ok' = 'info'): void
	{
		const t = h('div', { class: 'toast ' + (kind === 'unlock' ? 'unlock' : '') }, icon(kind === 'unlock' ? 'star' : kind === 'ok' ? 'check' : 'pin', 18), msg);
		this.toasts.appendChild(t);
		setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .4s'; }, 3800);
		setTimeout(() => t.remove(), 4300);
	}

	public setVisible(v: boolean): void
	{
		this.root.style.display = v ? '' : 'none';
	}

	public dispose(): void
	{
		this.root.remove();
	}
}

/** Minimapa circular orientado al norte con el jugador centrado. */
export class Minimap
{
	public el: HTMLElement;
	private canvas: HTMLCanvasElement;
	private ctx: CanvasRenderingContext2D;
	private base: HTMLCanvasElement;
	private states: { [id: string]: StationVisual } = {};
	private readonly PX = 2;   // píxeles por metro en la imagen base

	constructor()
	{
		this.canvas = h('canvas', { width: 300, height: 300, 'aria-hidden': 'true' }) as HTMLCanvasElement;
		this.ctx = this.canvas.getContext('2d');
		this.el = h('div', { class: 'minimap', title: 'Minimapa (el norte arriba)' }, this.canvas);
		this.base = this.renderBase();
	}

	private renderBase(): HTMLCanvasElement
	{
		const size = WORLD_HALF * 2 * this.PX;
		const c = document.createElement('canvas');
		c.width = size; c.height = size;
		const g = c.getContext('2d');
		const img = g.createImageData(size / 4, size / 4);
		for (let j = 0; j < size / 4; j++)
		{
			for (let i = 0; i < size / 4; i++)
			{
				const x = -WORLD_HALF + (i * 4) / this.PX, z = -WORLD_HALF + (j * 4) / this.PX;
				const hgt = terrainHeight(x, z);
				const k = (j * (size / 4) + i) * 4;
				const t = Math.max(0, Math.min(1, hgt / 14));
				img.data[k] = 86 + t * 70; img.data[k + 1] = 128 + t * 30; img.data[k + 2] = 62 + t * 20; img.data[k + 3] = 255;
			}
		}
		const tmp = document.createElement('canvas');
		tmp.width = size / 4; tmp.height = size / 4;
		tmp.getContext('2d').putImageData(img, 0, 0);
		g.imageSmoothingEnabled = true;
		g.drawImage(tmp, 0, 0, size, size);
		const P = (x: number, z: number): [number, number] => [(x + WORLD_HALF) * this.PX, (z + WORLD_HALF) * this.PX];
		// Río
		g.fillStyle = '#3d8c82';
		g.beginPath();
		for (let z = -WORLD_HALF; z <= WORLD_HALF; z += 2) { const [px, pz] = P(riverX(z) - riverHalfWidth(z), z); z === -WORLD_HALF ? g.moveTo(px, pz) : g.lineTo(px, pz); }
		for (let z = WORLD_HALF; z >= -WORLD_HALF; z -= 2) { const [px, pz] = P(riverX(z) + riverHalfWidth(z), z); g.lineTo(px, pz); }
		g.fill();
		// Caminos
		g.strokeStyle = '#d8c194'; g.lineWidth = 3.4 * this.PX; g.lineCap = 'round'; g.lineJoin = 'round';
		for (const road of ROADS)
		{
			g.beginPath();
			road.forEach((p, i) => { const [px, pz] = P(p[0], p[1]); i ? g.lineTo(px, pz) : g.moveTo(px, pz); });
			g.stroke();
		}
		g.fillStyle = '#7a5230';
		const [bx0, bz] = P(BRIDGE.x0, BRIDGE.z), [bx1] = P(BRIDGE.x1, BRIDGE.z);
		g.fillRect(bx0, bz - 2.6 * this.PX, bx1 - bx0, 5.2 * this.PX);
		return c;
	}

	public setStates(states: { [id: string]: StationVisual }): void { this.states = states; }

	public draw(px: number, pz: number, heading: number): void
	{
		const g = this.ctx;
		const W = this.canvas.width;
		const scale = 1.6;   // zoom
		g.save();
		g.clearRect(0, 0, W, W);
		g.translate(W / 2, W / 2);
		g.scale(scale, scale);
		g.translate(-(px + WORLD_HALF) * this.PX, -(pz + WORLD_HALF) * this.PX);
		g.drawImage(this.base, 0, 0);
		const col: Record<StationVisual, string> = { locked: '#8a8f91', open: '#f4ecda', done: '#58b368', objective: '#f2b441' };
		for (const meta of STATIONS)
		{
			const L = STATION_POS[meta.id];
			const x = (L.ix + WORLD_HALF) * this.PX, z = (L.iz + WORLD_HALF) * this.PX;
			const st = this.states[meta.id] || 'open';
			g.beginPath(); g.arc(x, z, 7, 0, Math.PI * 2);
			g.fillStyle = meta.color; g.fill();
			g.lineWidth = st === 'objective' ? 4 : 2.2; g.strokeStyle = col[st]; g.stroke();
		}
		g.restore();
		// Indicador de la estación objetivo fuera del minimapa
		for (const meta of STATIONS)
		{
			if (this.states[meta.id] !== 'objective') continue;
			const L = STATION_POS[meta.id];
			const dx = (L.ix - px) * this.PX * scale, dz = (L.iz - pz) * this.PX * scale;
			const r = Math.hypot(dx, dz);
			if (r > W / 2 - 14)
			{
				const a = Math.atan2(dz, dx);
				g.save();
				g.translate(W / 2 + Math.cos(a) * (W / 2 - 16), W / 2 + Math.sin(a) * (W / 2 - 16));
				g.rotate(a);
				g.fillStyle = '#f2b441'; g.strokeStyle = '#1f1a14'; g.lineWidth = 2;
				g.beginPath(); g.moveTo(10, 0); g.lineTo(-6, -8); g.lineTo(-6, 8); g.closePath(); g.fill(); g.stroke();
				g.restore();
			}
		}
		// Jugador
		g.save();
		g.translate(W / 2, W / 2);
		g.rotate(heading);
		g.fillStyle = '#f4ecda'; g.strokeStyle = '#1f1a14'; g.lineWidth = 3;
		g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 10); g.lineTo(0, 5); g.lineTo(-10, 10); g.closePath(); g.fill(); g.stroke();
		g.restore();
		// Norte
		g.fillStyle = '#1f1a14'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center';
		g.fillText('N', W / 2, 24);
	}
}
