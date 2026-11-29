/**
 * Controles táctiles para el mundo 3D: joystick virtual (mover / conducir), arrastre de cámara
 * y botones que cambian según el modo (a pie, automóvil, helicóptero). Envían teclas virtuales
 * al InputManager de Sketchbook, así que los personajes y vehículos responden igual que con teclado.
 */
import { h, clear } from '../core/dom';
import { ControlMode } from '../world3d/RiverWorld';

export interface TouchInput
{
	key(code: string, pressed: boolean): void;
	look(dx: number, dy: number): void;
	interact(): void;
}

interface BtnDef { label: string; code?: string; big?: boolean; toggle?: boolean; action?: () => void; aria: string; }

export class TouchControls
{
	public root: HTMLElement;
	private input: TouchInput;
	private joyBase: HTMLElement;
	private joyKnob: HTMLElement;
	private joyHint: HTMLElement;
	private buttons: HTMLElement;
	private interactBtn: HTMLElement | null = null;
	private joyId: number | null = null;
	private joyOrigin = { x: 0, y: 0 };
	private lookId: number | null = null;
	private lookLast = { x: 0, y: 0 };
	private held: { [code: string]: boolean } = {};
	private mode: ControlMode = 'loading';
	private runToggle = false;
	private canInteract = false;
	private sensitivity: number;

	constructor(input: TouchInput, sensitivity = 0.3)
	{
		this.input = input;
		this.sensitivity = sensitivity;
		const left = h('div', { class: 'touch-zone left', 'aria-hidden': 'true' });
		const right = h('div', { class: 'touch-zone right', 'aria-hidden': 'true' });
		this.joyKnob = h('div', { class: 'joy-knob' });
		this.joyBase = h('div', { class: 'joy-base' }, this.joyKnob);
		this.joyHint = h('div', { class: 'joy-hint' }, 'Desliza para moverte');
		this.buttons = h('div', { class: 'touch-buttons' });
		this.root = h('div', { class: 'touch-layer' }, left, right, this.joyHint, this.joyBase, this.buttons);
		document.body.appendChild(this.root);

		left.addEventListener('pointerdown', (e) => this.joyStart(e));
		right.addEventListener('pointerdown', (e) => this.lookStart(e));
		window.addEventListener('pointermove', this.onMove, { passive: false });
		window.addEventListener('pointerup', this.onUp);
		window.addEventListener('pointercancel', this.onUp);
		this.setMode('foot');
	}

	private joyStart(e: PointerEvent): void
	{
		if (this.joyId !== null) return;
		e.preventDefault();
		this.joyId = e.pointerId;
		this.joyOrigin = { x: e.clientX, y: e.clientY };
		this.joyBase.style.left = e.clientX + 'px';
		this.joyBase.style.top = e.clientY + 'px';
		this.joyBase.style.display = 'block';
		this.joyKnob.style.transform = 'translate(0,0)';
		this.joyHint.style.display = 'none';
	}

	private lookStart(e: PointerEvent): void
	{
		if (this.lookId !== null) return;
		e.preventDefault();
		this.lookId = e.pointerId;
		this.lookLast = { x: e.clientX, y: e.clientY };
	}

	private onMove = (e: PointerEvent): void =>
	{
		if (e.pointerId === this.joyId)
		{
			e.preventDefault();
			const R = 55;
			let dx = e.clientX - this.joyOrigin.x, dy = e.clientY - this.joyOrigin.y;
			const len = Math.hypot(dx, dy);
			const k = len > R ? R / len : 1;
			dx *= k; dy *= k;
			this.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
			const t = R * 0.35;
			this.setKey('KeyW', dy < -t);
			this.setKey('KeyS', dy > t);
			this.setKey('KeyA', dx < -t);
			this.setKey('KeyD', dx > t);
			const run = this.mode === 'foot' && (len > R * 1.25 || this.runToggle) && len > t;
			this.setKey('ShiftLeft', run);
			this.joyBase.classList.toggle('run', run);
		}
		else if (e.pointerId === this.lookId)
		{
			e.preventDefault();
			const dx = e.clientX - this.lookLast.x, dy = e.clientY - this.lookLast.y;
			this.lookLast = { x: e.clientX, y: e.clientY };
			const f = 2.2 * (this.sensitivity / 0.3);
			this.input.look(dx * f, dy * f);
		}
	};

	private onUp = (e: PointerEvent): void =>
	{
		if (e.pointerId === this.joyId)
		{
			this.joyId = null;
			this.joyBase.style.display = 'none';
			for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft']) this.setKey(c, false);
		}
		if (e.pointerId === this.lookId) this.lookId = null;
	};

	private setKey(code: string, pressed: boolean): void
	{
		if (!!this.held[code] === pressed) return;
		this.held[code] = pressed;
		this.input.key(code, pressed);
	}

	public setSensitivity(v: number): void { this.sensitivity = v; }

	public setMode(mode: ControlMode): void
	{
		if (mode === this.mode) return;
		this.releaseAll();
		this.mode = mode;
		this.runToggle = false;
		let defs: BtnDef[] = [];
		if (mode === 'foot') defs = [
			{ label: 'Correr', code: 'ShiftLeft', toggle: true, aria: 'Correr (alternar)' },
			{ label: 'Subir al vehículo', code: 'KeyF', aria: 'Subir al vehículo cercano' },
			{ label: 'Saltar', code: 'Space', big: true, aria: 'Saltar' },
		];
		else if (mode === 'car') defs = [
			{ label: 'Vista', code: 'KeyV', aria: 'Cambiar vista' },
			{ label: 'Bajar', code: 'KeyF', aria: 'Bajar del automóvil' },
			{ label: 'Freno', code: 'Space', big: true, aria: 'Frenar' },
		];
		else if (mode === 'heli') defs = [
			{ label: '⟲ Girar', code: 'KeyQ', aria: 'Girar a la izquierda' },
			{ label: 'Girar ⟳', code: 'KeyE', aria: 'Girar a la derecha' },
			{ label: 'Salir', code: 'KeyF', aria: 'Bajar del helicóptero' },
			{ label: 'Subir', code: 'ShiftLeft', big: true, aria: 'Ascender' },
			{ label: 'Bajar', code: 'Space', big: true, aria: 'Descender' },
		];
		clear(this.buttons);
		this.interactBtn = null;
		if (mode === 'foot' || mode === 'car')
		{
			const ib = h('button', { class: 'tbtn act big', type: 'button', 'aria-label': 'Interactuar con la estación' }, 'Entrar');
			ib.addEventListener('pointerdown', (e) => { e.preventDefault(); this.input.interact(); });
			this.interactBtn = ib;
			this.buttons.appendChild(ib);
			ib.classList.toggle('hidden', !this.canInteract);
		}
		for (const d of defs) this.buttons.appendChild(this.makeBtn(d));
		this.joyHint.textContent = mode === 'car' ? 'Desliza para conducir' : mode === 'heli' ? 'Inclinar y ladear' : 'Desliza para moverte';
	}

	private makeBtn(d: BtnDef): HTMLElement
	{
		const b = h('button', { class: 'tbtn' + (d.big ? ' big' : ''), type: 'button', 'aria-label': d.aria }, d.label);
		if (d.toggle)
		{
			b.addEventListener('pointerdown', (e) =>
			{
				e.preventDefault();
				this.runToggle = !this.runToggle;
				b.classList.toggle('on', this.runToggle);
				if (this.joyId !== null) this.setKey(d.code, this.runToggle);
			});
			return b;
		}
		b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture && b.setPointerCapture(e.pointerId); b.classList.add('on'); this.setKey(d.code, true); });
		const up = () => { b.classList.remove('on'); this.setKey(d.code, false); };
		b.addEventListener('pointerup', up);
		b.addEventListener('pointercancel', up);
		b.addEventListener('lostpointercapture', up);
		return b;
	}

	public setInteract(available: boolean): void
	{
		this.canInteract = available;
		if (this.interactBtn) this.interactBtn.classList.toggle('hidden', !available);
	}

	public releaseAll(): void
	{
		for (const c of Object.keys(this.held)) if (this.held[c]) this.setKey(c, false);
		this.joyId = null; this.lookId = null;
		this.joyBase.style.display = 'none';
	}

	public setVisible(v: boolean): void
	{
		this.root.style.display = v ? '' : 'none';
		if (!v) this.releaseAll();
	}

	public dispose(): void
	{
		window.removeEventListener('pointermove', this.onMove);
		window.removeEventListener('pointerup', this.onUp);
		window.removeEventListener('pointercancel', this.onUp);
		this.root.remove();
	}
}
