/**
 * Orquestador de una partida: implementa GameContext para las actividades y une
 * el mundo (3D sobre Sketchbook o mapa 2D), la interfaz, SINU-01 y el progreso.
 */
import { h, btn, icon, clear, isTouchDevice, download } from '../core/dom';
import { Settings, saveSettings, Quality } from '../core/settings';
import { AudioEngine } from '../core/audio';
import { Store } from '../core/store';
import { toggleFullscreen, isFullscreen, fullscreenHelpText } from '../core/fullscreen';
import { Assistant } from '../ui/assistant';
import { Overlays, Panel } from '../ui/overlay';
import { GameContext, Runner } from '../activities/framework';
import { RENDERERS } from '../activities';
import { STATIONS, StationId, station, activity, activitiesOf, ACTIVITIES } from '../data/catalog';
import { STATION_POS, HELI_PAD } from '../data/layout';
import {
	Profile, markOpened, isComplete, activityUnlocked, stationUnlocked, stationComplete, stationProgress, nextStation,
	overallProgress, isSolved, logEvent, completeActivity, newProfile,
} from './progress';
import { RiverWorld, StationVisual, ControlMode } from '../world3d/RiverWorld';
import { Map2D } from '../world2d/Map2D';
import { Hud } from '../screens/hud';
import { TouchControls } from '../screens/touch';
import { openStationPanel, StationPanelHost } from '../screens/station';
import { openSettings } from '../screens/settings';
import { openCredits } from '../screens/credits';
import { openTeacherReport } from '../screens/teacher';
import { studentReport } from '../ui/report';
import { bitacoraView } from '../activities/lab';
import { DevPanel } from '../screens/devpanel';
import { ControlRow } from '../../ts/world/World';

export interface GameOptions
{
	settings: Settings;
	audio: AudioEngine;
	assistant: Assistant;
	overlays: Overlays;
	store: Store;
	profile: Profile;
	dev: boolean;
	assetsPath: string;
	onExitToMenu(): void;
	onReload(resume: boolean): void;
}

const TIPS = [
	'La variación entre dos días es valor final − valor inicial.',
	'El rango compara los extremos; el cambio neto compara el primer y el último día.',
	'Una tasa media se mide en m/día: cambio total ÷ días transcurridos.',
	'Entre dos registros no hay mediciones: un modelo solo puede estimar.',
	'Equivocarse y reintentar es parte de aprender: SINU-01 da pistas, nunca respuestas.',
	'Los datos de Sinú Quest son simulados con fines educativos.',
];

export class Game implements GameContext, StationPanelHost
{
	public profile: Profile;
	public dev: boolean;
	public settings: Settings;
	public audio: AudioEngine;
	public assistant: Assistant;
	public overlays: Overlays;
	public store: Store;
	public unlockAll: boolean;
	public river: RiverWorld | null = null;
	public map2d: Map2D | null = null;
	public hud: Hud | null = null;
	public touch: TouchControls | null = null;
	public devPanel: DevPanel | null = null;
	public mode: '3d' | '2d' | 'none' = 'none';
	public assetsPath: string;
	private opts: GameOptions;
	private stationView: { id: StationId, panel: Panel, render: () => void } | null = null;
	private knownUnlocked = new Set<string>();
	private loadingEl: HTMLElement | null = null;
	private controlRows: ControlRow[] = [];
	private keyHandler: (e: KeyboardEvent) => void;
	private fsHandler: () => void;
	private lastMode: ControlMode = 'loading';
	private distTimer = 0;
	private mapTimer = 0;
	private nearShownFor: string | null = null;
	private disposed = false;

	constructor(opts: GameOptions)
	{
		this.opts = opts;
		this.profile = opts.profile;
		this.dev = opts.dev;
		this.settings = opts.settings;
		this.audio = opts.audio;
		this.assistant = opts.assistant;
		this.overlays = opts.overlays;
		this.store = opts.store;
		this.assetsPath = opts.assetsPath;
		this.unlockAll = opts.dev;
		this.knownUnlocked = this.unlockedSet();
	}

	/* ================================================================== */
	/* GameContext                                                         */
	/* ================================================================== */

	public save(): void { this.store.save(); }

	public toast(msg: string, kind: 'unlock' | 'info' | 'ok' = 'info'): void
	{
		if (this.hud) this.hud.toast(msg, kind);
		else this.assistant.say(msg, { priority: 'high', speak: false, duration: 4000 });
	}

	public experimentalSeries(): number[] { return this.profile.experimental; }

	public lockReason(id: string): string
	{
		const p = this.profile;
		const st = STATIONS.find((s) => s.id === id);
		const stationId = st ? st.id : activity(id).station;
		if (!stationUnlocked(p, stationId, this.unlockAll))
		{
			const missing = station(stationId).requires.filter((r) => !stationComplete(p, r)).map((r) => station(r).name);
			return `Para abrir ${station(stationId).name} completa primero: ${missing.join(', ')}.`;
		}
		if (st) return '';
		const req = (activity(id).requires || []).filter((r) => !isComplete(p, r)).map((r) => activity(r).title);
		return req.length ? `Primero completa: ${req.join(', ')}.` : '';
	}

	public openActivity(id: string): void
	{
		const meta = activity(id);
		const p = this.profile;
		if (!activityUnlocked(p, id, this.unlockAll))
		{
			this.audio.play('wrong');
			this.overlays.alert('Aún no disponible', this.lockReason(id));
			return;
		}
		const st = station(meta.station);
		const panel = this.overlays.open({ title: meta.title, kicker: `${st.name} · ${meta.block}`, color: st.color, width: 'wide' });
		panel.panel.setAttribute('data-activity', id);
		markOpened(p, id);
		this.save();
		const r = new Runner(this, meta, panel);
		try
		{
			RENDERERS[id](r);
		}
		catch (e)
		{
			console.error(e);
			panel.body.appendChild(h('div', { class: 'feedback bad show' }, 'Ocurrió un error al abrir esta actividad. Tu progreso está guardado. Detalle técnico: ' + (e as Error).message));
		}
		panel.disposers.push(() => { this.refreshStationView(); this.refreshWorld(); });
	}

	public openStation(id: StationId): void
	{
		if (this.stationView && this.stationView.id === id && this.overlays.stack.indexOf(this.stationView.panel) >= 0)
		{
			this.stationView.render();
			return;
		}
		const p = this.profile;
		if (this.river) this.river.lastStation = id;
		p.world.lastStation = id;
		logEvent(p, 'station', undefined, { id });
		this.save();
		const v = openStationPanel(this, id);
		this.stationView = { id, panel: v.panel, render: v.render };
		v.panel.disposers.push(() => { if (this.stationView && this.stationView.panel === v.panel) this.stationView = null; });
		// Primera visita: orientación breve de SINU-01
		const flag = 'visit-' + id;
		if (!p.flags[flag])
		{
			p.flags[flag] = true;
			if (id === 'base' && !isComplete(p, 'diagnostico')) this.assistant.say('Empieza por el diagnóstico: cinco retos sin ayudas. No es una nota; sirve para ver tu punto de partida.', { priority: 'high' });
			else if (id === 'laboratorio') this.assistant.say('En el laboratorio primero predices y luego experimentas. Una predicción equivocada no cuenta como error: es información.', { priority: 'normal' });
			else if (id === 'observatorio') this.assistant.say('El observatorio es opcional. Aquí los modelos se comparan con los datos; recuerda que un modelo no es una medición.', { priority: 'normal' });
		}
	}

	public onActivityCompleted(id: string, first: boolean): void
	{
		const p = this.profile;
		const meta = activity(id);
		if (first)
		{
			logEvent(p, 'complete', id);
			if (meta.kind !== 'diagnostic') this.toast('Completaste: ' + meta.title, 'ok');
			const st = meta.station;
			if (stationComplete(p, st) && !p.flags['done-' + st] && !station(st).optional)
			{
				p.flags['done-' + st] = true;
				this.audio.play('unlock');
				this.toast(`¡${station(st).name} completa!`, 'unlock');
			}
			const now = this.unlockedSet();
			for (const s of STATIONS)
			{
				if (now.has(s.id) && !this.knownUnlocked.has(s.id))
				{
					this.toast(`Nueva estación disponible: ${s.name}`, 'unlock');
					this.assistant.say(this.mode === '3d' ? `${s.name} ya está disponible. Sigue el haz dorado o usa el mapa (M).` : `${s.name} ya está disponible en el mapa.`, { priority: 'high' });
				}
			}
			this.knownUnlocked = now;
			if (id === 'diagnostico') this.assistant.say('Diagnóstico registrado. Ahora sí: las actividades de la Base Sinú tienen pistas y reintentos.', { priority: 'high' });
			if (id === 'informe') this.assistant.say('Informe entregado. Gracias por cuidar el río con datos. El observatorio y la casa siguen abiertos.', { priority: 'high' });
		}
		this.save();
		this.refreshWorld();
	}

	public nextActivityAfter(id: string): string | null
	{
		const p = this.profile;
		const meta = activity(id);
		const acts = activitiesOf(meta.station).filter((a) => a.kind !== 'tool' && a.kind !== 'explore');
		const i = acts.findIndex((a) => a.id === id);
		const ordered = acts.slice(i + 1).concat(acts.slice(0, i));
		const n = ordered.find((a) => !isComplete(p, a.id) && activityUnlocked(p, a.id, this.unlockAll));
		return n ? n.id : null;
	}

	/* ================================================================== */
	/* Mundo                                                               */
	/* ================================================================== */

	public enter(): void
	{
		const q = this.settings.quality;
		this.overlays.onChange = (open) => this.onOverlayChange(open);
		this.overlays.onSound = (s) => this.audio.play(s);
		this.assistant.onAvatarClick = () => this.assistantMenu();
		this.keyHandler = (e) => this.onKey(e);
		document.addEventListener('keydown', this.keyHandler);
		this.fsHandler = () => { if (this.hud) this.hud.setFullscreenIcon(isFullscreen()); };
		document.addEventListener('fullscreenchange', this.fsHandler);
		document.addEventListener('webkitfullscreenchange', this.fsHandler);
		if (q === 'low') this.enter2D();
		else this.enter3D(q);
		this.audio.startAmbient();
	}

	private useTouch(): boolean
	{
		const t = this.settings.touchControls;
		return t === 'always' || (t === 'auto' && isTouchDevice());
	}

	private makeHud(is2D: boolean): void
	{
		this.hud = new Hud({
			progress: () => this.openProgress(),
			map: () => this.openMap(),
			tracer: () => this.openActivity('trazador'),
			contents: () => this.openStation('casa'),
			settings: () => this.openSettings(),
			fullscreen: () => this.fullscreen(),
			pause: () => this.openPause(),
			interact: () => this.interact(),
			dev: () => this.toggleDevPanel(),
		}, { minimap: this.settings.minimap, dev: this.dev, touch: this.useTouch(), is2D });
		this.hud.setFullscreenIcon(isFullscreen());
	}

	private enter3D(q: Quality): void
	{
		this.mode = '3d';
		this.showLoading();
		const container = h('div', { id: 'world3d' });
		document.body.appendChild(container);
		let river: RiverWorld;
		try
		{
			river = new RiverWorld({
				quality: q === 'high' ? 'high' : 'medium', dev: this.dev, container, assetsPath: this.assetsPath,
				cameraSensitivity: this.settings.cameraSensitivity, invertY: this.settings.invertY,
				spawnStation: this.profile.world.lastStation,
			});
		}
		catch (e)
		{
			console.error(e);
			container.remove();
			this.hideLoading();
			this.overlays.alert('3D no disponible', 'Este dispositivo no pudo iniciar el mundo 3D (WebGL). Se usará el perfil Bajo (2D) con el mismo progreso.').then(() =>
			{
				this.settings.quality = 'low'; saveSettings(this.settings);
				this.enter2D();
			});
			return;
		}
		this.river = river;
		this.makeHud(false);
		river.onProgress = (pct) => this.setLoading(pct);
		river.onError = (msg) => this.setLoadingTip('Problema de carga: ' + msg);
		river.onControls = (rows) => { this.controlRows = rows; this.updateControlsHelp(); };
		river.onNear = (id) => this.onNear(id);
		river.onSplash = () =>
		{
			this.audio.play('splash');
			this.assistant.say('¡Al agua no! El río es para medirlo, no para nadarlo. Te devolví a la orilla.', { priority: 'normal' });
		};
		river.onFrame = (dt) => this.frame(dt);
		river.onSlow = () =>
		{
			const next = this.settings.quality === 'high' ? 'Medio' : 'Bajo (2D)';
			this.assistant.say(`Tu equipo va algo lento con este perfil gráfico. Si lo notas pesado, cambia a ${next} en Configuración: tu progreso se conserva.`, { priority: 'normal' });
		};
		const watchdog = setTimeout(() =>
		{
			if (river.ready || this.disposed) return;
			this.setLoadingTip('La carga está tardando. Si continúa, puedes cambiar al perfil Bajo (2D) desde Configuración.');
		}, 30000);
		river.onReady = () =>
		{
			clearTimeout(watchdog);
			this.hideLoading();
			if (this.useTouch())
			{
				this.touch = new TouchControls({
					key: (code, pressed) => river.world.inputManager.virtualKey(code, pressed),
					look: (dx, dy) => river.world.inputManager.virtualLook(dx, dy),
					interact: () => this.interact(),
				}, this.settings.cameraSensitivity);
				this.assistant.setRaised(true);
			}
			this.refreshWorld();
			this.intro();
			if (this.dev) this.toggleDevPanel();
		};
	}

	private enter2D(): void
	{
		this.mode = '2d';
		const map = new Map2D(document.body, this.settings.reduceMotion, this.profile.world.lastStation);
		this.map2d = map;
		map.onEnter = (id) => this.interactStation(id);
		this.makeHud(true);
		this.refreshWorld();
		this.intro();
		if (this.dev) this.toggleDevPanel();
	}

	private onOverlayChange(open: boolean): void
	{
		if (this.river) this.river.setSuspended(open);
		if (this.touch) this.touch.setVisible(!open);
		if (open && document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
		this.assistant.setRaised(!open && (!!this.touch || (this.hud ? this.hud.controlsVisible : false)));
	}

	private frame(dt: number): void
	{
		const r = this.river;
		if (!r || !r.ready) return;
		const mode = r.mode;
		if (mode !== this.lastMode)
		{
			this.lastMode = mode;
			if (this.touch) this.touch.setMode(mode);
			if (mode === 'car' && !this.profile.flags.carTip) { this.profile.flags.carTip = true; this.assistant.say('Conducir es solo para desplazarte: la velocidad no cuenta para tu aprendizaje. Con F te bajas.', { priority: 'normal' }); }
			if (mode === 'heli' && !this.profile.flags.heliTip) { this.profile.flags.heliTip = true; this.assistant.say('Desde el aire se ve todo el valle. Aterriza cerca de una estación y bájate con F para entrar.', { priority: 'normal' }); }
		}
		const pos = r.playerPosition();
		// Minimapa a ~20 Hz: redibujar el canvas 2D en cada cuadro es caro en móviles.
		this.mapTimer -= dt;
		if (this.mapTimer <= 0 && this.hud && this.hud.minimap) { this.mapTimer = 0.05; this.hud.minimap.draw(pos.x, pos.z, r.heading()); }
		this.distTimer -= dt;
		if (this.distTimer <= 0 && this.hud)
		{
			this.distTimer = 0.4;
			const obj = this.objectiveStation();
			if (obj)
			{
				const L = STATION_POS[obj];
				const d = Math.hypot(L.ix - pos.x, L.iz - pos.z);
				this.hud.setDistance(d < 6 ? 'Has llegado' : `a ${Math.round(d)} m`);
			}
			else this.hud.setDistance('');
			// Intensidad del sonido del río según la distancia al cauce
			this.audio.setRiverIntensity(1);
		}
		if (this.devPanel) this.devPanel.tick(dt);
	}

	private onNear(id: StationId | null): void
	{
		if (!this.hud) return;
		if (!id) { this.hud.setPrompt(null); if (this.touch) this.touch.setInteract(false); return; }
		const unlocked = stationUnlocked(this.profile, id, this.unlockAll);
		const name = station(id).name;
		this.hud.setPrompt(unlocked ? `Entrar: ${name}` : `${name} · bloqueada`, !unlocked);
		if (this.touch) this.touch.setInteract(true);
		this.audio.play('pop');
		if (!unlocked && this.nearShownFor !== id)
		{
			this.nearShownFor = id;
			this.assistant.say(this.lockReason(id), { priority: 'normal' });
		}
	}

	private interact(): void
	{
		if (this.overlays.isOpen) return;
		if (this.river)
		{
			const id = this.river.near;
			if (!id) return;
			this.interactStation(id);
		}
	}

	private interactStation(id: StationId): void
	{
		this.audio.unlock();
		if (!stationUnlocked(this.profile, id, this.unlockAll))
		{
			this.audio.play('wrong');
			this.overlays.alert(station(id).name + ' · bloqueada', this.lockReason(id));
			return;
		}
		this.openStation(id);
	}

	private onKey(e: KeyboardEvent): void
	{
		const target = e.target as HTMLElement;
		if (target && target.closest && target.closest('input,textarea,select,[contenteditable]')) return;
		if (this.overlays.isOpen) return;
		const k = e.key;
		const mode = this.river ? this.river.mode : 'foot';
		if ((k === 'e' || k === 'E') && mode !== 'heli' && !e.repeat) { this.interact(); return; }
		if (e.shiftKey) return;
		if (k === 'm' || k === 'M') { e.preventDefault(); this.openMap(); }
		else if (k === 't' || k === 'T') { e.preventDefault(); this.openActivity('trazador'); }
		else if (k === 'b' || k === 'B') { e.preventDefault(); this.openStation('casa'); }
		else if (k === 'p' || k === 'P') { e.preventDefault(); this.openProgress(); }
		else if (k === 'Escape') { e.preventDefault(); this.openPause(); }
		else if ((k === '`' || k === 'º' || k === '|') && this.dev) { e.preventDefault(); this.toggleDevPanel(); }
		else if (k === 'h' || k === 'H') { this.assistantMenu(); }
	}

	/* ================================================================== */
	/* Estado del recorrido                                                */
	/* ================================================================== */

	private unlockedSet(): Set<string>
	{
		const s = new Set<string>();
		for (const st of STATIONS) if (stationUnlocked(this.profile, st.id, false)) s.add(st.id);
		return s;
	}

	public objectiveStation(): StationId | null
	{
		const p = this.profile;
		if (!isComplete(p, 'diagnostico')) return 'base';
		return nextStation(p);
	}

	public stationVisuals(): { [id: string]: StationVisual }
	{
		const p = this.profile;
		const obj = this.objectiveStation();
		const out: { [id: string]: StationVisual } = {};
		for (const s of STATIONS)
		{
			const unlocked = stationUnlocked(p, s.id, this.unlockAll);
			out[s.id] = !unlocked ? 'locked' : stationComplete(p, s.id) ? 'done' : s.id === obj ? 'objective' : 'open';
		}
		return out;
	}

	public refreshWorld(): void
	{
		if (this.disposed) return;
		const p = this.profile;
		const vis = this.stationVisuals();
		const repaired = [0, 1, 2, 3, 4, 5].map((i) => isSolved(p, 'intervalos', 'tramo' + i));
		if (this.river) { this.river.setStationStates(vis); this.river.setBridgeRepaired(repaired); }
		if (this.map2d) { this.map2d.setStates(vis); this.map2d.setBridgeRepaired(repaired); }
		if (this.hud)
		{
			if (this.hud.minimap) this.hud.minimap.setStates(vis);
			this.hud.setProgress(overallProgress(p));
			const obj = this.objectiveStation();
			let text: string;
			if (!isComplete(p, 'diagnostico')) text = this.mode === '3d' ? 'Ve a la Base Sinú (sigue el haz dorado) y presenta el diagnóstico inicial' : 'Toca la Base Sinú y presenta el diagnóstico inicial';
			else if (obj)
			{
				const pr = stationProgress(p, obj);
				text = `${station(obj).name}: ${pr.done} de ${pr.total} actividades`;
			}
			else text = p.report.deliveredAt ? 'Ruta completa. Explora el Observatorio (opcional) o la Casa de los Saberes' : 'Entrega tu informe en el Mirador';
			this.hud.setObjective(text);
		}
	}

	private refreshStationView(): void
	{
		if (this.stationView && this.overlays.stack.indexOf(this.stationView.panel) >= 0) this.stationView.render();
	}

	private updateControlsHelp(): void
	{
		if (!this.hud) return;
		this.hud.setControls(this.controlRows, this.settings.showControlsHelp);
		this.assistant.setRaised(!this.overlays.isOpen && (!!this.touch || this.hud.controlsVisible));
	}

	/* ================================================================== */
	/* Paneles                                                             */
	/* ================================================================== */

	public openMap(): void
	{
		const p = this.profile;
		const panel = this.overlays.open({ title: this.mode === '3d' ? 'Mapa y viaje rápido' : 'Estaciones', kicker: 'Río Sinú', width: 'normal' });
		const vis = this.stationVisuals();
		const list = h('div', { class: 'stack' });
		for (const s of STATIONS)
		{
			const pr = stationProgress(p, s.id);
			const v = vis[s.id];
			const label = { locked: 'Bloqueada', open: 'Disponible', done: 'Completada', objective: 'Siguiente objetivo' }[v];
			list.appendChild(h('div', { class: 'row between', style: { borderBottom: '1px dashed var(--paper-3)', padding: '.4rem 0' } },
				h('div', {}, h('span', { style: { display: 'inline-block', width: '12px', height: '12px', borderRadius: '50%', background: s.color, marginRight: '.4rem' } }), h('b', {}, s.name), s.optional ? h('span', { class: 'muted small' }, ' (opcional)') : null,
					h('div', { class: 'small muted' }, `${label} · ${pr.done}/${pr.total}`)),
				h('div', { class: 'row' },
					v !== 'locked' ? btn(this.mode === '3d' ? 'Viajar' : 'Ir', () =>
					{
						panel.close();
						if (this.river) { this.river.respawnAtStation(s.id); this.audio.play('whoosh'); }
						else if (this.map2d) this.map2d.go(s.id);
					}, 'btn small primary', { 'data-travel': s.id }) : h('span', { class: 'small muted' }, icon('lock', 16)))));
		}
		panel.body.appendChild(h('p', { class: 'small muted' }, this.mode === '3d'
			? 'El viaje rápido te lleva junto a la consola de la estación. Caminar, conducir o volar es opcional: el tiempo de recorrido nunca cuenta para el aprendizaje.'
			: 'Elige una estación para viajar hasta ella.'));
		panel.body.appendChild(list);
		if (this.river) panel.body.appendChild(h('div', { class: 'row', style: { marginTop: '1rem' } },
			btn('Ir al helipuerto', () => { panel.close(); this.river.teleport(HELI_PAD.x - 7, HELI_PAD.z); }, 'btn small'),
			btn('Traer el automóvil', () => { panel.close(); this.river.summonCar(); this.toast('El automóvil está a tu lado. Súbete con F.'); }, 'btn small')));
	}

	public openProgress(): void
	{
		const p = this.profile;
		const panel = this.overlays.open({ title: 'Mi avance', kicker: p.name + (p.group ? ' · ' + p.group : ''), width: 'wide' });
		panel.body.appendChild(h('div', { class: 'row no-print', style: { marginBottom: '1rem' } },
			btn(h('span', {}, icon('book', 18), ' Bitácora'), () =>
			{
				const b = this.overlays.open({ title: 'Bitácora del laboratorio', width: 'normal' });
				b.body.appendChild(bitacoraView(p));
			}, 'btn small'),
			btn(h('span', {}, icon('download', 18), ' Exportar mi partida'), () => download(`sinuquest-${p.name.replace(/\s+/g, '_')}.json`, this.store.exportProfile(p.id)), 'btn small'),
			btn(h('span', {}, icon('chart', 18), ' Vista docente'), () => openTeacherReport(this.overlays, this.store, p, () => this.save()), 'btn small')));
		panel.body.appendChild(studentReport(p));
	}

	public openSettings(): void
	{
		openSettings({
			overlays: this.overlays, settings: this.settings, audio: this.audio, assistant: this.assistant,
			onQuality: () => { this.save(); this.store.flush(); this.opts.onReload(true); },
			onDevMode: () => { this.store.flush(); this.opts.onReload(false); },
			onChange: () =>
			{
				this.updateControlsHelp();
				if (this.river)
				{
					this.river.world.cameraOperator.setSensitivity(this.settings.cameraSensitivity, this.settings.cameraSensitivity * 0.8);
					this.river.world.inputManager.invertY = this.settings.invertY;
				}
				if (this.touch) this.touch.setSensitivity(this.settings.cameraSensitivity);
				if (this.hud && this.hud.minimap) this.hud.minimap.el.style.display = this.settings.minimap ? '' : 'none';
			},
		});
	}

	public openPause(): void
	{
		const panel = this.overlays.open({ title: 'Pausa', kicker: 'Sinú Quest', width: 'narrow' });
		const b = (label: string, fn: () => void, cls = 'btn') => btn(label, fn, cls + ' wide-btn');
		const controls = h('div', { class: 'controls-help', style: { position: 'static', background: 'var(--night)', color: 'var(--paper)', maxWidth: 'none' } });
		for (const r of this.controlRows) controls.appendChild(h('div', { class: 'r' }, ...r.keys.map((k) => (k === '+' || k === 'o') ? h('span', {}, k) : h('kbd', {}, k)), h('span', {}, r.desc)));
		panel.body.appendChild(h('div', { class: 'stack' },
			b('Continuar', () => panel.close(), 'btn primary'),
			b('Mi avance', () => { panel.close(); this.openProgress(); }),
			b('Configuración', () => { panel.close(); this.openSettings(); }),
			b('Créditos', () => { panel.close(); openCredits(this.overlays); }),
			b('Guardar y volver al menú', () => { this.store.flush(); panel.close(); this.opts.onExitToMenu(); }),
			this.controlRows.length ? h('details', {}, h('summary', {}, 'Controles'), controls,
				h('p', { class: 'small' }, 'Otras teclas: E interactuar · M mapa · T trazador · B Casa de los Saberes · P mi avance · H SINU-01 · Shift+R volver a la última estación.')) : null,
			h('p', { class: 'tiny muted' }, this.store.persistent ? 'Tu progreso se guarda automáticamente en este navegador.' : 'Atención: este navegador no permite guardar datos; exporta tu partida antes de salir.')));
	}

	public async fullscreen(): Promise<void>
	{
		const r = await toggleFullscreen();
		if (r === 'unsupported') this.overlays.alert('Pantalla completa', fullscreenHelpText());
		if (this.hud) this.hud.setFullscreenIcon(isFullscreen());
	}

	private assistantMenu(): void
	{
		this.assistant.menu([
			{ label: '¿Qué hago ahora?', action: () => this.whatNow() },
			{ label: 'Repetir', action: () => this.assistant.repeat() },
			{ label: this.settings.narration ? 'Silenciar voz' : 'Activar voz', action: () => { this.settings.narration = !this.settings.narration; saveSettings(this.settings); if (!this.settings.narration) this.assistant.stopSpeaking(); this.toast(this.settings.narration ? 'Narración activada' : 'Narración desactivada'); } },
			{ label: 'Controles', action: () => this.openPause() },
		]);
	}

	private whatNow(): void
	{
		const p = this.profile;
		const obj = this.objectiveStation();
		let msg: string;
		if (!obj) msg = 'Completaste la ruta principal. Si quieres, explora los modelos del Observatorio o repasa en la Casa de los Saberes.';
		else
		{
			const st = station(obj);
			const next = activitiesOf(obj).find((a) => !isComplete(p, a.id) && activityUnlocked(p, a.id, this.unlockAll) && a.kind !== 'tool' && a.kind !== 'explore');
			msg = `Tu siguiente parada es ${st.name}.` + (next ? ` Allí te espera «${next.title}».` : '') + (this.mode === '3d' ? ' Sigue el haz dorado o usa el mapa (M).' : '');
		}
		this.assistant.say(msg, { priority: 'high' });
	}

	private intro(): void
	{
		const p = this.profile;
		this.refreshWorld();
		if (p.flags.introSeen)
		{
			this.assistant.say(`Bienvenido de nuevo, ${p.name}.`, { priority: 'high', duration: 3500 });
			return;
		}
		p.flags.introSeen = true;
		this.save();
		const lines = [
			`¡Hola, ${p.name}! Soy SINU-01, el asistente de la estación de monitoreo del río Sinú.`,
			'La última creciente descalibró los sensores. Para recalibrarlos necesitamos entender una semana de registros del nivel del río.',
			this.mode === '3d'
				? (this.touch ? 'Muévete con el joystick y gira la cámara deslizando a la derecha. Sigue el haz dorado hasta la Base Sinú.' : 'Muévete con W A S D, mira con el ratón (haz clic en la pantalla) y sigue el haz dorado hasta la Base Sinú. Con E entras a las estaciones.')
				: 'Toca la Base Sinú en el mapa para empezar. Puedes tocarme cuando necesites orientación.',
		];
		let t = 400;
		for (const l of lines)
		{
			setTimeout(() => { if (!this.disposed) this.assistant.say(l, { priority: 'high', duration: 6500 }); }, t);
			t += 6800;
		}
	}

	private showLoading(): void
	{
		this.loadingEl = h('div', { class: 'loading-screen', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Cargando el río' },
			h('div', { class: 'loading-card' },
				h('div', { class: 'trenza light', style: { width: '120px', margin: '0 auto' }, 'aria-hidden': 'true' }),
				h('h2', {}, 'Preparando el río…'),
				h('div', { class: 'loading-bar' }, h('i')),
				h('div', { class: 'loading-tip' }, TIPS[Math.floor(Math.random() * TIPS.length)])));
		document.body.appendChild(this.loadingEl);
	}

	private setLoading(pct: number): void
	{
		if (!this.loadingEl) return;
		const bar = this.loadingEl.querySelector('.loading-bar > i') as HTMLElement;
		bar.style.width = Math.round(pct) + '%';
		this.loadingEl.setAttribute('aria-valuenow', String(Math.round(pct)));
	}

	private setLoadingTip(t: string): void
	{
		if (!this.loadingEl) return;
		(this.loadingEl.querySelector('.loading-tip') as HTMLElement).textContent = t;
	}

	private hideLoading(): void
	{
		if (this.loadingEl) { this.loadingEl.remove(); this.loadingEl = null; }
	}

	public toggleDevPanel(): void
	{
		if (!this.dev) return;
		if (this.devPanel) { this.devPanel.dispose(); this.devPanel = null; return; }
		this.devPanel = new DevPanel(this);
	}

	/** Solo modo desarrollador: marca como completas las actividades de una estación. */
	public devCompleteStation(id: StationId): void
	{
		if (!this.dev) return;
		for (const a of activitiesOf(id)) completeActivity(this.profile, a.id);
		this.save();
		this.knownUnlocked = this.unlockedSet();
		this.refreshWorld();
	}

	public devReset(): void
	{
		if (!this.dev) return;
		const np = newProfile(this.profile.name, this.profile.group, true);
		np.id = this.profile.id;
		Object.keys(this.profile).forEach((k) => delete (this.profile as any)[k]);
		Object.assign(this.profile, np);
		this.store.flush();
		this.knownUnlocked = this.unlockedSet();
		this.refreshWorld();
	}

	public reloadWorld(): void { this.store.flush(); this.opts.onReload(true); }

	public dispose(): void
	{
		this.disposed = true;
		this.store.flush();
		document.removeEventListener('keydown', this.keyHandler);
		document.removeEventListener('fullscreenchange', this.fsHandler);
		document.removeEventListener('webkitfullscreenchange', this.fsHandler);
		this.overlays.onChange = null;
		this.overlays.closeAll();
		if (this.devPanel) this.devPanel.dispose();
		if (this.touch) this.touch.dispose();
		if (this.hud) this.hud.dispose();
		if (this.river) { this.river.dispose(); const c = document.getElementById('world3d'); if (c) c.remove(); }
		if (this.map2d) this.map2d.dispose();
		this.hideLoading();
		this.assistant.setRaised(false);
		void ACTIVITIES; void clear;
	}
}
