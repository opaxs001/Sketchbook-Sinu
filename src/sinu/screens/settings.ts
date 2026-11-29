/** Panel de configuración: gráficos, audio, SINU-01, controles, accesibilidad y modo desarrollador. */
import { h, btn } from '../core/dom';
import { Overlays } from '../ui/overlay';
import { Settings, Quality, QUALITY_LABEL, saveSettings, applySettingsToDocument, detectQuality } from '../core/settings';
import { AudioEngine } from '../core/audio';
import { Assistant } from '../ui/assistant';

export interface SettingsHooks
{
	overlays: Overlays;
	settings: Settings;
	audio: AudioEngine;
	assistant: Assistant;
	/** Se llama cuando cambia el perfil gráfico (requiere reconstruir el mundo). */
	onQuality(q: Quality): void;
	onDevMode(on: boolean): void;
	onChange?(): void;
}

function setting(label: string, hint: string, control: Node): HTMLElement
{
	return h('div', { class: 'setting' }, h('div', { class: 'lbl' }, h('b', {}, label), hint ? h('span', {}, hint) : null), control);
}

function sw(value: boolean, onChange: (v: boolean) => void, label: string): HTMLButtonElement
{
	const b = h('button', { class: 'switch', type: 'button', role: 'switch', 'aria-checked': value ? 'true' : 'false', 'aria-label': label }) as HTMLButtonElement;
	b.addEventListener('click', () =>
	{
		const v = b.getAttribute('aria-checked') !== 'true';
		b.setAttribute('aria-checked', v ? 'true' : 'false');
		onChange(v);
	});
	return b;
}

function seg<T extends string>(options: { id: T, label: string }[], value: T, onChange: (v: T) => void, label: string): HTMLElement
{
	const el = h('div', { class: 'seg', role: 'group', 'aria-label': label });
	const btns: HTMLButtonElement[] = [];
	for (const o of options)
	{
		const b = h('button', { type: 'button', 'aria-pressed': o.id === value ? 'true' : 'false', 'data-v': o.id }, o.label) as HTMLButtonElement;
		b.addEventListener('click', () => { btns.forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); onChange(o.id); });
		btns.push(b);
		el.appendChild(b);
	}
	return el;
}

function range(min: number, max: number, step: number, value: number, onChange: (v: number) => void, label: string): HTMLInputElement
{
	const r = h('input', { type: 'range', min, max, step, value, 'aria-label': label }) as HTMLInputElement;
	r.addEventListener('input', () => onChange(Number(r.value)));
	return r;
}

export function openSettings(k: SettingsHooks): void
{
	const st = k.settings;
	const p = k.overlays.open({ title: 'Configuración', kicker: 'Ajustes', width: 'normal' });
	const commit = () => { saveSettings(st); applySettingsToDocument(st); k.audio.applyVolumes(); if (k.onChange) k.onChange(); };
	const rec = detectQuality();

	const qual = seg<Quality>([
		{ id: 'high', label: 'Alto' + (rec === 'high' ? ' ★' : '') },
		{ id: 'medium', label: 'Medio' + (rec === 'medium' ? ' ★' : '') },
		{ id: 'low', label: 'Bajo (2D)' + (rec === 'low' ? ' ★' : '') },
	], st.quality, (q) =>
	{
		if (q === st.quality) return;
		st.quality = q; st.qualityChosen = true; saveSettings(st);
		k.onQuality(q);
	}, 'Perfil gráfico');

	const testVoice = btn('Probar voz', () => { const was = st.narration; st.narration = true; k.assistant.speak('Hola, soy SINU-01. Así sonará la narración.'); st.narration = was; }, 'btn small');

	p.body.appendChild(h('div', { class: 'settings-grid' },
		h('h3', {}, 'Gráficos'),
		setting('Perfil gráfico', QUALITY_LABEL[st.quality] + '. ★ = recomendado para este equipo. Comparten el mismo progreso.', qual),
		setting('Minimapa', 'Mapa circular en el mundo 3D.', sw(st.minimap, (v) => { st.minimap = v; commit(); }, 'Minimapa')),

		h('h3', {}, 'Sonido'),
		setting('Volumen general', '', range(0, 1, 0.05, st.masterVolume, (v) => { st.masterVolume = v; commit(); }, 'Volumen general')),
		setting('Ambiente del río', 'Agua, viento, aves e insectos.', range(0, 1, 0.05, st.ambientVolume, (v) => { st.ambientVolume = v; commit(); }, 'Volumen de ambiente')),
		setting('Efectos', '', range(0, 1, 0.05, st.sfxVolume, (v) => { st.sfxVolume = v; commit(); k.audio.play('click'); }, 'Volumen de efectos')),

		h('h3', {}, 'SINU-01'),
		setting('Narración por voz', 'Lee en voz alta los mensajes y las pistas (voz del navegador).', h('div', { class: 'row' }, testVoice, sw(st.narration, (v) => { st.narration = v; if (!v) k.assistant.stopSpeaking(); commit(); }, 'Narración por voz'))),
		setting('Velocidad de la voz', '', range(0.7, 1.4, 0.05, st.narrationRate, (v) => { st.narrationRate = v; commit(); }, 'Velocidad de la voz')),
		setting('Subtítulos', 'Muestra el texto de cada mensaje.', sw(st.subtitles, (v) => { st.subtitles = v; commit(); }, 'Subtítulos')),
		setting('Frecuencia de mensajes', 'En «mínima» SINU-01 solo habla cuando lo llamas o hay algo importante.', seg([{ id: 'normal', label: 'Normal' }, { id: 'minimal', label: 'Mínima' }], st.assistantFrequency, (v) => { st.assistantFrequency = v as any; commit(); }, 'Frecuencia de mensajes')),

		h('h3', {}, 'Controles'),
		setting('Sensibilidad de cámara', '', range(0.1, 1, 0.05, st.cameraSensitivity, (v) => { st.cameraSensitivity = v; commit(); }, 'Sensibilidad de cámara')),
		setting('Invertir eje vertical', '', sw(st.invertY, (v) => { st.invertY = v; commit(); }, 'Invertir eje vertical')),
		setting('Controles táctiles', '«Auto» los muestra en pantallas táctiles.', seg([{ id: 'auto', label: 'Auto' }, { id: 'always', label: 'Siempre' }, { id: 'never', label: 'Nunca' }], st.touchControls, (v) => { st.touchControls = v as any; commit(); }, 'Controles táctiles')),
		setting('Ayuda de controles', 'Lista de teclas en la esquina inferior izquierda.', sw(st.showControlsHelp, (v) => { st.showControlsHelp = v; commit(); }, 'Ayuda de controles')),

		h('h3', {}, 'Accesibilidad'),
		setting('Tamaño del texto', '', seg([{ id: 'normal', label: 'Normal' }, { id: 'large', label: 'Grande' }, { id: 'xlarge', label: 'Muy grande' }], st.textSize, (v) => { st.textSize = v as any; commit(); }, 'Tamaño del texto')),
		setting('Alto contraste', '', sw(st.highContrast, (v) => { st.highContrast = v; commit(); }, 'Alto contraste')),
		setting('Reducir movimiento', 'Menos animaciones en la interfaz y en el mapa.', sw(st.reduceMotion, (v) => { st.reduceMotion = v; commit(); }, 'Reducir movimiento')),

		h('h3', {}, 'Modo desarrollador'),
		setting('Activar modo desarrollador', 'Permite saltar a cualquier actividad y probar controles, cámara, animaciones y gráficos. Usa partidas separadas: nunca mezcla resultados con el progreso académico.',
			sw(st.devMode, async (v) =>
			{
				const ok = await k.overlays.confirm(v ? 'Activar modo desarrollador' : 'Salir del modo desarrollador',
					v ? 'Se recargará el juego con partidas de prueba separadas. Tu progreso académico queda intacto.' : 'Se recargará el juego con tus partidas normales.', 'Recargar');
				if (!ok) { const a = document.querySelector('[aria-label="Modo desarrollador"]'); if (a) a.setAttribute('aria-checked', v ? 'false' : 'true'); return; }
				st.devMode = v; saveSettings(st);
				k.onDevMode(v);
			}, 'Modo desarrollador')),
	));
}
