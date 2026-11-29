/**
 * Sinú Quest — La ruta de los datos.
 * Punto de entrada: arranque, menú de inicio y ciclo de partidas.
 * El mundo 3D se construye sobre el motor Sketchbook (src/ts), con three.js y cannon.js.
 */
import '@fontsource/fraunces/400.css';
import '@fontsource/fraunces/700.css';
import '@fontsource/fraunces/800.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './styles/sinu.css';

import { h } from './core/dom';
import { loadSettings, saveSettings, applySettingsToDocument, Settings } from './core/settings';
import { AudioEngine } from './core/audio';
import { Store } from './core/store';
import { toggleFullscreen, fullscreenHelpText } from './core/fullscreen';
import { Assistant } from './ui/assistant';
import { Overlays } from './ui/overlay';
import { menuScreen, newProfileDialog, chooseProfileDialog, chooseQuality } from './screens/menu';
import { openSettings } from './screens/settings';
import { openCredits } from './screens/credits';
import { openTeacherPanel } from './screens/teacher';
import { Game } from './game/Game';
import { Profile, newProfile, indicators, rubricTotal } from './game/progress';
import { missingRenderers } from './activities';
import { ACTIVITIES, STATIONS } from './data/catalog';
import { BRIDGE, STATION_POS, HELI_PAD, riverX, riverHalfWidth, terrainHeight } from './data/layout';

const VERSION = '2.0.0';
const RESUME_KEY = 'sinuquest.resume';
const ASSETS = 'assets/models/';
/** Datos de inspección para las pruebas automatizadas (tools/e2e.js). */
const DEBUG = {
	version: VERSION,
	activities: () => ACTIVITIES.map((a) => a.id),
	stations: () => STATIONS.map((s) => s.id),
	missingRenderers: () => missingRenderers(),
	layout: { BRIDGE, STATION_POS, HELI_PAD, riverX, riverHalfWidth, terrainHeight },
	/** Indicadores de una actividad para la partida en curso (pruebas automatizadas). */
	rubricTotal: (s: any) => rubricTotal(s),
	indicators: (id: string) => { const g = (window as any).sinu && (window as any).sinu.game; return g && g.profile ? indicators(g.profile.activities[id]) : null; },
};

class App
{
	public settings: Settings;
	public audio: AudioEngine;
	public store: Store;
	public overlays: Overlays;
	public assistant: Assistant;
	public game: Game | null = null;
	private menuEl: HTMLElement | null = null;

	constructor()
	{
		this.settings = loadSettings();
		applySettingsToDocument(this.settings);
		this.store = new Store(this.settings.devMode);
		this.audio = new AudioEngine(this.settings);
		this.overlays = new Overlays();
		this.overlays.onSound = (s) => this.audio.play(s);
		this.assistant = new Assistant(this.settings);
		this.assistant.setVisible(false);
		// El audio solo puede iniciarse tras un gesto del usuario.
		const unlock = () => { this.audio.unlock(); };
		document.addEventListener('pointerdown', unlock, { capture: true });
		document.addEventListener('keydown', unlock, { capture: true });
		window.addEventListener('beforeunload', () => this.store.flush());
		document.addEventListener('visibilitychange', () => { if (document.hidden) this.store.flush(); });
		const missing = missingRenderers();
		if (missing.length) console.error('Actividades sin implementación:', missing);
	}

	public boot(): void
	{
		const boot = document.getElementById('boot');
		if (boot) boot.remove();
		let resume: string | null = null;
		try { resume = sessionStorage.getItem(RESUME_KEY); sessionStorage.removeItem(RESUME_KEY); } catch (e) { /* sin sessionStorage */ }
		const p = resume ? this.store.get(resume) : undefined;
		if (p) this.play(p);
		else this.showMenu();
	}

	/* ---------------- Menú ---------------- */

	public showMenu(): void
	{
		this.hideMenu();
		this.assistant.setVisible(false);
		const last = this.store.last();
		this.menuEl = menuScreen({ hasSave: !!last, lastName: last ? last.name : undefined, dev: this.store.dev, version: VERSION }, {
			start: () => this.startNew(),
			continue: () => this.continueGame(),
			contents: () => this.openContents(),
			credits: () => openCredits(this.overlays),
			settings: () => openSettings({
				overlays: this.overlays, settings: this.settings, audio: this.audio, assistant: this.assistant,
				onQuality: () => { /* se aplica al entrar al mundo */ },
				onDevMode: () => { this.store.flush(); location.reload(); },
			}),
			fullscreen: async () =>
			{
				const r = await toggleFullscreen();
				if (r === 'unsupported') this.overlays.alert('Pantalla completa', fullscreenHelpText());
			},
			teacher: () => openTeacherPanel(this.overlays, this.store),
		});
		document.body.appendChild(this.menuEl);
		const first = this.menuEl.querySelector<HTMLElement>('#menu-start');
		if (first) setTimeout(() => first.focus({ preventScroll: true } as any), 50);
	}

	private hideMenu(): void
	{
		if (this.menuEl) { this.menuEl.remove(); this.menuEl = null; }
	}

	private async ensureQuality(): Promise<boolean>
	{
		if (this.settings.qualityChosen) return true;
		const q = await chooseQuality(this.overlays, this.settings.quality);
		if (!q) return false;
		this.settings.quality = q;
		this.settings.qualityChosen = true;
		saveSettings(this.settings);
		return true;
	}

	private async startNew(): Promise<void>
	{
		const data = await newProfileDialog(this.overlays);
		if (!data) return;
		if (!(await this.ensureQuality())) return;
		const p = this.store.create(data.name, data.group);
		this.play(p);
	}

	private async continueGame(): Promise<void>
	{
		const list = this.store.profiles();
		if (!list.length) return;
		const p = list.length === 1 ? list[0] : await chooseProfileDialog(this.overlays, this.store);
		if (!p) return;
		if (!(await this.ensureQuality())) return;
		this.play(p);
	}

	/** Contenidos desde el menú: práctica independiente sin entrar al mundo. */
	private openContents(): void
	{
		let p: Profile | undefined = this.store.last();
		let guest = false;
		if (!p) { p = newProfile('Invitado', '', this.store.dev); guest = true; }
		const g = this.makeGame(p);
		g.unlockAll = g.unlockAll || false;
		this.assistant.setVisible(true);
		g.openStation('casa');
		const top = this.overlays.top();
		if (top)
		{
			top.setTitle('Casa de los Saberes', guest ? 'Contenidos · práctica libre (sin partida: no se guarda)' : `Contenidos · práctica libre · ${p.name}`);
			top.disposers.push(() =>
			{
				// Al cerrar la Casa se vuelve al menú.
				setTimeout(() => { if (!this.overlays.isOpen) { this.assistant.setVisible(false); this.assistant.hide(); } }, 0);
				this.store.flush();
			});
		}
	}

	/* ---------------- Partida ---------------- */

	private makeGame(p: Profile): Game
	{
		return new Game({
			settings: this.settings, audio: this.audio, assistant: this.assistant, overlays: this.overlays, store: this.store,
			profile: p, dev: this.store.dev, assetsPath: ASSETS,
			onExitToMenu: () => this.exitToMenu(),
			onReload: (resume) =>
			{
				this.store.flush();
				try { if (resume) sessionStorage.setItem(RESUME_KEY, p.id); } catch (e) { /* ignorar */ }
				location.reload();
			},
		});
	}

	public play(p: Profile): void
	{
		this.hideMenu();
		this.overlays.closeAll();
		this.store.setLast(p.id);
		this.assistant.setVisible(true);
		this.game = this.makeGame(p);
		(window as any).sinu = { app: this, game: this.game, debug: DEBUG };
		this.game.enter();
	}

	private exitToMenu(): void
	{
		const g = this.game;
		this.game = null;
		if (g)
		{
			const was3d = g.mode === '3d';
			g.dispose();
			if (was3d)
			{
				// Liberar por completo el contexto WebGL y la física es más fiable recargando.
				location.reload();
				return;
			}
		}
		this.showMenu();
	}
}

function start(): void
{
	try
	{
		const app = new App();
		(window as any).sinu = { app, debug: DEBUG };
		app.boot();
	}
	catch (e)
	{
		console.error(e);
		document.body.appendChild(h('div', { class: 'fatal' }, h('h1', {}, 'Sinú Quest no pudo iniciar'), h('p', {}, String((e as Error).message || e))));
	}
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
