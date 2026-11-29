/** Configuración persistente del juego (independiente de los perfiles). */

export type Quality = 'high' | 'medium' | 'low';

export interface Settings
{
	quality: Quality;
	qualityChosen: boolean;
	masterVolume: number;
	ambientVolume: number;
	sfxVolume: number;
	narration: boolean;
	narrationRate: number;
	subtitles: boolean;
	assistantFrequency: 'normal' | 'minimal';
	cameraSensitivity: number;
	invertY: boolean;
	touchControls: 'auto' | 'always' | 'never';
	textSize: 'normal' | 'large' | 'xlarge';
	highContrast: boolean;
	reduceMotion: boolean;
	showControlsHelp: boolean;
	minimap: boolean;
	devMode: boolean;
}

const KEY = 'sinuquest.settings.v2';

export function detectQuality(): Quality
{
	try
	{
		const c = document.createElement('canvas');
		const gl = (c.getContext('webgl') || c.getContext('experimental-webgl')) as WebGLRenderingContext;
		if (!gl) return 'low';
		const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
		const mem = (navigator as any).deviceMemory;
		if (mem && mem <= 2) return 'low';
		const cores = navigator.hardwareConcurrency || 4;
		if (mobile || cores <= 4) return 'medium';
		return 'high';
	}
	catch (e)
	{
		return 'low';
	}
}

export function defaultSettings(): Settings
{
	return {
		quality: detectQuality(),
		qualityChosen: false,
		masterVolume: 0.8,
		ambientVolume: 0.6,
		sfxVolume: 0.8,
		narration: false,
		narrationRate: 1.0,
		subtitles: true,
		assistantFrequency: 'normal',
		cameraSensitivity: 0.3,
		invertY: false,
		touchControls: 'auto',
		textSize: 'normal',
		highContrast: false,
		reduceMotion: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
		showControlsHelp: true,
		minimap: true,
		devMode: false,
	};
}

export function loadSettings(): Settings
{
	const d = defaultSettings();
	try
	{
		const raw = localStorage.getItem(KEY);
		if (raw) return Object.assign(d, JSON.parse(raw));
	}
	catch (e) { /* almacenamiento no disponible */ }
	return d;
}

export function saveSettings(st: Settings): void
{
	try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* ignorar */ }
}

export function applySettingsToDocument(st: Settings): void
{
	const root = document.documentElement;
	root.dataset.textSize = st.textSize;
	root.classList.toggle('high-contrast', st.highContrast);
	root.classList.toggle('reduce-motion', st.reduceMotion);
	root.classList.toggle('dev-mode', st.devMode);
}

export const QUALITY_LABEL: Record<Quality, string> = {
	high: 'Alto · 3D con sombras y efectos',
	medium: 'Medio · 3D optimizado',
	low: 'Bajo · 2D, sin renderizado 3D',
};
