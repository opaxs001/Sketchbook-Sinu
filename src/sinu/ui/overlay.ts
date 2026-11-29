/** Gestor de paneles superpuestos (pila, foco accesible, Escape). */
import { h, icon, clear } from '../core/dom';

export interface PanelOptions
{
	title: string;
	kicker?: string;
	color?: string;
	width?: 'narrow' | 'normal' | 'wide';
	closable?: boolean;
	className?: string;
	onClose?: () => void;
	/** Botón “volver” en lugar de “cerrar”. */
	back?: boolean;
	headExtra?: Node;
}

export interface Panel
{
	root: HTMLElement;
	panel: HTMLElement;
	head: HTMLElement;
	body: HTMLElement;
	foot: HTMLElement;
	titleEl: HTMLElement;
	close: () => void;
	setTitle: (t: string, kicker?: string) => void;
	opts: PanelOptions;
	disposers: (() => void)[];
}

export class Overlays
{
	public stack: Panel[] = [];
	public onChange: (open: boolean) => void;
	public onSound: (s: 'open' | 'close') => void;

	constructor()
	{
		document.addEventListener('keydown', (e) =>
		{
			if (e.key === 'Escape' && this.stack.length)
			{
				const top = this.stack[this.stack.length - 1];
				if (top.opts.closable !== false)
				{
					e.preventDefault();
					e.stopPropagation();
					top.close();
				}
			}
			if (e.key === 'Tab' && this.stack.length) this.trapFocus(e);
		}, true);
	}

	public get isOpen(): boolean { return this.stack.length > 0; }

	public open(opts: PanelOptions): Panel
	{
		const prevFocus = document.activeElement as HTMLElement;
		const titleId = 'pt' + Math.random().toString(36).slice(2, 8);
		const titleEl = h('h2', { id: titleId }, opts.title);
		const kickerEl = h('div', { class: 'kicker' }, opts.kicker || '');
		const closeBtn = opts.closable === false ? null : h('button', {
			class: 'btn icon ghost', type: 'button', 'aria-label': opts.back ? 'Volver' : 'Cerrar', title: opts.back ? 'Volver (Esc)' : 'Cerrar (Esc)',
		}, icon(opts.back ? 'back' : 'close', 24));
		const head = h('header', { class: 'panel-head' },
			h('span', { class: 'stripe', style: { background: opts.color || 'var(--river)' } }),
			h('div', { class: 'grow' }, kickerEl, titleEl),
			opts.headExtra || null,
			closeBtn);
		const body = h('div', { class: 'panel-body' });
		const foot = h('footer', { class: 'panel-foot' });
		foot.style.display = 'none';
		const panel = h('section', {
			class: 'panel ' + (opts.width === 'narrow' ? 'narrow' : opts.width === 'wide' ? 'wide' : '') + ' ' + (opts.className || ''),
			role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId,
		}, head, body, foot);
		const root = h('div', { class: 'overlay' }, panel);
		root.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
		root.addEventListener('wheel', (e) => { e.stopPropagation(); }, { passive: true });

		const p: Panel = {
			root, panel, head, body, foot, titleEl, opts, disposers: [],
			close: () =>
			{
				const i = this.stack.indexOf(p);
				if (i < 0) return;
				this.stack.splice(i, 1);
				for (const d of p.disposers) { try { d(); } catch (e) { console.error(e); } }
				root.remove();
				if (this.onSound) this.onSound('close');
				if (opts.onClose) opts.onClose();
				if (prevFocus && prevFocus.focus && document.body.contains(prevFocus)) prevFocus.focus();
				if (this.onChange) this.onChange(this.stack.length > 0);
			},
			setTitle: (t: string, k?: string) => { titleEl.textContent = t; if (k !== undefined) kickerEl.textContent = k; },
		};
		if (closeBtn) closeBtn.addEventListener('click', () => p.close());
		document.body.appendChild(root);
		this.stack.push(p);
		if (this.onSound) this.onSound('open');
		if (this.onChange) this.onChange(true);
		setTimeout(() =>
		{
			const f = panel.querySelector<HTMLElement>('[autofocus]') || (closeBtn as HTMLElement) || panel;
			if (f && f.focus) f.focus({ preventScroll: true } as any);
		}, 30);
		return p;
	}

	public showFoot(p: Panel, ...nodes: Node[]): void
	{
		clear(p.foot);
		for (const n of nodes) p.foot.appendChild(n);
		p.foot.style.display = nodes.length ? '' : 'none';
	}

	public closeAll(): void
	{
		while (this.stack.length) this.stack[this.stack.length - 1].close();
	}

	public top(): Panel | undefined { return this.stack[this.stack.length - 1]; }

	private trapFocus(e: KeyboardEvent): void
	{
		const top = this.stack[this.stack.length - 1];
		const items = Array.from(top.panel.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'))
			.filter((el) => el.offsetParent !== null);
		if (!items.length) return;
		const first = items[0], last = items[items.length - 1];
		const active = document.activeElement as HTMLElement;
		if (!top.panel.contains(active)) { e.preventDefault(); first.focus(); return; }
		if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
		else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
	}

	/** Diálogo de confirmación sencillo. */
	public confirm(title: string, text: string, okLabel = 'Aceptar', cancelLabel = 'Cancelar'): Promise<boolean>
	{
		return new Promise((resolve) =>
		{
			let done = false;
			const p = this.open({ title, width: 'narrow', onClose: () => { if (!done) resolve(false); } });
			p.body.appendChild(h('p', {}, text));
			const ok = h('button', { class: 'btn primary', autofocus: true, onclick: () => { done = true; p.close(); resolve(true); } }, okLabel);
			const cancel = h('button', { class: 'btn', onclick: () => { done = true; p.close(); resolve(false); } }, cancelLabel);
			p.body.appendChild(h('div', { class: 'row end' }, cancel, ok));
		});
	}

	public alert(title: string, content: string | Node, okLabel = 'Entendido'): Promise<void>
	{
		return new Promise((resolve) =>
		{
			const p = this.open({ title, width: 'narrow', onClose: () => resolve() });
			p.body.appendChild(typeof content === 'string' ? h('p', {}, content) : content);
			p.body.appendChild(h('div', { class: 'row end' }, h('button', { class: 'btn primary', autofocus: true, onclick: () => p.close() }, okLabel)));
		});
	}
}
