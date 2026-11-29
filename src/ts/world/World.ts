// Sketchbook v0.4 (MIT, © 2020 swift502), modificado para Sinú Quest: reescrito para integrarse como biblioteca (sin escenas de demostración ni dat.GUI salvo en modo desarrollador), perfiles gráficos, límites del mundo, suspensión con paneles abiertos y paso de tiempo limitado a 1/30 s.
import * as THREE from 'three';
import * as CANNON from 'cannon';

import { CameraOperator } from '../core/CameraOperator';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass';
import { FXAAShader  } from 'three/examples/jsm/shaders/FXAAShader';

import { Detector } from '../../lib/utils/Detector';
import { Stats } from '../../lib/utils/Stats';
import * as GUI from '../../lib/utils/dat.gui';
import { CannonDebugRenderer } from '../../lib/cannon/CannonDebugRenderer';
import * as _ from 'lodash';

import { InputManager } from '../core/InputManager';
import * as Utils from '../core/FunctionLibrary';
import { LoadingManager } from '../core/LoadingManager';
import { InfoStack } from '../core/InfoStack';
import { UIManager } from '../core/UIManager';
import { IWorldEntity } from '../interfaces/IWorldEntity';
import { IUpdatable } from '../interfaces/IUpdatable';
import { Character } from '../characters/Character';
import { Path } from './Path';
import { CollisionGroups } from '../enums/CollisionGroups';
import { BoxCollider } from '../physics/colliders/BoxCollider';
import { TrimeshCollider } from '../physics/colliders/TrimeshCollider';
import { Vehicle } from '../vehicles/Vehicle';
import { Scenario } from './Scenario';
import { Sky } from './Sky';
import { Ocean } from './Ocean';

/**
 * Opciones de configuración del mundo.
 * (Sinú Quest) — El motor original de Sketchbook se amplió para admitir perfiles
 * de calidad, contenedores externos, callbacks de interfaz y pausa de render.
 */
export interface WorldOptions
{
	/** 'high' = sombras en cascada + FXAA; 'medium' = sin sombras ni FXAA, resolución limitada. */
	quality?: 'high' | 'medium';
	/** Ruta base de los modelos .glb (personaje y vehículos). */
	assetsPath?: string;
	/** Activa herramientas de desarrollo (dat.gui, estadísticas, cámara libre, etc.). */
	dev?: boolean;
	/** Contenedor donde se insertará el canvas. */
	container?: HTMLElement;
	/** Límite de densidad de píxeles. */
	pixelRatioCap?: number;
	/** Radio de cámara al controlar personajes. */
	characterCameraRadius?: number;
	/** Límites del mundo para reaparecer. */
	bounds?: { minX: number, maxX: number, minZ: number, maxZ: number, minY: number, respawn: THREE.Vector3 };
	/** Mostrar diálogos de bienvenida originales de Sketchbook. */
	legacyUI?: boolean;
}

export interface ControlRow { keys: string[]; desc: string; }

export class World
{
	public renderer: THREE.WebGLRenderer;
	public camera: THREE.PerspectiveCamera;
	public composer: any;
	public stats: any;
	public graphicsWorld: THREE.Scene;
	public sky: Sky;
	public physicsWorld: CANNON.World;
	public parallelPairs: any[];
	public physicsFrameRate: number;
	public physicsFrameTime: number;
	public physicsMaxPrediction: number;
	public clock: THREE.Clock;
	public renderDelta: number;
	public logicDelta: number;
	public requestDelta: number;
	public sinceLastFrame: number;
	public justRendered: boolean;
	public params: any;
	public inputManager: InputManager;
	public cameraOperator: CameraOperator;
	public timeScaleTarget: number = 1;
	public console: InfoStack;
	public cannonDebugRenderer: CannonDebugRenderer;
	public scenarios: Scenario[] = [];
	public characters: Character[] = [];
	public vehicles: Vehicle[] = [];
	public paths: Path[] = [];
	public scenarioGUIFolder: any;
	public updatables: IUpdatable[] = [];

	// --- Ampliaciones Sinú Quest ---
	public options: WorldOptions;
	public quality: 'high' | 'medium';
	public assetsPath: string;
	public dev: boolean;
	/** Cuando es verdadero, no se actualiza la lógica ni se dibuja (ahorra batería con paneles abiertos). */
	public suspended: boolean = false;
	public bounds: { minX: number, maxX: number, minZ: number, maxZ: number, minY: number, respawn: THREE.Vector3 };
	public onControlsChanged: (controls: ControlRow[]) => void;
	public onRestartRequest: () => void;
	public onLoadingProgress: (pct: number) => void;
	public onFrame: (dt: number) => void;
	public characterCameraRadius: number;
	public gui: any;
	public uiContainer: HTMLElement;
	private fxaaPass: any;
	private disposed: boolean = false;
	private resizeHandler: () => void;

	private lastScenarioID: string;

	constructor(worldScenePath?: any, options: WorldOptions = {})
	{
		const scope = this;
		this.options = options;
		this.quality = options.quality || 'high';
		this.assetsPath = options.assetsPath || 'build/assets/';
		this.dev = !!options.dev;
		this.characterCameraRadius = options.characterCameraRadius || 1.6;
		this.bounds = options.bounds || {
			minX: -211.882, maxX: 211.882, minZ: -169.098, maxZ: 153.232, minY: 0.107,
			respawn: new THREE.Vector3(0, 16, 0)
		};

		// WebGL not supported
		if (!Detector.webgl)
		{
			console.warn('WebGL no disponible.');
		}

		const high = this.quality === 'high';

		// Renderer
		this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: high ? 'high-performance' : 'default' } as any);
		const cap = options.pixelRatioCap || (high ? 2 : 1);
		this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
		this.renderer.setSize(window.innerWidth, window.innerHeight);
		this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
		this.renderer.toneMappingExposure = 1.0;
		this.renderer.shadowMap.enabled = high;
		this.renderer.shadowMap.type = THREE.PCFShadowMap;	// PCFSoft es mucho más costoso en GPU integradas

		this.generateHTML();

		// Three.js scene
		this.graphicsWorld = new THREE.Scene();
		this.camera = new THREE.PerspectiveCamera(high ? 75 : 70, window.innerWidth / window.innerHeight, 0.1, high ? 1010 : 600);

		// Passes
		let renderPass = new RenderPass( this.graphicsWorld, this.camera );
		let fxaaPass = new ShaderPass( FXAAShader );
		this.fxaaPass = fxaaPass;

		// FXAA
		let pixelRatio = this.renderer.getPixelRatio();
		fxaaPass.material['uniforms'].resolution.value.x = 1 / ( window.innerWidth * pixelRatio );
		fxaaPass.material['uniforms'].resolution.value.y = 1 / ( window.innerHeight * pixelRatio );

		// Composer
		this.composer = new EffectComposer( this.renderer );
		this.composer.addPass( renderPass );
		this.composer.addPass( fxaaPass );

		// Auto window resize
		this.resizeHandler = () =>
		{
			const pr = scope.renderer.getPixelRatio();
			scope.camera.aspect = window.innerWidth / window.innerHeight;
			scope.camera.updateProjectionMatrix();
			scope.renderer.setSize(window.innerWidth, window.innerHeight);
			fxaaPass.uniforms['resolution'].value.set(1 / (window.innerWidth * pr), 1 / (window.innerHeight * pr));
			scope.composer.setSize(window.innerWidth * pr, window.innerHeight * pr);
		};
		window.addEventListener('resize', this.resizeHandler, false);

		// Physics
		this.physicsWorld = new CANNON.World();
		this.physicsWorld.gravity.set(0, -9.81, 0);
		this.physicsWorld.broadphase = new CANNON.SAPBroadphase(this.physicsWorld);
		this.physicsWorld.solver.iterations = high ? 10 : 7;
		this.physicsWorld.allowSleep = true;

		this.parallelPairs = [];
		this.physicsFrameRate = 60;
		this.physicsFrameTime = 1 / this.physicsFrameRate;
		this.physicsMaxPrediction = this.physicsFrameRate;

		// RenderLoop
		this.clock = new THREE.Clock();
		this.renderDelta = 0;
		this.logicDelta = 0;
		this.sinceLastFrame = 0;
		this.justRendered = false;

		this.params = {
			Pointer_Lock: true,
			Mouse_Sensitivity: 0.3,
			Time_Scale: 1,
			Shadows: high,
			FXAA: high,
			Debug_Physics: false,
			Debug_FPS: false,
			Sun_Elevation: 50,
			Sun_Rotation: 145,
		};

		// Stats (FPS, Frame time, Memory)
		this.stats = Stats();
		// Right panel GUI only in developer mode
		if (this.dev) this.createParamsGUI(scope);

		// Initialization
		this.inputManager = new InputManager(this, this.renderer.domElement);
		this.cameraOperator = new CameraOperator(this, this.camera, this.params.Mouse_Sensitivity);
		this.sky = new Sky(this);

		// Load scene if path is supplied (flujo original de Sketchbook)
		if (worldScenePath !== undefined)
		{
			let loadingManager = new LoadingManager(this);
			loadingManager.onFinishedCallback = () =>
			{
				this.update(1, 1);
				this.setTimeScale(1);
				UIManager.setUserInterfaceVisible(true);
			};
			loadingManager.loadGLTF(worldScenePath, (gltf) =>
				{
					this.loadScene(loadingManager, gltf);
				}
			);
		}

		this.render(this);
	}

	// Update
	// Handles all logic updates.
	/** Cambia la resolución interna (pixel ratio) y reajusta composer y FXAA. */
	public setRenderScale(pixelRatio: number): void
	{
		if (Math.abs(this.renderer.getPixelRatio() - pixelRatio) < 0.01) return;
		this.renderer.setPixelRatio(pixelRatio);
		this.resizeHandler();
	}

	public update(timeStep: number, unscaledTimeStep: number): void
	{
		this.updatePhysics(timeStep);

		// Update registred objects
		this.updatables.forEach((entity) => {
			entity.update(timeStep, unscaledTimeStep);
		});

		// Lerp time scale
		this.params.Time_Scale = THREE.MathUtils.lerp(this.params.Time_Scale, this.timeScaleTarget, 0.2);

		// Physics debug
		if (this.params.Debug_Physics && this.cannonDebugRenderer) this.cannonDebugRenderer.update();
	}

	public updatePhysics(timeStep: number): void
	{
		// Step the physics world
		// Máximo 3 subpasos: evita la «espiral de la muerte» en equipos lentos.
		this.physicsWorld.step(this.physicsFrameTime, timeStep, 3);

		this.characters.forEach((char) => {
			if (this.isOutOfBounds(char.characterCapsule.body.position))
			{
				this.outOfBoundsRespawn(char.characterCapsule.body);
			}
		});

		this.vehicles.forEach((vehicle) => {
			if (this.isOutOfBounds(vehicle.rayCastVehicle.chassisBody.position))
			{
				let worldPos = new THREE.Vector3();
				vehicle.spawnPoint.getWorldPosition(worldPos);
				worldPos.y += 1;
				this.outOfBoundsRespawn(vehicle.rayCastVehicle.chassisBody, Utils.cannonVector(worldPos));
			}
		});
	}

	public isOutOfBounds(position: CANNON.Vec3): boolean
	{
		const b = this.bounds;
		let inside = position.x > b.minX && position.x < b.maxX &&
					position.z > b.minZ && position.z < b.maxZ &&
					position.y > b.minY;
		return !inside;
	}

	public outOfBoundsRespawn(body: CANNON.Body, position?: CANNON.Vec3): void
	{
		let newPos = position || Utils.cannonVector(this.bounds.respawn);
		let newQuat = new CANNON.Quaternion(0, 0, 0, 1);

		body.position.copy(newPos);
		body.interpolatedPosition.copy(newPos);
		body.quaternion.copy(newQuat);
		body.interpolatedQuaternion.copy(newQuat);
		body.velocity.setZero();
		body.angularVelocity.setZero();
	}

	/**
	 * Rendering loop.
	 * Implements fps limiter and frame-skipping
	 * Calls world's "update" function before rendering.
	 * @param {World} world
	 */
	public render(world: World): void
	{
		if (this.disposed) return;
		this.requestDelta = this.clock.getDelta();

		requestAnimationFrame(() =>
		{
			world.render(world);
		});

		if (this.suspended)
		{
			this.renderDelta = 0;
			this.logicDelta = 0;
			return;
		}

		// Getting timeStep
		let unscaledTimeStep = (this.requestDelta + this.renderDelta + this.logicDelta) ;
		let timeStep = unscaledTimeStep * this.params.Time_Scale;
		timeStep = Math.min(timeStep, 1 / 20);    // por debajo de 20 fps el juego se ralentiza en vez de saltar

		// Logic
		world.update(timeStep, unscaledTimeStep);
		if (this.onFrame) this.onFrame(Math.min(unscaledTimeStep, 0.1));

		// Measuring logic time
		this.logicDelta = this.clock.getDelta();

		// Frame limiting
		let interval = 1 / 60;
		this.sinceLastFrame += this.requestDelta + this.renderDelta + this.logicDelta;
		this.sinceLastFrame %= interval;

		// Stats end
		this.stats.end();
		this.stats.begin();

		// Actual rendering with a FXAA ON/OFF switch
		if (this.params.FXAA) this.composer.render();
		else this.renderer.render(this.graphicsWorld, this.camera);

		// Measuring render time
		this.renderDelta = this.clock.getDelta();
	}

	public setTimeScale(value: number): void
	{
		this.params.Time_Scale = value;
		this.timeScaleTarget = value;
	}

	public add(worldEntity: IWorldEntity): void
	{
		worldEntity.addToWorld(this);
		this.registerUpdatable(worldEntity);
	}

	public registerUpdatable(registree: IUpdatable): void
	{
		this.updatables.push(registree);
		this.updatables.sort((a, b) => (a.updateOrder > b.updateOrder) ? 1 : -1);
	}

	public remove(worldEntity: IWorldEntity): void
	{
		worldEntity.removeFromWorld(this);
		this.unregisterUpdatable(worldEntity);
	}

	public unregisterUpdatable(registree: IUpdatable): void
	{
		_.pull(this.updatables, registree);
	}

	public loadScene(loadingManager: LoadingManager, gltf: any): void
	{
		gltf.scene.traverse((child) => {
			if (child.hasOwnProperty('userData'))
			{
				if (child.type === 'Mesh')
				{
					Utils.setupMeshProperties(child);
					this.sky.csm.setupMaterial(child.material);

					if (child.material.name === 'ocean')
					{
						this.registerUpdatable(new Ocean(child, this));
					}
				}

				if (child.userData.hasOwnProperty('data'))
				{
					if (child.userData.data === 'physics')
					{
						if (child.userData.hasOwnProperty('type'))
						{
							// Convex doesn't work! Stick to boxes!
							if (child.userData.type === 'box')
							{
								let phys = new BoxCollider({size: new THREE.Vector3(child.scale.x, child.scale.y, child.scale.z)});
								phys.body.position.copy(Utils.cannonVector(child.position));
								phys.body.quaternion.copy(Utils.cannonQuat(child.quaternion));
								phys.body.computeAABB();

								phys.body.shapes.forEach((shape) => {
									shape.collisionFilterMask = ~CollisionGroups.TrimeshColliders;
								});

								this.physicsWorld.addBody(phys.body);
							}
							else if (child.userData.type === 'trimesh')
							{
								let phys = new TrimeshCollider(child, {});
								this.physicsWorld.addBody(phys.body);
							}

							child.visible = false;
						}
					}

					if (child.userData.data === 'path')
					{
						this.paths.push(new Path(child));
					}

					if (child.userData.data === 'scenario')
					{
						this.scenarios.push(new Scenario(child, this));
					}
				}
			}
		});

		this.graphicsWorld.add(gltf.scene);

		// Launch default scenario
		let defaultScenarioID: string;
		for (const scenario of this.scenarios) {
			if (scenario.default) {
				defaultScenarioID = scenario.id;
				break;
			}
		}
		if (defaultScenarioID !== undefined) this.launchScenario(defaultScenarioID, loadingManager);
	}

	public launchScenario(scenarioID: string, loadingManager?: LoadingManager): void
	{
		this.lastScenarioID = scenarioID;

		this.clearEntities();

		// Launch default scenario
		if (!loadingManager) loadingManager = new LoadingManager(this);
		for (const scenario of this.scenarios) {
			if (scenario.id === scenarioID || scenario.spawnAlways) {
				scenario.launch(loadingManager, this);
			}
		}
	}

	public restartScenario(): void
	{
		if (this.onRestartRequest)
		{
			this.onRestartRequest();
			return;
		}
		if (this.lastScenarioID !== undefined)
		{
			if (document.exitPointerLock) document.exitPointerLock();
			this.launchScenario(this.lastScenarioID);
		}
		else
		{
			console.warn('Can\'t restart scenario. Last scenarioID is undefined.');
		}
	}

	public clearEntities(): void
	{
		for (let i = 0; i < this.characters.length; i++) {
			this.remove(this.characters[i]);
			i--;
		}

		for (let i = 0; i < this.vehicles.length; i++) {
			this.remove(this.vehicles[i]);
			i--;
		}
	}

	public scrollTheTimeScale(scrollAmount: number): void
	{
		// Changing time scale with scroll wheel
		const timeScaleBottomLimit = 0.003;
		const timeScaleChangeSpeed = 1.3;

		if (scrollAmount > 0)
		{
			this.timeScaleTarget /= timeScaleChangeSpeed;
			if (this.timeScaleTarget < timeScaleBottomLimit) this.timeScaleTarget = 0;
		}
		else
		{
			this.timeScaleTarget *= timeScaleChangeSpeed;
			if (this.timeScaleTarget < timeScaleBottomLimit) this.timeScaleTarget = timeScaleBottomLimit;
			this.timeScaleTarget = Math.min(this.timeScaleTarget, 1);
		}
	}

	/** Rueda del ratón: en modo normal acerca/aleja la cámara; en modo desarrollador cambia la escala de tiempo. */
	public handleWheel(scrollAmount: number): void
	{
		if (this.dev && this.params.Wheel_TimeScale)
		{
			this.scrollTheTimeScale(scrollAmount);
			return;
		}
		const op = this.cameraOperator;
		const next = THREE.MathUtils.clamp(op.targetRadius * (scrollAmount > 0 ? 1.12 : 0.89), 1.1, 7);
		op.setRadius(next);
	}

	public updateControls(controls: ControlRow[]): void
	{
		if (this.onControlsChanged) this.onControlsChanged(controls);
	}

	public setShadows(enabled: boolean): void
	{
		this.params.Shadows = enabled;
		this.renderer.shadowMap.enabled = enabled;
		this.sky.csm.lights.forEach((light) => { light.castShadow = enabled; });
	}

	public setDebugPhysics(enabled: boolean): void
	{
		this.params.Debug_Physics = enabled;
		if (enabled)
		{
			this.cannonDebugRenderer = new CannonDebugRenderer( this.graphicsWorld, this.physicsWorld );
		}
		else if (this.cannonDebugRenderer)
		{
			this.cannonDebugRenderer.clearMeshes();
			this.cannonDebugRenderer = undefined;
		}
		this.characters.forEach((char) => { char.raycastBox.visible = enabled; });
	}

	public dispose(): void
	{
		this.disposed = true;
		window.removeEventListener('resize', this.resizeHandler);
		this.inputManager.dispose();
		if (this.gui && this.gui.destroy) this.gui.destroy();
		this.renderer.dispose();
		if (this.renderer.domElement.parentElement) this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
		if (this.uiContainer && this.uiContainer.parentElement) this.uiContainer.parentElement.removeChild(this.uiContainer);
	}

	private generateHTML(): void
	{
		const container = this.options.container || document.body;

		// Contenedor de utilidades del motor (estadísticas y panel dat.gui del modo desarrollador)
		let ui = document.getElementById('ui-container');
		if (!ui)
		{
			ui = document.createElement('div');
			ui.id = 'ui-container';
			container.appendChild(ui);
		}
		this.uiContainer = ui;

		// Canvas
		container.appendChild(this.renderer.domElement);
		this.renderer.domElement.id = 'canvas';
		this.renderer.domElement.setAttribute('aria-label', 'Vista 3D del mundo de juego');
	}

	private createParamsGUI(scope: World): void
	{
		this.params.Wheel_TimeScale = false;
		const gui = new GUI.GUI();
		this.gui = gui;

		// Scenario
		this.scenarioGUIFolder = gui.addFolder('Scenarios');

		// World
		let worldFolder = gui.addFolder('Mundo');
		worldFolder.add(this.params, 'Time_Scale', 0, 1).listen()
			.onChange((value) =>
			{
				scope.timeScaleTarget = value;
			});
		worldFolder.add(this.params, 'Sun_Elevation', 0, 180).listen()
			.onChange((value) =>
			{
				scope.sky.phi = value;
			});
		worldFolder.add(this.params, 'Sun_Rotation', 0, 360).listen()
			.onChange((value) =>
			{
				scope.sky.theta = value;
			});

		// Input
		let settingsFolder = gui.addFolder('Motor');
		settingsFolder.add(this.params, 'FXAA');
		settingsFolder.add(this.params, 'Shadows').onChange((enabled) => this.setShadows(enabled));
		settingsFolder.add(this.params, 'Pointer_Lock')
			.onChange((enabled) =>
			{
				scope.inputManager.setPointerLock(enabled);
			});
		settingsFolder.add(this.params, 'Mouse_Sensitivity', 0, 1)
			.onChange((value) =>
			{
				scope.cameraOperator.setSensitivity(value, value * 0.8);
			});
		settingsFolder.add(this.params, 'Wheel_TimeScale');
		settingsFolder.add(this.params, 'Debug_Physics').onChange((enabled) => this.setDebugPhysics(enabled));
		settingsFolder.add(this.params, 'Debug_FPS')
			.onChange((enabled) =>
			{
				UIManager.setFPSVisible(enabled);
			});

		gui.close();
	}
}
