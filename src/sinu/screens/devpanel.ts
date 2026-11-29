/**
 * Panel del modo desarrollador. Todo lo que se haga aquí se guarda en el espacio de
 * partidas de prueba (sinuquest.dev.v2), separado del progreso académico.
 */
import { h, btn, clear } from '../core/dom';
import { STATIONS, activitiesOf } from '../data/catalog';
import { HELI_PAD, CAR_SPAWN } from '../data/layout';
import { saveSettings, Quality } from '../core/settings';
import type { Game } from '../game/Game';

export class DevPanel
{
	public el: HTMLElement;
	private game: Game;
	private keysBox: HTMLElement;
	private info: HTMLElement;
	private t = 0;

	constructor(game: Game)
	{
		this.game = game;
		this.keysBox = h('div', { class: 'key' }, '—');
		this.info = h('div', { class: 'key' }, '');
		this.el = h('aside', { class: 'dev-panel', 'aria-label': 'Panel de desarrollo' });
		document.body.appendChild(this.el);
		this.render();
	}

	private section(title: string, ...nodes: (Node | null)[]): HTMLElement
	{
		return h('div', {}, h('h4', {}, title), ...nodes);
	}

	public render(): void
	{
		const g = this.game;
		const r = g.river;
		clear(this.el);
		this.el.appendChild(h('div', { class: 'row between' }, h('b', {}, 'Modo desarrollador'), btn('×', () => g.toggleDevPanel(), '', { 'aria-label': 'Cerrar panel' })));
		this.el.appendChild(h('div', { class: 'tiny' }, `Partida de prueba: ${g.profile.name} · almacenamiento «${g.store.key}» (separado del progreso académico).`));

		const unlock = h('label', {}, h('input', { type: 'checkbox', checked: g.unlockAll, onchange: (e: Event) => { g.unlockAll = (e.target as HTMLInputElement).checked; g.refreshWorld(); this.render(); } }), ' Desbloquear todo');
		this.el.appendChild(this.section('Navegación', unlock));

		const jump = h('div');
		for (const s of STATIONS)
		{
			jump.appendChild(h('div', { class: 'tiny', style: { marginTop: '.3rem', color: s.color } }, s.name));
			jump.appendChild(h('div', {}, ...activitiesOf(s.id).map((a) => btn(a.id, () => g.openActivity(a.id), '', { title: a.title, 'data-dev-act': a.id }))));
		}
		this.el.appendChild(this.section('Saltar a una actividad', jump));

		this.el.appendChild(this.section('Estaciones',
			h('div', {}, ...STATIONS.map((s) => btn(s.short, () => { if (g.river) g.river.respawnAtStation(s.id); else if (g.map2d) g.map2d.go(s.id); }, '', { title: 'Ir a ' + s.name }))),
			h('div', {}, ...STATIONS.map((s) => btn('✓ ' + s.short, () => g.devCompleteStation(s.id), '', { title: 'Simular estación completa (solo pruebas)' }))),
			btn('Reiniciar partida de prueba', () => { g.devReset(); this.render(); })));

		const q = (quality: Quality, label: string) => btn(label + (g.settings.quality === quality ? ' ●' : ''), () => { g.settings.quality = quality; saveSettings(g.settings); g.reloadWorld(); });
		const gfx: (Node | null)[] = [h('div', {}, q('high', 'Alto'), q('medium', 'Medio'), q('low', 'Bajo 2D'))];
		if (r)
		{
			const w = r.world;
			const toggle = (label: string, get: () => boolean, set: (v: boolean) => void) => h('label', { style: { display: 'block' } }, h('input', { type: 'checkbox', checked: get(), onchange: (e: Event) => set((e.target as HTMLInputElement).checked) }), ' ' + label);
			gfx.push(toggle('Sombras', () => w.params.Shadows, (v) => w.setShadows(v)));
			gfx.push(toggle('FXAA', () => w.params.FXAA, (v) => { w.params.FXAA = v; }));
			gfx.push(toggle('Depurar física (cannon)', () => w.params.Debug_Physics, (v) => w.setDebugPhysics(v)));
			gfx.push(toggle('FPS', () => w.params.Debug_FPS, (v) => { w.params.Debug_FPS = v; const sb = document.getElementById('statsBox') || (w.stats && w.stats.dom); if (sb) { if (!sb.parentElement) document.body.appendChild(sb); (sb as HTMLElement).style.display = v ? 'block' : 'none'; (sb as HTMLElement).style.zIndex = '99'; } }));
			gfx.push(h('label', {}, 'Sol ', h('input', { type: 'range', min: 5, max: 90, value: w.sky.phi, oninput: (e: Event) => { w.sky.phi = Number((e.target as HTMLInputElement).value); } })));
		}
		this.el.appendChild(this.section('Gráficos', ...gfx));

		if (r)
		{
			const w = r.world;
			const cam = h('div', {},
				btn('Cámara libre (Shift+C)', () => { w.inputManager.virtualKey('KeyC', true, true); w.inputManager.virtualKey('KeyC', false, true); }),
				h('label', { style: { display: 'block' } }, 'Distancia ', h('input', { type: 'range', min: 1.2, max: 8, step: 0.1, value: w.cameraOperator.targetRadius, oninput: (e: Event) => w.cameraOperator.setRadius(Number((e.target as HTMLInputElement).value)) })),
				h('label', { style: { display: 'block' } }, 'FOV ', h('input', { type: 'range', min: 50, max: 100, value: w.camera.fov, oninput: (e: Event) => { w.camera.fov = Number((e.target as HTMLInputElement).value); w.camera.updateProjectionMatrix(); } })),
				h('label', { style: { display: 'block' } }, 'Escala de tiempo ', h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: w.timeScaleTarget, oninput: (e: Event) => w.setTimeScale(Number((e.target as HTMLInputElement).value)) })));
			this.el.appendChild(this.section('Cámara', cam));
			const anims = r.player && r.player.animations ? r.player.animations.map((a: any) => a.name) : [];
			this.el.appendChild(this.section('Animaciones (boxman)', h('div', {}, ...anims.map((n: string) => btn(n, () => r.player.setAnimation(n, 0.15))))));
			this.el.appendChild(this.section('Vehículos',
				btn('Traer automóvil', () => r.summonCar()),
				btn('Ir al automóvil', () => { const c = r.car; if (c) r.teleport(c.position.x - 3, c.position.z); else r.teleport(CAR_SPAWN.x + 3, CAR_SPAWN.z); }),
				btn('Ir al helipuerto', () => r.teleport(HELI_PAD.x - 7, HELI_PAD.z))));
			this.el.appendChild(this.section('Prueba de controles', h('div', { class: 'tiny' }, 'Acciones activas del receptor actual:'), this.keysBox, this.info));
		}
		this.el.appendChild(this.section('Pedagogía', h('div', { class: 'tiny' }, 'Las claves de respuesta aparecen bajo cada tarea solo en este modo. Los resultados no cuentan como progreso académico.')));
	}

	public tick(dt: number): void
	{
		this.t -= dt;
		if (this.t > 0) return;
		this.t = 0.15;
		const r = this.game.river;
		if (!r) return;
		const recv: any = r.world.inputManager.inputReceiver;
		const pressed = recv && recv.actions ? Object.keys(recv.actions).filter((k) => recv.actions[k].isPressed) : [];
		this.keysBox.textContent = pressed.length ? pressed.join(' · ') : '(ninguna)';
		const p = r.playerPosition();
		this.info.textContent = `modo ${r.mode} · x ${p.x.toFixed(1)} y ${p.y.toFixed(1)} z ${p.z.toFixed(1)} · cerca: ${r.near || '—'} · ${r.perfInfo().fps} fps · resolución ×${r.perfInfo().pixelRatio}`;
	}

	public dispose(): void { this.el.remove(); }
}
