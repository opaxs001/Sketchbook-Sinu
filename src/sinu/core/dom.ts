/** Utilidades DOM mínimas (sin frameworks) para mantener el paquete liviano. */

type Child = Node | string | number | null | undefined | false | Child[];

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: any, ...children: Child[]): HTMLElementTagNameMap[K];
export function h(tag: string, props?: any, ...children: Child[]): HTMLElement;
export function h(tag: string, props?: any, ...children: Child[]): HTMLElement
{
	const el = document.createElement(tag);
	applyProps(el, props);
	append(el, children);
	return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
export function s(tag: string, attrs?: any, ...children: Child[]): SVGElement
{
	const el = document.createElementNS(SVG_NS, tag) as SVGElement;
	if (attrs)
	{
		for (const k of Object.keys(attrs))
		{
			const v = attrs[k];
			if (v === undefined || v === null || v === false) continue;
			if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
			else if (k === 'text') el.textContent = String(v);
			else el.setAttribute(k, String(v));
		}
	}
	append(el, children);
	return el;
}

function applyProps(el: HTMLElement, props: any): void
{
	if (!props) return;
	for (const k of Object.keys(props))
	{
		const v = props[k];
		if (v === undefined || v === null || v === false) continue;
		if (k === 'class' || k === 'className') el.className = v;
		else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
		else if (k === 'html') el.innerHTML = v;
		else if (k === 'text') el.textContent = String(v);
		else if (k === 'dataset') Object.assign(el.dataset, v);
		else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
		else if (k === 'value') (el as any).value = v;
		else if (k === 'checked' || k === 'disabled' || k === 'hidden') (el as any)[k] = !!v;
		else el.setAttribute(k, v === true ? '' : String(v));
	}
}

export function append(el: Node, children: Child[]): void
{
	for (const c of children)
	{
		if (c === null || c === undefined || c === false) continue;
		if (Array.isArray(c)) append(el, c);
		else if (c instanceof Node) el.appendChild(c);
		else el.appendChild(document.createTextNode(String(c)));
	}
}

export function clear(el: Element): void
{
	while (el.firstChild) el.removeChild(el.firstChild);
}

export function qs<T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T
{
	return root.querySelector(sel) as T;
}

export function onKey(handler: (e: KeyboardEvent) => void): () => void
{
	document.addEventListener('keydown', handler);
	return () => document.removeEventListener('keydown', handler);
}

export function wait(ms: number): Promise<void>
{
	return new Promise((r) => setTimeout(r, ms));
}

/** Baraja determinista (para que el orden sea estable entre sesiones del mismo perfil). */
export function shuffle<T>(arr: T[], seed: number): T[]
{
	const a = arr.slice();
	let x = seed || 1;
	for (let i = a.length - 1; i > 0; i--)
	{
		x = (x * 9301 + 49297) % 233280;
		const j = Math.floor((x / 233280) * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
}

export function seedFrom(text: string): number
{
	let hsh = 2166136261;
	for (let i = 0; i < text.length; i++) { hsh ^= text.charCodeAt(i); hsh = Math.imul(hsh, 16777619); }
	return Math.abs(hsh) % 100000 + 1;
}

export const isTouchDevice = (): boolean =>
	(typeof window !== 'undefined') && (('ontouchstart' in window) || navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches);

export const prefersReducedMotion = (): boolean =>
	window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Pequeños íconos SVG en línea (trazos propios, sin dependencias). */
export const ICONS: { [k: string]: string } = {
	close: '<path d="M6 6l12 12M18 6L6 18"/>',
	back: '<path d="M15 5l-7 7 7 7"/>',
	play: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
	map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
	tracer: '<path d="M3 19h18"/><path d="M4 16l4-5 4 3 4-7 4 4"/><circle cx="16" cy="7" r="1.6"/>',
	chart: '<path d="M4 20V4M4 20h16"/><path d="M7 15l4-4 3 3 5-6"/>',
	gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.2 5.2l2.1 2.1M16.7 16.7l2.1 2.1M5.2 18.8l2.1-2.1M16.7 7.3l2.1-2.1"/>',
	full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
	unfull: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
	book: '<path d="M4 5.5C6.5 4 9.5 4 12 5.5 14.5 4 17.5 4 20 5.5V19c-2.5-1.5-5.5-1.5-8 0-2.5-1.5-5.5-1.5-8 0z"/><path d="M12 5.5V19"/>',
	help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>',
	lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
	check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
	star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9-4.3-4.1 5.9-.8z"/>',
	sound: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
	mute: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>',
	pause: '<path d="M8 5v14M16 5v14"/>',
	user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
	download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
	print: '<path d="M7 9V4h10v5M7 17H4v-7h16v7h-3"/><rect x="7" y="14" width="10" height="6"/>',
	pin: '<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
	bulb: '<path d="M9 18h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0c-.8.6-1.5 1.4-1.5 2.5h-4c0-1.1-.7-1.9-1.5-2.5z"/>',
	keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
	wrench: '<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19l-3-3 7.5-7.5zM9 16l-4 4"/>',
	undo: '<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 0 12"/>',
	eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
	flask: '<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7 15h10"/>',
};

export function icon(name: string, size = 22, label?: string): SVGElement
{
	const el = s('svg', {
		viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
		'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
		'aria-hidden': label ? undefined : 'true', role: label ? 'img' : undefined, 'aria-label': label,
		class: 'ico',
	});
	el.innerHTML = ICONS[name] || '';
	return el;
}

export function btn(label: string | Node, onClick: (e: MouseEvent) => void, cls = 'btn', attrs: any = {}): HTMLButtonElement
{
	return h('button', Object.assign({ class: cls, type: 'button', onclick: onClick }, attrs), label) as HTMLButtonElement;
}

export function download(filename: string, content: string, mime = 'application/json'): void
{
	const blob = new Blob([content], { type: mime + ';charset=utf-8' });
	const url = URL.createObjectURL(blob);
	const a = h('a', { href: url, download: filename });
	document.body.appendChild(a);
	a.click();
	setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
}

export function escapeHtml(t: string): string
{
	return String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' } as any)[c]);
}
