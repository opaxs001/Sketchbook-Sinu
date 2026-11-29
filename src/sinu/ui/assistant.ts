/**
 * SINU-01 — asistente de aprendizaje.
 * Intervenciones breves, con subtítulos y narración opcional (Web Speech API).
 * Limita la frecuencia de mensajes no solicitados para no interrumpir el juego
 * y nunca entrega respuestas: las ayudas están en la escalera de pistas de cada actividad.
 */
import { h, btn, icon } from '../core/dom';
import { Settings } from '../core/settings';
import { sinuAvatar } from './art';

export interface SayOptions
{
	who?: string;
	/** high: siempre se muestra; normal: respeta el límite de frecuencia; low: se omite en modo mínimo. */
	priority?: 'high' | 'normal' | 'low';
	duration?: number;
	speak?: boolean;
}

export class Assistant
{
	public root: HTMLElement;
	private bubble: HTMLElement;
	private textEl: HTMLElement;
	private whoEl: HTMLElement;
	private hideTimer: any;
	private lastUnsolicited = 0;
	private settings: Settings;
	private voice: SpeechSynthesisVoice | null = null;
	private lastText = '';
	public onAvatarClick: () => void;
	public blocked = false;

	constructor(settings: Settings)
	{
		this.settings = settings;
		this.whoEl = h('div', { class: 'who' }, 'SINU-01');
		this.textEl = h('div', { class: 'txt', 'aria-live': 'polite' });
		const close = h('button', { class: 'x', 'aria-label': 'Cerrar mensaje', onclick: () => this.hide() }, '×');
		this.bubble = h('div', { class: 'bubble', role: 'status' }, close, this.whoEl, this.textEl);
		const avatar = h('button', { class: 'avatar', 'aria-label': 'Hablar con SINU-01', title: 'SINU-01', onclick: () => this.onAvatarClick && this.onAvatarClick() }, sinuAvatar());
		this.root = h('div', { class: 'assistant' }, avatar, this.bubble);
		document.body.appendChild(this.root);
		this.pickVoice();
		if ('speechSynthesis' in window) window.speechSynthesis.onvoiceschanged = () => this.pickVoice();
	}

	private pickVoice(): void
	{
		if (!('speechSynthesis' in window)) return;
		const voices = window.speechSynthesis.getVoices().filter((v) => /^es/i.test(v.lang));
		const pref = ['es-CO', 'es-MX', 'es-US', 'es-419', 'es-ES'];
		for (const p of pref)
		{
			const v = voices.find((x) => x.lang === p || x.lang.replace('_', '-') === p);
			if (v) { this.voice = v; return; }
		}
		this.voice = voices[0] || null;
	}

	public setVisible(v: boolean): void
	{
		this.root.style.display = v ? '' : 'none';
	}

	public setRaised(r: boolean): void
	{
		this.root.classList.toggle('raised', r);
	}

	/** Muestra un mensaje. Devuelve falso si se omitió por el límite de frecuencia. */
	public say(text: string, opts: SayOptions = {}): boolean
	{
		const pr = opts.priority || 'normal';
		const now = Date.now();
		if (this.blocked && pr !== 'high') return false;
		if (pr !== 'high')
		{
			if (this.settings.assistantFrequency === 'minimal' && pr === 'low') return false;
			const gap = this.settings.assistantFrequency === 'minimal' ? 60000 : 18000;
			if (now - this.lastUnsolicited < gap) return false;
			this.lastUnsolicited = now;
		}
		this.lastText = text;
		this.whoEl.textContent = opts.who || 'SINU-01';
		this.textEl.textContent = text;
		if (this.settings.subtitles || !this.settings.narration)
		{
			this.bubble.classList.add('show');
			clearTimeout(this.hideTimer);
			const dur = opts.duration || Math.min(14000, 3500 + text.length * 55);
			this.hideTimer = setTimeout(() => this.hide(), dur);
		}
		if (opts.speak !== false) this.speak(text);
		return true;
	}

	public repeat(): void
	{
		if (this.lastText) this.say(this.lastText, { priority: 'high' });
	}

	public speak(text: string): void
	{
		if (!this.settings.narration || !('speechSynthesis' in window)) return;
		try
		{
			window.speechSynthesis.cancel();
			const u = new SpeechSynthesisUtterance(text.replace(/−/g, 'menos ').replace(/(\d),(\d)/g, '$1 coma $2'));
			u.lang = this.voice ? this.voice.lang : 'es-CO';
			if (this.voice) u.voice = this.voice;
			u.rate = this.settings.narrationRate;
			u.pitch = 1.08;
			window.speechSynthesis.speak(u);
		}
		catch (e) { /* narración no disponible */ }
	}

	public stopSpeaking(): void
	{
		if ('speechSynthesis' in window) window.speechSynthesis.cancel();
	}

	public hide(): void
	{
		this.bubble.classList.remove('show');
	}

	/** Pequeño menú al tocar el avatar. */
	public menu(items: { label: string, action: () => void }[]): void
	{
		this.whoEl.textContent = 'SINU-01';
		this.textEl.innerHTML = '';
		const row = h('div', { class: 'row', style: { marginTop: '.35rem' } });
		for (const it of items) row.appendChild(btn(it.label, () => { this.hide(); it.action(); }, 'btn small'));
		this.textEl.appendChild(h('div', {}, '¿En qué te ayudo?'));
		this.textEl.appendChild(row);
		this.bubble.classList.add('show');
		clearTimeout(this.hideTimer);
		this.hideTimer = setTimeout(() => this.hide(), 12000);
	}
}

export { icon };
