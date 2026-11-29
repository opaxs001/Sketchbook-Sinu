// Sketchbook v0.4 (MIT, © 2020 swift502), modificado para Sinú Quest: entrada virtual para controles táctiles, habilitar o deshabilitar al abrir paneles y liberación de teclas al perder el foco.
import { World } from '../world/World';
import { IInputReceiver } from '../interfaces/IInputReceiver';
import { IUpdatable } from '../interfaces/IUpdatable';

/**
 * Gestor de entrada de Sketchbook.
 * Ampliado para Sinú Quest con:
 *  - bandera `enabled` (bloquea la entrada mientras hay paneles educativos abiertos),
 *  - entradas virtuales para controles táctiles (joystick, botones y arrastre de cámara),
 *  - bloqueo de puntero solo en dispositivos con ratón,
 *  - eliminación de escuchas (dispose).
 */
export class InputManager implements IUpdatable
{
	public updateOrder: number = 3;

	public world: World;
	public domElement: any;
	public pointerLock: any;
	public isLocked: boolean;
	public inputReceiver: IInputReceiver;
	public enabled: boolean = true;
	public invertY: boolean = false;
	/** Teclas virtuales actualmente presionadas (táctil). */
	public virtualPressed: { [code: string]: boolean } = {};

	public boundOnMouseDown: (evt: any) => void;
	public boundOnMouseMove: (evt: any) => void;
	public boundOnMouseUp: (evt: any) => void;
	public boundOnMouseWheelMove: (evt: any) => void;
	public boundOnPointerlockChange: (evt: any) => void;
	public boundOnPointerlockError: (evt: any) => void;
	public boundOnKeyDown: (evt: any) => void;
	public boundOnKeyUp: (evt: any) => void;
	public boundOnBlur: () => void;

	constructor(world: World, domElement: HTMLElement)
	{
		this.world = world;
		this.pointerLock = world.params.Pointer_Lock;
		this.domElement = domElement || document.body;
		this.isLocked = false;

		// Bindings for later event use
		this.boundOnMouseDown = (evt) => this.onMouseDown(evt);
		this.boundOnMouseMove = (evt) => this.onMouseMove(evt);
		this.boundOnMouseUp = (evt) => this.onMouseUp(evt);
		this.boundOnMouseWheelMove = (evt) => this.onMouseWheelMove(evt);
		this.boundOnPointerlockChange = (evt) => this.onPointerlockChange(evt);
		this.boundOnPointerlockError = (evt) => this.onPointerlockError(evt);
		this.boundOnKeyDown = (evt) => this.onKeyDown(evt);
		this.boundOnKeyUp = (evt) => this.onKeyUp(evt);

		this.domElement.addEventListener('mousedown', this.boundOnMouseDown, false);
		this.domElement.addEventListener('wheel', this.boundOnMouseWheelMove, { passive: true } as any);
		document.addEventListener('pointerlockchange', this.boundOnPointerlockChange, false);
		document.addEventListener('pointerlockerror', this.boundOnPointerlockError, false);
		document.addEventListener('keydown', this.boundOnKeyDown, false);
		document.addEventListener('keyup', this.boundOnKeyUp, false);
		// Al cambiar de ventana o pestaña no llegan los keyup: se sueltan todas las teclas.
		this.boundOnBlur = () => this.releaseAll();
		window.addEventListener('blur', this.boundOnBlur, false);

		world.registerUpdatable(this);
	}

	public update(timestep: number, unscaledTimeStep: number): void
	{
		if (this.inputReceiver === undefined && this.world !== undefined && this.world.cameraOperator !== undefined)
		{
			this.setInputReceiver(this.world.cameraOperator);
		}

		this.inputReceiver?.inputReceiverUpdate(unscaledTimeStep);
	}

	public setInputReceiver(receiver: IInputReceiver): void
	{
		this.inputReceiver = receiver;
		this.inputReceiver.inputReceiverInit();
	}

	public setPointerLock(enabled: boolean): void
	{
		this.pointerLock = enabled;
	}

	/** Habilita o bloquea toda la entrada del mundo 3D. Al bloquear se sueltan las teclas. */
	public setEnabled(enabled: boolean): void
	{
		this.enabled = enabled;
		if (!enabled)
		{
			this.releaseAll();
			if (document.pointerLockElement === this.domElement && document.exitPointerLock) document.exitPointerLock();
		}
	}

	/** Suelta todas las acciones del receptor actual. */
	public releaseAll(): void
	{
		this.virtualPressed = {};
		const r: any = this.inputReceiver;
		if (r && typeof r.resetControls === 'function') r.resetControls();
		else if (r && r.actions)
		{
			for (const k in r.actions) if (r.actions.hasOwnProperty(k)) r.actions[k].isPressed = false;
		}
	}

	/** Entrada virtual (controles táctiles o botones de la interfaz). */
	public virtualKey(code: string, pressed: boolean, shiftKey: boolean = false): void
	{
		if (!this.enabled || this.inputReceiver === undefined) return;
		if (!!this.virtualPressed[code] === pressed) return;
		this.virtualPressed[code] = pressed;
		const fake: any = { code, shiftKey, preventDefault: () => {}, type: pressed ? 'keydown' : 'keyup' };
		this.inputReceiver.handleKeyboardEvent(fake, code, pressed);
	}

	/** Movimiento de cámara virtual (arrastre táctil). */
	public virtualLook(dx: number, dy: number): void
	{
		if (!this.enabled || this.inputReceiver === undefined) return;
		const fake: any = { movementX: dx, movementY: dy };
		this.inputReceiver.handleMouseMove(fake, dx, this.invertY ? -dy : dy);
	}

	public onPointerlockChange(event: MouseEvent): void
	{
		if (document.pointerLockElement === this.domElement)
		{
			this.domElement.addEventListener('mousemove', this.boundOnMouseMove, false);
			this.domElement.addEventListener('mouseup', this.boundOnMouseUp, false);
			this.isLocked = true;
		}
		else
		{
			this.domElement.removeEventListener('mousemove', this.boundOnMouseMove, false);
			this.domElement.removeEventListener('mouseup', this.boundOnMouseUp, false);
			this.isLocked = false;
		}
	}

	public onPointerlockError(event: MouseEvent): void
	{
		console.warn('PointerLock no disponible; se usa arrastre del ratón.');
		this.pointerLock = false;
	}

	public onMouseDown(event: MouseEvent): void
	{
		if (!this.enabled) return;
		const touchLike = (event as any).sourceCapabilities && (event as any).sourceCapabilities.firesTouchEvents;
		if (touchLike) return;

		if (this.pointerLock && this.domElement.requestPointerLock)
		{
			try { this.domElement.requestPointerLock(); } catch (e) { this.pointerLock = false; }
		}
		else
		{
			this.domElement.addEventListener('mousemove', this.boundOnMouseMove, false);
			document.addEventListener('mouseup', this.boundOnMouseUp, false);
		}

		if (this.inputReceiver !== undefined)
		{
			this.inputReceiver.handleMouseButton(event, 'mouse' + event.button, true);
		}
	}

	public onMouseMove(event: MouseEvent): void
	{
		if (!this.enabled) return;
		if (this.inputReceiver !== undefined)
		{
			this.inputReceiver.handleMouseMove(event, event.movementX, this.invertY ? -event.movementY : event.movementY);
		}
	}

	public onMouseUp(event: MouseEvent): void
	{
		if (!this.pointerLock)
		{
			this.domElement.removeEventListener('mousemove', this.boundOnMouseMove, false);
			document.removeEventListener('mouseup', this.boundOnMouseUp, false);
		}

		if (this.inputReceiver !== undefined)
		{
			this.inputReceiver.handleMouseButton(event, 'mouse' + event.button, false);
		}
	}

	private isTypingTarget(event: Event): boolean
	{
		const t: any = event.target;
		if (!t || !t.tagName) return false;
		const tag = t.tagName.toLowerCase();
		return tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable;
	}

	public onKeyDown(event: KeyboardEvent): void
	{
		if (!this.enabled || this.isTypingTarget(event)) return;
		if (event.repeat) return;
		if (this.inputReceiver !== undefined)
		{
			if (event.code === 'Space') event.preventDefault();
			this.inputReceiver.handleKeyboardEvent(event, event.code, true);
		}
	}

	public onKeyUp(event: KeyboardEvent): void
	{
		if (this.isTypingTarget(event)) return;
		if (this.inputReceiver !== undefined)
		{
			this.inputReceiver.handleKeyboardEvent(event, event.code, false);
		}
	}

	public onMouseWheelMove(event: WheelEvent): void
	{
		if (!this.enabled) return;
		if (this.inputReceiver !== undefined)
		{
			this.inputReceiver.handleMouseWheel(event, event.deltaY);
		}
	}

	public dispose(): void
	{
		this.domElement.removeEventListener('mousedown', this.boundOnMouseDown, false);
		this.domElement.removeEventListener('wheel', this.boundOnMouseWheelMove);
		document.removeEventListener('pointerlockchange', this.boundOnPointerlockChange, false);
		document.removeEventListener('pointerlockerror', this.boundOnPointerlockError, false);
		document.removeEventListener('keydown', this.boundOnKeyDown, false);
		document.removeEventListener('keyup', this.boundOnKeyUp, false);
		window.removeEventListener('blur', this.boundOnBlur, false);
	}
}
