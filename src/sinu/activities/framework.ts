/**
 * Marco común de actividades: comprobaciones con registro de intentos, escalera de
 * pistas de SINU-01 (pregunta → concepto → ejemplo diferente tras un intento propio),
 * retroalimentación por tipo de error y pantalla de logro con indicadores.
 */
import { h, icon, btn } from '../core/dom';
import { Verdict, ErrorTag } from '../data/check';
import { ActivityMeta, StationId, station } from '../data/catalog';
import { Profile, recordAttempt, recordHint, completeActivity, indicators, isComplete, isSolved, getAct } from '../game/progress';
import { Settings } from '../core/settings';
import { AudioEngine } from '../core/audio';
import { Assistant } from '../ui/assistant';
import { Overlays, Panel } from '../ui/overlay';
import { feedbackFor } from './feedback';
import { medal } from '../ui/art';
import { DISCLAIMER_SHORT } from '../data/series';

export interface GameContext
{
	profile: Profile;
	dev: boolean;
	settings: Settings;
	audio: AudioEngine;
	assistant: Assistant;
	overlays: Overlays;
	save(): void;
	toast(msg: string, kind?: 'unlock' | 'info' | 'ok'): void;
	openActivity(id: string): void;
	openStation(id: StationId): void;
	onActivityCompleted(id: string, first: boolean): void;
	nextActivityAfter(id: string): string | null;
	/** Serie experimental activa (copia del laboratorio). */
	experimentalSeries(): number[];
}

export type Hints = [string, string, string];

export interface TaskOptions
{
	id: string;
	prompt: string | Node;
	body?: Node | Node[];
	check: () => Verdict;
	answer: () => any;
	hints: Hints;
	feedback?: Partial<Record<ErrorTag, string>>;
	/** Explicación que se muestra solo después de resolver. */
	success?: string | (() => string);
	lock?: () => void;
	onSolved?: () => void;
	onWrong?: (v: Verdict) => void;
	checkLabel?: string;
	/** Clave visible solo en modo desarrollador. */
	devKey?: string;
	/** No contar para completar la actividad. */
	optional?: boolean;
}

export interface TaskHandle
{
	id: string;
	el: HTMLElement;
	solved: boolean;
	attempts: number;
	verify: () => boolean;
	setInfo: (msg: string, kind?: 'ok' | 'bad' | 'info') => void;
	opts: TaskOptions;
	hintLevel: number;
	focus: () => void;
}

export class Runner
{
	public ctx: GameContext;
	public meta: ActivityMeta;
	public panel: Panel;
	public tasks: TaskHandle[] = [];
	public body: HTMLElement;
	public review: boolean;
	public finished = false;
	public autoFinish = true;
	public onFinish: (() => void)[] = [];
	private current: TaskHandle | null = null;
	private hintBtn: HTMLButtonElement;
	private hintDots: HTMLElement[] = [];
	private hintBubble: HTMLElement;
	private dock: HTMLElement;
	private completeBox: HTMLElement;
	private wrongStreak = 0;
	private noHints = false;

	constructor(ctx: GameContext, meta: ActivityMeta, panel: Panel)
	{
		this.ctx = ctx;
		this.meta = meta;
		this.panel = panel;
		this.review = isComplete(ctx.profile, meta.id);
		panel.panel.classList.add('activity');
		this.body = panel.body;
		if (this.review)
		{
			this.body.appendChild(h('div', { class: 'feedback info show', style: { marginBottom: '1rem' } },
				'Ya completaste esta actividad. Puedes repasarla: tus indicadores de aprendizaje no cambiarán.'));
		}
		this.completeBox = h('div');
		// Escalera de pistas
		this.hintDots = [0, 1, 2].map(() => h('i'));
		this.hintBtn = h('button', { type: 'button', class: 'btn sun hint-btn', title: 'Pedir una pista a SINU-01 (H)', onclick: () => this.hint() },
			icon('bulb', 20), 'Pista', h('span', { class: 'lvl', 'aria-hidden': 'true' }, ...this.hintDots)) as HTMLButtonElement;
		this.hintBubble = h('div', { class: 'hint-bubble', role: 'status', 'aria-live': 'polite' });
		this.dock = h('div', { class: 'hint-dock' }, this.hintBtn, this.hintBubble);
		panel.panel.appendChild(this.dock);
		const onKey = (e: KeyboardEvent) =>
		{
			if ((e.key === 'h' || e.key === 'H') && !(e.target as HTMLElement).closest('input,textarea,select') && ctx.overlays.top() === panel)
			{
				e.preventDefault();
				this.hint();
			}
		};
		document.addEventListener('keydown', onKey);
		panel.disposers.push(() => document.removeEventListener('keydown', onKey));
		panel.disposers.push(() => ctx.save());
	}

	/** Desactiva las pistas (pruebas diagnóstica y final). */
	public disableHints(): void
	{
		this.noHints = true;
		this.dock.style.display = 'none';
	}

	public add(...nodes: (Node | null)[]): void
	{
		for (const n of nodes) if (n) this.body.insertBefore(n, this.completeBox.parentNode ? this.completeBox : null);
	}

	public lead(text: string | Node, withDisclaimer = false): void
	{
		this.add(h('p', { class: 'lead' }, text));
		if (withDisclaimer) this.add(h('div', { class: 'disclaimer', style: { marginBottom: '1rem' } }, DISCLAIMER_SHORT));
	}

	public task(opts: TaskOptions): TaskHandle
	{
		const idx = this.tasks.filter((t) => !t.opts.optional).length + 1;
		const fb = h('div', { class: 'feedback', role: 'status', 'aria-live': 'polite' });
		const checkBtn = h('button', { type: 'button', class: 'btn primary task-check' }, icon('check', 20), opts.checkLabel || 'Comprobar') as HTMLButtonElement;
		const bodyEl = h('div', { class: 'task-body' });
		const bodies = Array.isArray(opts.body) ? opts.body : opts.body ? [opts.body] : [];
		for (const b of bodies) if (b) bodyEl.appendChild(b);
		const el = h('div', { class: 'task', 'data-task': opts.id },
			h('span', { class: 'solved-tag' }, icon('check', 14), 'Resuelto'),
			h('div', { class: 'task-head' }, h('span', { class: 'idx' }, opts.optional ? '★' : String(idx)), h('div', { class: 'prompt' }, opts.prompt)),
			bodyEl,
			h('div', { class: 'task-foot' }, checkBtn),
			fb);
		if (this.ctx.dev && opts.devKey) el.appendChild(h('div', { class: 'dev-key' }, h('b', {}, 'Clave (solo modo desarrollador): '), opts.devKey));
		const prior = getAct(this.ctx.profile, this.meta.id).checks[opts.id];
		const t: TaskHandle = {
			id: opts.id, el, solved: false, attempts: prior ? prior.attempts.length : 0, opts, hintLevel: prior ? Math.min(3, prior.hints) : 0,
			verify: () => this.verify(t),
			setInfo: (msg, kind = 'info') =>
			{
				fb.className = 'feedback show ' + kind;
				fb.textContent = msg;
			},
			focus: () => this.setCurrent(t),
		};
		if (this.review) t.hintLevel = 0;
		checkBtn.addEventListener('click', () => t.verify());
		el.addEventListener('focusin', () => this.setCurrent(t));
		el.addEventListener('pointerdown', () => this.setCurrent(t));
		this.tasks.push(t);
		this.add(el);
		if (!this.current) this.setCurrent(t);
		return t;
	}

	private setCurrent(t: TaskHandle): void
	{
		if (this.current === t) return;
		if (this.current) this.current.el.classList.remove('focused');
		this.current = t;
		t.el.classList.add('focused');
		this.refreshHintDots();
	}

	private refreshHintDots(): void
	{
		const lvl = this.current ? this.current.hintLevel : 0;
		this.hintDots.forEach((d, i) => d.classList.toggle('on', i < lvl));
		this.hintBtn.disabled = !this.current || this.current.solved;
	}

	private verify(t: TaskHandle): boolean
	{
		if (t.solved) return true;
		this.setCurrent(t);
		const v = t.opts.check();
		const p = this.ctx.profile;
		if (v.tag === 'empty')
		{
			t.setInfo(feedbackFor(v, t.opts.feedback), 'bad');
			return false;
		}
		recordAttempt(p, this.meta.id, t.opts.id, t.opts.answer(), v.ok, v.tag);
		t.attempts++;
		this.ctx.save();
		if (v.ok)
		{
			this.markSolved(t, true);
			this.wrongStreak = 0;
			this.ctx.audio.play('correct');
			this.checkAllDone();
			return true;
		}
		this.ctx.audio.play('wrong');
		this.wrongStreak++;
		t.setInfo(feedbackFor(v, t.opts.feedback), 'bad');
		t.el.classList.remove('shake');
		void t.el.offsetWidth;
		t.el.classList.add('shake');
		if (t.opts.onWrong) t.opts.onWrong(v);
		if (this.wrongStreak === 3 && !this.noHints)
		{
			this.ctx.assistant.say('Equivocarse es parte de aprender. Si quieres, pídeme una pista: te haré una pregunta para orientarte.', { priority: 'normal' });
		}
		return false;
	}

	/** Marca una comprobación como resuelta (también al reabrir si ya estaba resuelta). */
	public markSolved(t: TaskHandle, fresh: boolean): void
	{
		t.solved = true;
		t.el.classList.add('solved');
		const succ = typeof t.opts.success === 'function' ? t.opts.success() : t.opts.success;
		t.setInfo((fresh ? '¡Correcto! ' : '') + (succ || ''), 'ok');
		if (t.opts.lock) t.opts.lock();
		if (t.opts.onSolved) t.opts.onSolved();
		this.refreshHintDots();
		const next = this.tasks.find((x) => !x.solved);
		if (next && fresh) this.setCurrent(next);
	}

	private checkAllDone(): void
	{
		if (!this.autoFinish) return;
		if (this.tasks.filter((t) => !t.opts.optional).every((t) => t.solved)) this.finish();
	}

	/** Pista escalonada para la comprobación activa. */
	public hint(): void
	{
		if (this.noHints) return;
		const t = this.current && !this.current.solved ? this.current : this.tasks.find((x) => !x.solved);
		if (!t) return;
		this.setCurrent(t);
		let lvl = t.hintLevel;
		if (lvl >= 3) lvl = 2;   // repetir el último nivel sin volver a contarlo
		else
		{
			if (lvl === 2 && t.attempts === 0)
			{
				this.showHint('Antes del ejemplo guiado, intenta una respuesta propia con lo que ya sabes. Después te muestro un caso parecido (con otros números).', 'Primero tu intento');
				return;
			}
			t.hintLevel = lvl + 1;
			if (!this.review) recordHint(this.ctx.profile, this.meta.id, t.opts.id, t.hintLevel);
			this.ctx.save();
		}
		const labels = ['Pregunta orientadora', 'Pista conceptual', 'Ejemplo guiado (diferente)'];
		this.showHint(t.opts.hints[lvl], labels[lvl]);
		this.ctx.audio.play('hint');
		this.refreshHintDots();
	}

	private showHint(text: string, label: string): void
	{
		this.hintBubble.innerHTML = '';
		this.hintBubble.appendChild(h('b', { class: 'lv' }, 'SINU-01 · ' + label));
		this.hintBubble.appendChild(document.createTextNode(text));
		this.hintBubble.classList.add('show');
		this.ctx.assistant.speak(text);
	}

	/** Restaura el estado “resuelto” de las comprobaciones ya superadas (al reabrir sin repaso). */
	public restoreSolved(): void
	{
		if (this.review) return;
		for (const t of this.tasks)
		{
			if (isSolved(this.ctx.profile, this.meta.id, t.opts.id)) this.markSolved(t, false);
		}
	}

	public finish(): void
	{
		if (this.finished) return;
		this.finished = true;
		const first = completeActivity(this.ctx.profile, this.meta.id);
		this.ctx.save();
		this.dock.style.display = 'none';
		const ind = indicators(this.ctx.profile.activities[this.meta.id]);
		const st = station(this.meta.station);
		const nextId = this.ctx.nextActivityAfter(this.meta.id);
		const card = h('div', { class: 'complete-card task', style: { borderColor: st.color } },
			medal(st.color),
			h('h3', {}, first ? '¡Actividad completada!' : 'Repaso terminado'),
			h('p', { class: 'muted' }, this.meta.title),
			this.review ? null : h('div', { class: 'ind-row' },
				h('div', { class: 'ind' }, h('b', {}, ind.firstAttemptCorrect ? 'Sí' : 'No'), 'Todo al primer intento'),
				h('div', { class: 'ind' }, h('b', {}, String(ind.retries)), 'Reintentos'),
				h('div', { class: 'ind' }, h('b', {}, String(ind.hints)), 'Pistas usadas'),
				h('div', { class: 'ind' }, h('b', {}, ind.autonomous ? 'Sí' : 'No'), 'Resolución autónoma')),
			this.review ? null : h('p', { class: 'small muted' }, 'Estos indicadores describen cómo resolviste la actividad; no son una nota ni miden velocidad.'),
			h('div', { class: 'row', style: { justifyContent: 'center' } },
				btn('Volver a la estación', () => { this.panel.close(); this.ctx.openStation(this.meta.station); }, 'btn'),
				nextId ? btn(h('span', {}, 'Siguiente actividad ', icon('play', 14)), () => { this.panel.close(); this.ctx.openActivity(nextId); }, 'btn primary', { autofocus: true }) : null));
		this.completeBox.innerHTML = '';
		this.completeBox.appendChild(card);
		this.body.appendChild(this.completeBox);
		setTimeout(() => card.scrollIntoView({ behavior: this.ctx.settings.reduceMotion ? 'auto' : 'smooth', block: 'center' }), 60);
		this.ctx.audio.play('complete');
		for (const f of this.onFinish) f();
		this.ctx.onActivityCompleted(this.meta.id, first);
	}
}

/** Bloque de título para subsecciones dentro de una actividad. */
export function block(title: string, ...children: (Node | string | null)[]): HTMLElement
{
	return h('div', { class: 'stack', style: { marginBottom: '1rem' } }, h('h3', {}, title), ...children);
}
