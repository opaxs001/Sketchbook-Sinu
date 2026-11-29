/**
 * Mundo 3D del río Sinú construido sobre el motor de Sketchbook (perfiles Alto y Medio).
 * Usa World, Character (boxman), Car y Helicopter de Sketchbook; añade terreno procedural
 * (Trimesh en cannon), río, puente de seis tramos, estaciones, vegetación instanciada,
 * marcadores de objetivo y detección de proximidad para interactuar.
 */
import * as THREE from 'three';
import * as CANNON from 'cannon';
import { BufferGeometryUtils } from 'three/examples/jsm/utils/BufferGeometryUtils';
import { World, ControlRow } from '../../ts/world/World';
import { LoadingManager } from '../../ts/core/LoadingManager';
import { Character } from '../../ts/characters/Character';
import { Car } from '../../ts/vehicles/Car';
import { Helicopter } from '../../ts/vehicles/Helicopter';
import { Vehicle } from '../../ts/vehicles/Vehicle';
import { CollisionGroups } from '../../ts/enums/CollisionGroups';
import { Idle } from '../../ts/characters/character_states/Idle';
import {
	WORLD_HALF, STATION_POS, PLAYER_SPAWN, CAR_SPAWN, HELI_PAD, BRIDGE, ROADS, WATER_Y,
	terrainHeight, riverX, riverHalfWidth, distToRoads, isRiver, mulberry32,
} from '../data/layout';
import { STATIONS, StationId } from '../data/catalog';
import { REFERENCE } from '../data/series';
import { zenuTexture, gaugeTexture, waterNormalTexture, plankTexture, helipadTexture, labelTexture, beamTexture } from './textures';

export type StationVisual = 'locked' | 'open' | 'done' | 'objective';
export type ControlMode = 'foot' | 'car' | 'heli' | 'free' | 'loading';

export interface RiverWorldOptions
{
	quality: 'high' | 'medium';
	dev: boolean;
	container: HTMLElement;
	assetsPath: string;
	cameraSensitivity: number;
	invertY: boolean;
	spawnStation?: StationId;
}

interface StationObj
{
	id: StationId;
	group: THREE.Group;
	console: THREE.Vector3;
	marker: THREE.Mesh;
	markerMat: THREE.MeshBasicMaterial;
	ring: THREE.Mesh;
	ringMat: THREE.MeshBasicMaterial;
	label: THREE.Sprite;
	state: StationVisual;
}

const STATE_COLOR: Record<StationVisual, number> = { locked: 0x8a8f91, open: 0xf4ecda, done: 0x58b368, objective: 0xf2b441 };

export class RiverWorld
{
	public world: World;
	public player: Character;
	public car: Car;
	public heli: Helicopter;
	public stations: StationObj[] = [];
	public ready = false;
	public onReady: () => void;
	public onProgress: (pct: number) => void;
	public onNear: (id: StationId | null) => void;
	public onSplash: () => void;
	public onControls: (rows: ControlRow[]) => void;
	public onFrame: (dt: number) => void;
	public onSlow: (fps: number) => void;
	private vegChunks: { mesh: THREE.InstancedMesh, sphere: THREE.Sphere }[] = [];
	private vegTimer = 0;
	private perf = { last: 0, t0: 0, frames: 0, fps: 0, up: 0, slow: 0 };
	public onError: (msg: string) => void;
	public near: StationId | null = null;
	public lastStation: StationId;

	private opts: RiverWorldOptions;
	private high: boolean;
	private mats: { [k: string]: THREE.Material } = {};
	private waterTex: THREE.Texture;
	private beam: THREE.Mesh;
	private bridgeSpans: THREE.Mesh[] = [];
	private canoes: { mesh: THREE.Object3D, z: number, off: number, speed: number }[] = [];
	private safe = new THREE.Vector3();
	private safeTimer = 0;
	private time = 0;
	private carSpawn: THREE.Object3D;
	private splashCooldown = 0;
	private carParked = false;
	private camFrom = new CANNON.Vec3();
	private camTo = new CANNON.Vec3();

	constructor(opts: RiverWorldOptions)
	{
		this.opts = opts;
		this.high = opts.quality === 'high';
		this.lastStation = opts.spawnStation || 'base';
		const respawn = new THREE.Vector3(PLAYER_SPAWN.x, terrainHeight(PLAYER_SPAWN.x, PLAYER_SPAWN.z) + 2, PLAYER_SPAWN.z);
		this.world = new World(undefined, {
			quality: opts.quality, dev: opts.dev, container: opts.container, assetsPath: opts.assetsPath,
			pixelRatioCap: this.high ? 1.5 : 1, characterCameraRadius: 2.4,
			bounds: { minX: -WORLD_HALF + 2, maxX: WORLD_HALF - 2, minZ: -WORLD_HALF + 2, maxZ: WORLD_HALF - 2, minY: -12, respawn },
		});
		const w = this.world;
		w.cameraOperator.setSensitivity(opts.cameraSensitivity, opts.cameraSensitivity * 0.8);
		w.params.Mouse_Sensitivity = opts.cameraSensitivity;
		w.inputManager.invertY = opts.invertY;
		w.onControlsChanged = (rows) => { if (this.onControls) this.onControls(rows); };
		w.onRestartRequest = () => this.respawnAtStation(this.lastStation);
		w.onFrame = (dt) => this.tick(dt);
		w.sky.phi = 58; w.sky.theta = 215;
		w.sky.setLightLevels(this.high ? 1.35 : 1.25, 0.25, 0.62);

		const fogColor = new THREE.Color(0xc4d6cf);
		w.graphicsWorld.fog = new THREE.Fog(fogColor.getHex(), this.high ? 140 : 90, this.high ? 430 : 300);

		this.buildTerrain();
		this.buildWater();
		this.buildRoads();
		this.buildBridge();
		this.buildStations();
		this.buildVegetation();
		this.buildProps();
		this.spawnActors();
	}

	/* ------------------------------------------------------------------ */
	/* Materiales                                                          */
	/* ------------------------------------------------------------------ */

	private mat(key: string, color: number | string, extra: any = {}): THREE.Material
	{
		if (this.mats[key]) return this.mats[key];
		const params = Object.assign({ color: new THREE.Color(color as any) }, extra);
		const m = this.high ? new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85, metalness: 0 }, params)) : new THREE.MeshLambertMaterial(params);
		this.world.sky.csm.setupMaterial(m);
		this.mats[key] = m;
		return m;
	}

	private mesh(geo: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number, ry = 0, shadow = true): THREE.Mesh
	{
		const me = new THREE.Mesh(geo, m);
		me.position.set(x, y, z);
		me.rotation.y = ry;
		me.castShadow = shadow && this.high;
		me.receiveShadow = this.high;
		parent.add(me);
		return me;
	}

	/** Colisionador estático de caja (semiejes) en coordenadas del mundo. */
	private boxBody(x: number, y: number, z: number, hx: number, hy: number, hz: number, ry = 0): CANNON.Body
	{
		const body = new CANNON.Body({ mass: 0, position: new CANNON.Vec3(x, y, z), shape: new CANNON.Box(new CANNON.Vec3(hx, hy, hz)) });
		if (ry) body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), ry);
		body.shapes.forEach((s) => { s.collisionFilterMask = ~CollisionGroups.TrimeshColliders; });
		const mat = new CANNON.Material('sinuBox');
		mat.friction = 0.3;
		body.material = mat;
		this.world.physicsWorld.addBody(body);
		return body;
	}

	/* ------------------------------------------------------------------ */
	/* Terreno                                                             */
	/* ------------------------------------------------------------------ */

	private terrainColor(x: number, z: number, h: number, out: THREE.Color): void
	{
		const d = Math.abs(x - riverX(z)) - riverHalfWidth(z);
		const n = Math.sin(x * 0.21 + Math.sin(z * 0.13) * 2) * 0.5 + Math.sin(z * 0.17 + x * 0.05) * 0.5;
		const grassA = new THREE.Color(0x5d8a37), grassB = new THREE.Color(0x86a046), dry = new THREE.Color(0xa2a35a);
		out.copy(grassA).lerp(grassB, 0.5 + 0.35 * n);
		if (h > 5) out.lerp(dry, Math.min(1, (h - 5) / 9));
		if (d < 4.5)
		{
			const sand = new THREE.Color(0xa58c5c);
			out.lerp(sand, Math.min(1, (4.5 - d) / 4));
		}
		if (h < -0.2) out.set(0x5a4a32).lerp(new THREE.Color(0x3b3426), Math.min(1, (-h - 0.2) / 2.5));
		// Plataformas pisadas en las estaciones
		for (const k of Object.keys(STATION_POS))
		{
			const s = STATION_POS[k];
			const dd = Math.hypot(x - s.x, z - s.z);
			if (dd < s.pad + 1) out.lerp(new THREE.Color(0xb7a47e), Math.min(0.75, (s.pad + 1 - dd) / 4));
		}
	}

	private gridGeometry(step: number, withColor: boolean): { geo: THREE.BufferGeometry, pos: Float32Array, idx: number[] }
	{
		const n = Math.round((2 * WORLD_HALF) / step) + 1;
		const pos = new Float32Array(n * n * 3);
		const col = withColor ? new Float32Array(n * n * 3) : null;
		const c = new THREE.Color();
		for (let j = 0; j < n; j++)
		{
			for (let i = 0; i < n; i++)
			{
				const x = -WORLD_HALF + i * step, z = -WORLD_HALF + j * step;
				const y = terrainHeight(x, z);
				const k = (j * n + i) * 3;
				pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
				if (col)
				{
					this.terrainColor(x, z, y, c);
					col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
				}
			}
		}
		const idx: number[] = [];
		for (let j = 0; j < n - 1; j++)
		{
			for (let i = 0; i < n - 1; i++)
			{
				const a = j * n + i, b = a + 1, cc = a + n, d = cc + 1;
				idx.push(a, cc, b, b, cc, d);
			}
		}
		const geo = new THREE.BufferGeometry();
		geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
		if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
		geo.setIndex(idx);
		geo.computeVertexNormals();
		return { geo, pos, idx };
	}

	private buildTerrain(): void
	{
		const vis = this.gridGeometry(this.high ? 2 : 4, true);
		const m = this.high
			? new THREE.MeshStandardMaterial({ vertexColors: THREE.VertexColors, roughness: 1, metalness: 0 })
			: new THREE.MeshLambertMaterial({ vertexColors: THREE.VertexColors });
		this.world.sky.csm.setupMaterial(m);
		const terrain = new THREE.Mesh(vis.geo, m);
		terrain.receiveShadow = this.high;
		terrain.name = 'terreno';
		this.world.graphicsWorld.add(terrain);

		// Física: malla de triángulos de 4 m (cannon solo resuelve esfera-trimesh, suficiente para
		// la cápsula del personaje y las ruedas por rayos de los vehículos).
		const PHYS_STEP = 4;
		const phys = this.gridGeometry(PHYS_STEP, false);
		const shape = new (CANNON as any).Trimesh(Array.from(phys.pos), phys.idx);
		// Rendimiento: el octree de cannon funciona mal con un terreno casi plano. Los triángulos
		// que cruzan los planos de división (sobre todo en altura) quedan en los nodos superiores
		// y cada consulta devolvía ~1000 triángulos; además recorre todos los nodos. Como la malla
		// es una cuadrícula regular, la consulta se resuelve directamente por celdas
		// (2 triángulos por celda, en el orden de gridGeometry). Sirve tanto para las colisiones
		// esfera-trimesh como para los rayos (ruedas, pies del personaje, cámara).
		const cells = Math.round((2 * WORLD_HALF) / PHYS_STEP);
		const inv = 1 / PHYS_STEP;
		shape.tree.aabbQuery = (aabb: any, result: number[]): number[] =>
		{
			const l = aabb.lowerBound, u = aabb.upperBound;
			let i0 = Math.floor((l.x + WORLD_HALF) * inv), i1 = Math.floor((u.x + WORLD_HALF) * inv);
			let j0 = Math.floor((l.z + WORLD_HALF) * inv), j1 = Math.floor((u.z + WORLD_HALF) * inv);
			if (i1 < 0 || j1 < 0 || i0 >= cells || j0 >= cells) return result;
			if (i0 < 0) i0 = 0; if (j0 < 0) j0 = 0;
			if (i1 >= cells) i1 = cells - 1; if (j1 >= cells) j1 = cells - 1;
			for (let j = j0; j <= j1; j++)
			{
				for (let i = i0; i <= i1; i++)
				{
					const tri = (j * cells + i) * 2;
					result.push(tri, tri + 1);
				}
			}
			return result;
		};
		const body = new CANNON.Body({ mass: 0, shape });
		const tm = new CANNON.Material('terrain');
		tm.friction = 0.3;
		body.material = tm;
		this.world.physicsWorld.addBody(body);

		// Faldón exterior para que el horizonte no quede vacío
		const skirt = new THREE.Mesh(new THREE.RingBufferGeometry(WORLD_HALF * 0.98, 1400, 48, 1), this.mat('skirt', 0x7f9a4f));
		skirt.rotation.x = -Math.PI / 2;
		skirt.position.y = 9;
		this.world.graphicsWorld.add(skirt);
	}

	private buildWater(): void
	{
		this.waterTex = waterNormalTexture();
		this.waterTex.repeat.set(40, 40);
		const params: any = { color: 0x356f63, transparent: true, opacity: 0.86, normalMap: this.waterTex };
		const m = this.high
			? new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.18, metalness: 0.05, normalScale: new THREE.Vector2(0.5, 0.5) }, params))
			: new THREE.MeshPhongMaterial(Object.assign({ shininess: 60, specular: 0x557766, normalScale: new THREE.Vector2(0.4, 0.4) }, params));
		const water = new THREE.Mesh(new THREE.PlaneBufferGeometry(2 * WORLD_HALF, 2 * WORLD_HALF, 1, 1), m);
		water.rotation.x = -Math.PI / 2;
		water.position.y = WATER_Y - 0.25;
		water.receiveShadow = this.high;
		water.name = 'rio';
		this.world.graphicsWorld.add(water);
	}

	private buildRoads(): void
	{
		const pos: number[] = [], col: number[] = [], idx: number[] = [];
		const c1 = new THREE.Color(0xb39a6b), c2 = new THREE.Color(0x9c845a);
		for (const road of ROADS)
		{
			const pts: THREE.Vector2[] = [];
			for (let i = 0; i < road.length - 1; i++)
			{
				const a = new THREE.Vector2(road[i][0], road[i][1]), b = new THREE.Vector2(road[i + 1][0], road[i + 1][1]);
				const len = a.distanceTo(b);
				const steps = Math.max(1, Math.ceil(len / 2));
				for (let s = 0; s < steps; s++) pts.push(a.clone().lerp(b, s / steps));
			}
			const last = road[road.length - 1];
			pts.push(new THREE.Vector2(last[0], last[1]));
			const base = pos.length / 3;
			for (let i = 0; i < pts.length; i++)
			{
				const p = pts[i];
				const q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)];
				const dir = q.clone().sub(o).normalize();
				const nx = -dir.y, nz = dir.x;
				for (const side of [-1, 1])
				{
					const x = p.x + nx * 2.1 * side, z = p.y + nz * 2.1 * side;
					pos.push(x, terrainHeight(x, z) + 0.07, z);
					const cc = (i + (side > 0 ? 1 : 0)) % 3 === 0 ? c2 : c1;
					col.push(cc.r, cc.g, cc.b);
				}
				if (i < pts.length - 1)
				{
					const a = base + i * 2;
					idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
				}
			}
		}
		const geo = new THREE.BufferGeometry();
		geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
		geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
		geo.setIndex(idx);
		geo.computeVertexNormals();
		const m = this.high
			? new THREE.MeshStandardMaterial({ vertexColors: THREE.VertexColors, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
			: new THREE.MeshLambertMaterial({ vertexColors: THREE.VertexColors, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
		this.world.sky.csm.setupMaterial(m);
		const roads = new THREE.Mesh(geo, m);
		roads.receiveShadow = this.high;
		this.world.graphicsWorld.add(roads);
	}

	/* ------------------------------------------------------------------ */
	/* Puente de las variaciones                                           */
	/* ------------------------------------------------------------------ */

	private buildBridge(): void
	{
		const g = new THREE.Group();
		g.name = 'puente';
		this.world.graphicsWorld.add(g);
		const len = BRIDGE.x1 - BRIDGE.x0;
		const spanLen = len / BRIDGE.spans;
		const width = 5.2;
		const plank = plankTexture('#7a5230');
		plank.repeat.set(spanLen / 2, 2);
		for (let i = 0; i < BRIDGE.spans; i++)
		{
			const m = this.high ? new THREE.MeshStandardMaterial({ map: plank, color: 0x8b8b8b, roughness: 0.9 }) : new THREE.MeshLambertMaterial({ map: plank, color: 0x8b8b8b });
			this.world.sky.csm.setupMaterial(m);
			const cx = BRIDGE.x0 + spanLen * (i + 0.5);
			const span = this.mesh(new THREE.BoxBufferGeometry(spanLen - 0.12, 0.3, width), m, g, cx, BRIDGE.deckY - 0.15, BRIDGE.z);
			span.rotation.z = i % 2 ? 0.035 : -0.035;   // tramos “descalibrados” hasta repararlos
			this.bridgeSpans.push(span);
		}
		const wood = this.mat('wood-dark', 0x5a3b22);
		// Pilotes y barandas
		for (let i = 0; i <= BRIDGE.spans; i++)
		{
			const x = BRIDGE.x0 + spanLen * i;
			for (const s of [-1, 1])
			{
				this.mesh(new THREE.CylinderBufferGeometry(0.22, 0.26, 6.5, 8), wood, g, x, BRIDGE.deckY - 3.2, BRIDGE.z + s * (width / 2 - 0.2));
				this.mesh(new THREE.BoxBufferGeometry(0.18, 1.2, 0.18), wood, g, x, BRIDGE.deckY + 0.6, BRIDGE.z + s * (width / 2 - 0.1));
			}
		}
		for (const s of [-1, 1])
		{
			this.mesh(new THREE.BoxBufferGeometry(len, 0.12, 0.12), wood, g, (BRIDGE.x0 + BRIDGE.x1) / 2, BRIDGE.deckY + 1.15, BRIDGE.z + s * (width / 2 - 0.1));
			this.mesh(new THREE.BoxBufferGeometry(len, 0.08, 0.08), wood, g, (BRIDGE.x0 + BRIDGE.x1) / 2, BRIDGE.deckY + 0.6, BRIDGE.z + s * (width / 2 - 0.1));
			this.boxBody((BRIDGE.x0 + BRIDGE.x1) / 2, BRIDGE.deckY + 0.6, BRIDGE.z + s * (width / 2 + 0.05), len / 2, 0.75, 0.12);
		}
		// Tablero continuo (física)
		this.boxBody((BRIDGE.x0 + BRIDGE.x1) / 2, BRIDGE.deckY - 0.3, BRIDGE.z, len / 2 + 2.5, 0.3, width / 2);
		// Bandas zenú en los portales
		const zen = zenuTexture();
		const zm = new THREE.MeshBasicMaterial({ map: zen });
		for (const x of [BRIDGE.x0 - 0.6, BRIDGE.x1 + 0.6])
		{
			for (const s of [-1, 1]) this.mesh(new THREE.BoxBufferGeometry(0.4, 4.2, 0.4), wood, g, x, BRIDGE.deckY + 2.1, BRIDGE.z + s * (width / 2 + 0.2));
			const beam = this.mesh(new THREE.BoxBufferGeometry(0.5, 0.7, width + 0.9), zm, g, x, BRIDGE.deckY + 4.2, BRIDGE.z);
			zen.repeat.set(3, 1);
			void beam;
		}
	}

	/** Colorea los tramos reparados según el signo del cambio de la serie de referencia. */
	public setBridgeRepaired(repaired: boolean[]): void
	{
		this.bridgeSpans.forEach((span, i) =>
		{
			const m = span.material as any;
			if (repaired[i])
			{
				const ch = REFERENCE[i + 1] - REFERENCE[i];
				m.color.set(ch > 0 ? 0x7fbf8a : ch < 0 ? 0xd98a74 : 0xcfc7b4);
				span.rotation.z = 0;
			}
			else
			{
				m.color.set(0x8b8b8b);
				span.rotation.z = i % 2 ? 0.035 : -0.035;
			}
		});
	}

	/* ------------------------------------------------------------------ */
	/* Estaciones                                                          */
	/* ------------------------------------------------------------------ */

	private buildStations(): void
	{
		const beamTex = beamTexture();
		this.beam = new THREE.Mesh(new THREE.CylinderBufferGeometry(0.9, 0.9, 70, 16, 1, true),
			new THREE.MeshBasicMaterial({ map: beamTex, color: 0xf2c46b, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
		this.beam.visible = false;
		this.world.graphicsWorld.add(this.beam);

		for (const meta of STATIONS)
		{
			const L = STATION_POS[meta.id];
			const gy = terrainHeight(L.x, L.z);
			const group = new THREE.Group();
			group.position.set(L.x, gy, L.z);
			const ang = Math.atan2(L.ix - L.x, L.iz - L.z);
			group.rotation.y = ang;
			group.name = 'estacion-' + meta.id;
			this.world.graphicsWorld.add(group);
			const color = new THREE.Color(meta.color);
			const B = (lx: number, ly: number, lz: number, w: number, h: number, d: number, m: THREE.Material, collide = true, shadow = true) =>
			{
				const me = this.mesh(new THREE.BoxBufferGeometry(w, h, d), m, group, lx, ly, lz, 0, shadow);
				if (collide)
				{
					const c = Math.cos(ang), s = Math.sin(ang);
					this.boxBody(L.x + lx * c + lz * s, gy + ly, L.z - lx * s + lz * c, w / 2, h / 2, d / 2, ang);
				}
				return me;
			};
			this.buildStationModel(meta.id, group, B, color, gy);

			// Consola de interacción
			const cy = terrainHeight(L.ix, L.iz);
			const consoleBase = new THREE.Mesh(new THREE.CylinderBufferGeometry(0.35, 0.5, 1.0, 8), this.mat('console', 0x2b3436));
			consoleBase.position.set(L.ix, cy + 0.5, L.iz);
			consoleBase.castShadow = this.high;
			this.world.graphicsWorld.add(consoleBase);
			const screen = new THREE.Mesh(new THREE.CylinderBufferGeometry(0.55, 0.55, 0.08, 16), new THREE.MeshBasicMaterial({ color }));
			screen.position.set(L.ix, cy + 1.05, L.iz);
			this.world.graphicsWorld.add(screen);
			const ringMat = new THREE.MeshBasicMaterial({ color: STATE_COLOR.open, transparent: true, opacity: 0.85 });
			const ring = new THREE.Mesh(new THREE.RingBufferGeometry(1.6, 2.0, 40), ringMat);
			ring.rotation.x = -Math.PI / 2;
			ring.position.set(L.ix, cy + 0.09, L.iz);
			this.world.graphicsWorld.add(ring);
			const markerMat = new THREE.MeshBasicMaterial({ color: STATE_COLOR.open });
			const marker = new THREE.Mesh(new THREE.OctahedronBufferGeometry(0.45, 0), markerMat);
			marker.position.set(L.ix, cy + 2.6, L.iz);
			marker.scale.set(1, 1.5, 1);
			this.world.graphicsWorld.add(marker);
			const lt = labelTexture(meta.name, meta.color, meta.optional ? 'opcional' : undefined);
			const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: lt.tex, transparent: true, depthWrite: false, fog: false } as any));
			label.scale.set(6.4, 1.6, 1);
			label.position.set(L.ix, cy + 4.1, L.iz);
			this.world.graphicsWorld.add(label);
			this.stations.push({ id: meta.id, group, console: new THREE.Vector3(L.ix, cy, L.iz), marker, markerMat, ring, ringMat, label, state: 'open' });
		}
	}

	private buildStationModel(id: StationId, g: THREE.Group, B: (lx: number, ly: number, lz: number, w: number, h: number, d: number, m: THREE.Material, collide?: boolean, shadow?: boolean) => THREE.Mesh, color: THREE.Color, gy: number): void
	{
		const wood = this.mat('wood', 0x8a5a33), dark = this.mat('wood-dark', 0x5a3b22), thatch = this.mat('thatch', 0xc9a25a);
		const white = this.mat('white', 0xefe6d2), metal = this.mat('metal', 0x7b8a8f);
		const accent = this.mat('accent-' + id, color.getHex());
		const zen = new THREE.MeshBasicMaterial({ map: zenuTexture() });
		(zen.map as THREE.Texture).repeat.set(6, 1);
		const glass = new THREE.MeshPhongMaterial({ color: 0x9fd3d6, transparent: true, opacity: 0.45, shininess: 90 });
		const cyl = (r1: number, r2: number, h: number, seg = 10) => new THREE.CylinderBufferGeometry(r1, r2, h, seg);
		const M = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ry = 0) => this.mesh(geo, m, g, x, y, z, ry);

		switch (id)
		{
			case 'base': {
				// Palafito: pilotes, piso elevado, paredes de bahareque y techo de palma
				for (const [x, z] of [[-3, -2.5], [3, -2.5], [-3, 2.5], [3, 2.5]]) M(cyl(0.22, 0.25, 1.8), dark, x, 0.9, z);
				B(0, 1.75, 0, 7, 0.3, 6, wood);
				B(0, 3.1, -0.3, 6, 2.4, 4.6, white);
				B(0, 4.35, -0.3, 6.1, 0.35, 4.7, zen, false);
				const roof = M(new THREE.ConeBufferGeometry(5.4, 2.8, 4), thatch, 0, 5.9, -0.3, Math.PI / 4);
				roof.scale.set(1, 1, 0.85);
				B(0, 2.6, 2.0, 1.2, 1.7, 0.08, accent, false);   // puerta
				for (let i = 0; i < 4; i++) B(0, 0.25 + i * 0.4, 3.4 + i * 0.35, 1.6, 0.18, 0.4, wood, false);
				// Antena de la estación
				M(cyl(0.05, 0.05, 3.5, 6), metal, 2.4, 7.0, -1.6);
				M(new THREE.SphereBufferGeometry(0.18, 8, 6), accent, 2.4, 8.8, -1.6);
				break;
			}
			case 'casa': {
				// Casa de los Saberes: bohío circular con techo cónico de palma y banda zenú
				const walls = M(cyl(3.6, 3.6, 2.6, 18), white, 0, 1.3, 0);
				void walls;
				this.boxBody(g.position.x, gy + 1.3, g.position.z, 2.6, 1.3, 2.6);
				M(cyl(3.65, 3.65, 0.5, 18), zen, 0, 2.3, 0);
				M(new THREE.ConeBufferGeometry(4.8, 3.6, 18), thatch, 0, 4.4, 0);
				B(0, 1.1, 3.55, 1.3, 2.0, 0.2, accent, false);
				// Mesa de lectura con libros
				B(2.6, 0.45, 4.6, 1.8, 0.1, 0.9, wood, false);
				for (let i = 0; i < 4; i++) B(2.0 + i * 0.35, 0.62, 4.6, 0.25, 0.25 + (i % 2) * 0.1, 0.6, this.mat('book' + i, [0xb4442f, 0x1e6b6f, 0xe9a23b, 0x4f7a3a][i]), false);
				break;
			}
			case 'muelle': {
				// Caseta y muelle de tablones hacia el río (con plano cartesiano pintado)
				B(0, 1.3, -1.5, 4, 2.6, 3.2, white);
				M(new THREE.ConeBufferGeometry(3.4, 1.4, 4), accent, 0, 3.3, -1.5, Math.PI / 4);
				const L = STATION_POS.muelle;
				const z0 = L.z;
				const xEdge = riverX(z0) - riverHalfWidth(z0);
				const deckLen = 11;
				const x0 = xEdge - 3, x1 = xEdge + deckLen - 3;
				const plank = plankTexture('#8f6a42');
				plank.repeat.set(deckLen / 2, 1.5);
				const pm = this.high ? new THREE.MeshStandardMaterial({ map: plank, roughness: 0.9 }) : new THREE.MeshLambertMaterial({ map: plank });
				this.world.sky.csm.setupMaterial(pm);
				const deckY = 1.25;
				const deck = new THREE.Mesh(new THREE.BoxBufferGeometry(x1 - x0, 0.25, 3.4), pm);
				deck.position.set((x0 + x1) / 2, deckY, z0 + 3.5);
				deck.receiveShadow = this.high;
				this.world.graphicsWorld.add(deck);
				this.boxBody((x0 + x1) / 2, deckY - 0.1, z0 + 3.5, (x1 - x0) / 2, 0.22, 1.7);
				for (let x = x0 + 1; x <= x1; x += 2.5)
				{
					for (const s of [-1, 1])
					{
						const post = new THREE.Mesh(cyl(0.15, 0.17, 5, 6), dark);
						post.position.set(x, deckY - 2, z0 + 3.5 + s * 1.6);
						this.world.graphicsWorld.add(post);
					}
				}
				// Ejes pintados sobre el tablero
				const axisM = new THREE.MeshBasicMaterial({ color: 0xf4ecda });
				const ax = new THREE.Mesh(new THREE.PlaneBufferGeometry(x1 - x0 - 1, 0.08), axisM);
				ax.rotation.x = -Math.PI / 2; ax.position.set((x0 + x1) / 2, deckY + 0.13, z0 + 4.9);
				this.world.graphicsWorld.add(ax);
				const ay = new THREE.Mesh(new THREE.PlaneBufferGeometry(0.08, 2.8), axisM);
				ay.rotation.x = -Math.PI / 2; ay.position.set(x0 + 0.6, deckY + 0.13, z0 + 3.5);
				this.world.graphicsWorld.add(ay);
				for (let k = 1; k < 7; k++)
				{
					const t = new THREE.Mesh(new THREE.PlaneBufferGeometry(0.06, 0.4), axisM);
					t.rotation.x = -Math.PI / 2; t.position.set(x0 + 0.6 + k * (x1 - x0 - 1.5) / 6, deckY + 0.13, z0 + 4.9);
					this.world.graphicsWorld.add(t);
				}
				break;
			}
			case 'puente': {
				// Letrero al inicio del puente
				M(cyl(0.1, 0.1, 2.4, 6), dark, -1.5, 1.2, 0);
				B(-1.5, 2.3, 0, 2.2, 1.0, 0.12, accent, false);
				break;
			}
			case 'laboratorio': {
				B(0, 2.0, -1, 9, 4, 6.5, white);
				B(0, 4.1, -1, 9.2, 0.25, 6.7, accent, false);
				B(0, 0.6, -1, 9.1, 0.3, 6.6, accent, false, false);
				M(new THREE.SphereBufferGeometry(2.4, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass, 0, 4.2, -1);
				B(0, 1.3, 2.3, 1.6, 2.4, 0.1, this.mat('door-dark', 0x2b3436), false);
				// Tanques de caudal con nivel visible
				for (const [x, lvl] of [[-5.8, 0.55], [5.8, 0.8]] as [number, number][])
				{
					M(cyl(1.1, 1.1, 3.2, 14), glass, x, 1.6, -1);
					M(cyl(1.02, 1.02, 3.2 * lvl, 14), this.mat('tankwater', 0x2f8a86), x, 1.6 * lvl, -1);
					M(cyl(1.15, 1.15, 0.12, 14), metal, x, 3.25, -1);
				}
				break;
			}
			case 'torre': {
				// Torre de calibración: celosía de 14 m con plataforma y luz
				const H = 14;
				for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]])
				{
					const leg = M(new THREE.BoxBufferGeometry(0.22, H, 0.22), metal, x * 0.8, H / 2, z * 0.8);
					leg.rotation.z = -x * 0.012; leg.rotation.x = z * 0.012;
				}
				for (let y = 2; y < H; y += 2.4)
				{
					for (const r of [0, Math.PI / 2])
					{
						const br = M(new THREE.BoxBufferGeometry(2.7, 0.08, 0.08), metal, 0, y, 0, r);
						br.position.x = r ? 1.25 : 0; br.position.z = r ? 0 : 1.25;
						const br2 = M(new THREE.BoxBufferGeometry(2.7, 0.08, 0.08), metal, 0, y, 0, r);
						br2.position.x = r ? -1.25 : 0; br2.position.z = r ? 0 : -1.25;
					}
				}
				this.boxBody(g.position.x, gy + H / 2, g.position.z, 1.5, H / 2, 1.5);
				B(0, H, 0, 3.6, 0.25, 3.6, accent, false);
				M(cyl(0.05, 0.05, 3, 6), metal, 0, H + 1.6, 0);
				const lamp = M(new THREE.SphereBufferGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff5544 }), 0, H + 3.1, 0);
				lamp.name = 'torre-luz';
				// Caseta de instrumentos
				B(3.4, 1.1, 0, 2.2, 2.2, 2.2, white);
				break;
			}
			case 'mirador': {
				// Kiosco del consenso con banca y catalejo
				for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]])
					M(cyl(0.18, 0.2, 3.2), dark, x, 1.6, z);
				B(0, 0.15, 0, 7, 0.3, 7, wood, false);
				M(new THREE.ConeBufferGeometry(5.6, 2.2, 4), accent, 0, 4.3, 0, Math.PI / 4);
				M(cyl(4.0, 4.0, 0.35, 4), zen, 0, 3.25, 0, Math.PI / 4);
				B(0, 0.6, -2.2, 3.4, 0.15, 0.7, wood, false);
				M(cyl(0.06, 0.08, 1.2, 6), metal, 2, 0.9, -1.5);
				const scope = M(cyl(0.12, 0.16, 1.0, 10), metal, 2, 1.55, -1.5);
				scope.rotation.x = Math.PI / 2.6;
				break;
			}
			case 'observatorio': {
				M(cyl(4.2, 4.4, 3.6, 22), white, 0, 1.8, 0);
				this.boxBody(g.position.x, gy + 1.8, g.position.z, 3.1, 1.8, 3.1);
				M(new THREE.SphereBufferGeometry(4.25, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), this.mat('dome', 0x9fb3c8), 0, 3.6, 0);
				B(0, 5.5, 2.2, 1.2, 3.4, 0.4, accent, false, false);
				const tube = M(cyl(0.35, 0.45, 3.4, 12), metal, 0, 6.2, 2.4);
				tube.rotation.x = Math.PI / 3.2;
				B(0, 1.3, 4.25, 1.4, 2.4, 0.3, accent, false);
				break;
			}
		}
	}

	/** Actualiza los marcadores según el estado de la partida. */
	public setStationStates(states: { [id: string]: StationVisual }): void
	{
		let objective: StationObj | null = null;
		for (const st of this.stations)
		{
			const s = states[st.id] || 'open';
			st.state = s;
			st.markerMat.color.setHex(STATE_COLOR[s]);
			st.ringMat.color.setHex(STATE_COLOR[s]);
			st.ringMat.opacity = s === 'locked' ? 0.45 : 0.85;
			if (s === 'objective') objective = st;
		}
		if (objective)
		{
			this.beam.visible = true;
			this.beam.position.set(objective.console.x, objective.console.y + 35, objective.console.z);
		}
		else this.beam.visible = false;
	}

	/* ------------------------------------------------------------------ */
	/* Vegetación y utilería                                               */
	/* ------------------------------------------------------------------ */

	private buildVegetation(): void
	{
		const rnd = mulberry32(20261129);
		const count = this.high ? 900 : 380;
		const nearStation = (x: number, z: number) => Object.keys(STATION_POS).some((k) =>
		{
			const s = STATION_POS[k];
			return Math.hypot(x - s.x, z - s.z) < s.pad + 5 || Math.hypot(x - s.ix, z - s.iz) < 5;
		});
		const blocked = (x: number, z: number) =>
			Math.abs(x - riverX(z)) < riverHalfWidth(z) + 3 || distToRoads(x, z) < 4.5 || nearStation(x, z)
			|| Math.hypot(x - HELI_PAD.x, z - HELI_PAD.z) < 12 || Math.hypot(x - PLAYER_SPAWN.x, z - PLAYER_SPAWN.z) < 8
			|| Math.hypot(x - CAR_SPAWN.x, z - CAR_SPAWN.z) < 7 || (Math.abs(z - BRIDGE.z) < 9 && x > BRIDGE.x0 - 12 && x < BRIDGE.x1 + 12)
			|| Math.abs(x) > WORLD_HALF - 4 || Math.abs(z) > WORLD_HALF - 4;

		const kinds = { ceiba: [] as THREE.Matrix4[], palma: [] as THREE.Matrix4[], arbusto: [] as THREE.Matrix4[] };
		let tries = 0;
		while ((kinds.ceiba.length + kinds.palma.length + kinds.arbusto.length) < count && tries < count * 20)
		{
			tries++;
			const x = (rnd() * 2 - 1) * (WORLD_HALF - 6), z = (rnd() * 2 - 1) * (WORLD_HALF - 6);
			if (blocked(x, z)) continue;
			const dRiver = Math.abs(x - riverX(z)) - riverHalfWidth(z);
			const r = rnd();
			const kind = dRiver < 14 && r < 0.45 ? 'palma' : r < 0.62 ? 'ceiba' : r < 0.8 ? 'palma' : 'arbusto';
			const s = kind === 'arbusto' ? 0.7 + rnd() * 0.8 : 0.8 + rnd() * 0.6;
			const y = terrainHeight(x, z) - 0.1;
			const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * Math.PI * 2), new THREE.Vector3(s, s * (0.9 + rnd() * 0.25), s));
			kinds[kind].push(m);
			if (kind !== 'arbusto') this.boxBody(x, y + 2, z, 0.3 * s, 2, 0.3 * s);
		}
		const vm = this.high
			? new THREE.MeshStandardMaterial({ vertexColors: THREE.VertexColors, roughness: 0.9, flatShading: true })
			: new THREE.MeshLambertMaterial({ vertexColors: THREE.VertexColors, flatShading: true } as any);
		this.world.sky.csm.setupMaterial(vm);
		const geos = { ceiba: this.ceibaGeo(), palma: this.palmGeo(), arbusto: this.bushGeo() };
		for (const k of Object.keys(kinds))
		{
			const list: THREE.Matrix4[] = kinds[k];
			if (!list.length) continue;
			this.addInstancedChunks(geos[k], vm, list, this.high);
		}

		// Caña flecha en las orillas (fibra con la que se teje el sombrero vueltiao)
		const reeds: THREE.Matrix4[] = [];
		const nReeds = this.high ? 700 : 260;
		for (let i = 0; i < nReeds * 4 && reeds.length < nReeds; i++)
		{
			const z = (rnd() * 2 - 1) * (WORLD_HALF - 8);
			const side = rnd() < 0.5 ? -1 : 1;
			const x = riverX(z) + side * (riverHalfWidth(z) + rnd() * 3.5 - 0.6);
			if (Math.abs(z - BRIDGE.z) < 7 || Math.abs(z - STATION_POS.muelle.z - 3.5) < 4 || nearStation(x, z)) continue;
			const y = terrainHeight(x, z);
			if (y < -0.6) continue;
			const s = 0.6 + rnd() * 0.7;
			reeds.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28), new THREE.Vector3(s, s, s)));
		}
		const reedGeo = this.reedGeo();
		this.addInstancedChunks(reedGeo, vm, reeds, false);
	}

	/**
	 * Rendimiento: reparte las instancias en bloques de 80 m, cada uno con su propia esfera
	 * envolvente (los atributos de la geometría se comparten en GPU). Así three.js descarta los
	 * bloques fuera de cámara —también en las pasadas de sombra— y tick() oculta los que
	 * quedan más allá de la niebla. Antes se dibujaban todas las instancias en cada cuadro.
	 */
	private addInstancedChunks(geo: THREE.BufferGeometry, mat: THREE.Material, matrices: THREE.Matrix4[], castShadow: boolean): void
	{
		const CH = 80;
		geo.computeBoundingSphere();
		const geoR = geo.boundingSphere.radius + geo.boundingSphere.center.length();
		const groups = new Map<string, THREE.Matrix4[]>();
		const p = new THREE.Vector3();
		for (const m of matrices)
		{
			p.setFromMatrixPosition(m);
			const key = Math.floor((p.x + WORLD_HALF) / CH) + ',' + Math.floor((p.z + WORLD_HALF) / CH);
			if (!groups.has(key)) groups.set(key, []);
			groups.get(key).push(m);
		}
		groups.forEach((list) =>
		{
			const g = new THREE.BufferGeometry();
			for (const name of Object.keys(geo.attributes)) g.setAttribute(name, geo.attributes[name]);
			if (geo.index) g.setIndex(geo.index);
			const box = new THREE.Box3();
			const s = new THREE.Vector3();
			let maxScale = 1;
			for (const m of list) { p.setFromMatrixPosition(m); box.expandByPoint(p); s.setFromMatrixScale(m); maxScale = Math.max(maxScale, s.x, s.y, s.z); }
			const sphere = new THREE.Sphere();
			box.getBoundingSphere(sphere);
			sphere.radius += geoR * maxScale;
			g.boundingSphere = sphere;
			const im = new THREE.InstancedMesh(g, mat, list.length);
			list.forEach((m, i) => im.setMatrixAt(i, m));
			im.instanceMatrix.needsUpdate = true;
			im.castShadow = castShadow;
			im.receiveShadow = false;
			im.frustumCulled = true;	// three 0.113 lo desactiva por defecto en InstancedMesh
			this.world.graphicsWorld.add(im);
			this.vegChunks.push({ mesh: im, sphere });
		});
	}

	/** Oculta los bloques de vegetación que la niebla ya cubre por completo. */
	private cullVegetation(): void
	{
		const cam = this.world.camera.position;
		const far = (this.world.graphicsWorld.fog as THREE.Fog).far;
		for (const c of this.vegChunks) c.mesh.visible = c.sphere.distanceToPoint(cam) < far;
	}

	private colored(geo: THREE.BufferGeometry, color: number, jitter = 0.06, seed = 1): THREE.BufferGeometry
	{
		const g = geo.index ? geo.toNonIndexed() : geo;
		const n = g.attributes.position.count;
		const col = new Float32Array(n * 3);
		const base = new THREE.Color(color);
		const rnd = mulberry32(seed);
		for (let i = 0; i < n; i += 3)
		{
			const f = 1 + (rnd() - 0.5) * jitter * 2;
			for (let k = 0; k < 3; k++)
			{
				col[(i + k) * 3] = base.r * f; col[(i + k) * 3 + 1] = base.g * f; col[(i + k) * 3 + 2] = base.b * f;
			}
		}
		g.setAttribute('color', new THREE.BufferAttribute(col, 3));
		if (g.attributes.uv) g.deleteAttribute('uv');
		return g;
	}

	private ceibaGeo(): THREE.BufferGeometry
	{
		const trunk = new THREE.CylinderBufferGeometry(0.22, 0.38, 4, 6); trunk.translate(0, 2, 0);
		const c1 = new THREE.IcosahedronBufferGeometry(2.6, 0); c1.scale(1.25, 0.62, 1.25); c1.translate(0, 4.7, 0);
		const c2 = new THREE.IcosahedronBufferGeometry(1.7, 0); c2.scale(1.2, 0.6, 1.2); c2.translate(1.1, 5.5, 0.4);
		return BufferGeometryUtils.mergeBufferGeometries([this.colored(trunk, 0x6b4a2e, 0.05, 2), this.colored(c1, 0x3f7a2c, 0.12, 3), this.colored(c2, 0x4f8a34, 0.12, 4)]);
	}

	private palmGeo(): THREE.BufferGeometry
	{
		const parts: THREE.BufferGeometry[] = [];
		const trunk = new THREE.CylinderBufferGeometry(0.14, 0.24, 6.2, 6); trunk.translate(0, 3.1, 0);
		parts.push(this.colored(trunk, 0x8a7350, 0.08, 5));
		for (let i = 0; i < 7; i++)
		{
			const leaf = new THREE.ConeBufferGeometry(0.45, 3.2, 3);
			leaf.scale(1, 1, 0.25);
			leaf.translate(0, 1.6, 0);
			leaf.rotateZ(-1.15);
			leaf.rotateY((i / 7) * Math.PI * 2);
			leaf.translate(0, 6.1, 0);
			parts.push(this.colored(leaf, i % 2 ? 0x4b8a2e : 0x5d9a36, 0.1, 6 + i));
		}
		return BufferGeometryUtils.mergeBufferGeometries(parts);
	}

	private bushGeo(): THREE.BufferGeometry
	{
		const a = new THREE.IcosahedronBufferGeometry(0.9, 0); a.scale(1.2, 0.8, 1.1); a.translate(0, 0.6, 0);
		const b = new THREE.IcosahedronBufferGeometry(0.7, 0); b.translate(0.7, 0.5, 0.3);
		return BufferGeometryUtils.mergeBufferGeometries([this.colored(a, 0x557f2f, 0.15, 20), this.colored(b, 0x6b8f36, 0.15, 21)]);
	}

	private reedGeo(): THREE.BufferGeometry
	{
		const parts: THREE.BufferGeometry[] = [];
		for (let i = 0; i < 5; i++)
		{
			const r = new THREE.ConeBufferGeometry(0.05, 1.6 + i * 0.15, 3);
			r.translate(0, 0.8, 0);
			r.rotateZ((i - 2) * 0.12);
			r.rotateY(i * 1.3);
			r.translate(Math.cos(i * 2.1) * 0.2, 0, Math.sin(i * 2.1) * 0.2);
			parts.push(this.colored(r, i === 2 ? 0xb9a35e : 0x8aa04a, 0.1, 30 + i));
		}
		return BufferGeometryUtils.mergeBufferGeometries(parts);
	}

	private buildProps(): void
	{
		const g = this.world.graphicsWorld;
		// Limnímetro junto a la Base Sinú (regla para medir el nivel del río)
		const zb = STATION_POS.base.z - 2;
		const xb = riverX(zb) - riverHalfWidth(zb) + 1.2;
		const gauge = new THREE.Mesh(new THREE.BoxBufferGeometry(0.5, 8, 0.12), new THREE.MeshLambertMaterial({ map: gaugeTexture() }));
		gauge.position.set(xb, -3 + 4, zb);
		gauge.rotation.y = Math.PI / 2;
		g.add(gauge);
		const post = new THREE.Mesh(new THREE.BoxBufferGeometry(0.2, 8.4, 0.2), this.mat('wood-dark', 0x5a3b22));
		post.position.set(xb + 0.2, 1, zb);
		g.add(post);
		this.boxBody(xb, 1, zb, 0.3, 4, 0.3);

		// Helipuerto
		const pad = new THREE.Mesh(new THREE.CylinderBufferGeometry(5, 5, 0.3, 32), [
			this.mat('pad-side', 0x4a5153), new THREE.MeshLambertMaterial({ map: helipadTexture() }), this.mat('pad-side', 0x4a5153),
		] as any);
		pad.position.set(HELI_PAD.x, HELI_PAD.h + 0.05, HELI_PAD.z);
		pad.receiveShadow = this.high;
		g.add(pad);

		// Canoas que bajan por el río
		const hull = new THREE.SphereBufferGeometry(1, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
		hull.scale(0.55, 0.45, 2.6);
		const canoeMat = this.mat('canoe', 0x6a4426);
		for (let i = 0; i < (this.high ? 4 : 2); i++)
		{
			const c = new THREE.Group();
			const h = new THREE.Mesh(hull, canoeMat);
			h.castShadow = this.high;
			c.add(h);
			const seat = new THREE.Mesh(new THREE.BoxBufferGeometry(0.9, 0.06, 0.25), this.mat('wood', 0x8a5a33));
			seat.position.y = -0.1;
			c.add(seat);
			g.add(c);
			this.canoes.push({ mesh: c, z: -WORLD_HALF + i * 80 + 20, off: (i % 2 ? 1 : -1) * 3.5, speed: 0.8 + i * 0.15 });
		}
	}

	/* ------------------------------------------------------------------ */
	/* Personaje y vehículos (Sketchbook)                                  */
	/* ------------------------------------------------------------------ */

	private spawnActors(): void
	{
		const w = this.world;
		const lm = new LoadingManager(w);
		lm.onErrorCallback = (path) => { if (this.onError) this.onError('No se pudo cargar ' + path); };
		lm.onFinishedCallback = () =>
		{
			w.setTimeScale(1);
			this.ready = true;
			if (this.opts.spawnStation && this.opts.spawnStation !== 'base') this.respawnAtStation(this.opts.spawnStation);
			if (this.onReady) this.onReady();
		};
		const origProgress = w.onLoadingProgress;
		w.onLoadingProgress = (p) => { if (this.onProgress) this.onProgress(p); if (origProgress) origProgress(p); };

		lm.loadGLTF(w.assetsPath + 'boxman.glb', (gltf) =>
		{
			const p = new Character(gltf);
			const y = terrainHeight(PLAYER_SPAWN.x, PLAYER_SPAWN.z) + 1.2;
			p.setPosition(PLAYER_SPAWN.x, y, PLAYER_SPAWN.z);
			p.setOrientation(new THREE.Vector3(Math.sin(PLAYER_SPAWN.heading), 0, Math.cos(PLAYER_SPAWN.heading)), true);
			w.add(p);
			p.takeControl();
			this.player = p;
			this.safe.set(PLAYER_SPAWN.x, y, PLAYER_SPAWN.z);
		});
		lm.loadGLTF(w.assetsPath + 'car.glb', (gltf) =>
		{
			const car = new Car(gltf);
			this.carSpawn = new THREE.Object3D();
			this.carSpawn.position.set(CAR_SPAWN.x, terrainHeight(CAR_SPAWN.x, CAR_SPAWN.z) + 0.4, CAR_SPAWN.z);
			this.carSpawn.rotation.y = CAR_SPAWN.heading;
			w.graphicsWorld.add(this.carSpawn);
			car.spawnPoint = this.carSpawn;
			car.setPosition(this.carSpawn.position.x, this.carSpawn.position.y + 1, this.carSpawn.position.z);
			const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), CAR_SPAWN.heading);
			car.collision.quaternion.set(q.x, q.y, q.z, q.w);
			w.add(car);
			this.car = car;
		});
		lm.loadGLTF(w.assetsPath + 'heli.glb', (gltf) =>
		{
			const heli = new Helicopter(gltf);
			const sp = new THREE.Object3D();
			sp.position.set(HELI_PAD.x, HELI_PAD.h + 0.4, HELI_PAD.z);
			w.graphicsWorld.add(sp);
			heli.spawnPoint = sp;
			heli.setPosition(HELI_PAD.x, HELI_PAD.h + 1.4, HELI_PAD.z);
			const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
			heli.collision.quaternion.set(q.x, q.y, q.z, q.w);
			w.add(heli);
			this.heli = heli;
		});
	}

	public get vehicle(): Vehicle | null
	{
		if (!this.player || !this.player.occupyingSeat) return null;
		return this.player.occupyingSeat.vehicle as any;
	}

	public get mode(): ControlMode
	{
		if (!this.player) return 'loading';
		if (this.world.inputManager.inputReceiver === this.world.cameraOperator) return 'free';
		const v = this.vehicle;
		if (v instanceof Helicopter) return 'heli';
		if (v instanceof Car) return 'car';
		return 'foot';
	}

	/** Posición del jugador (o del vehículo que conduce). */
	public playerPosition(out = new THREE.Vector3()): THREE.Vector3
	{
		const v = this.vehicle;
		if (v) return out.copy(v.position);
		if (this.player) return out.copy(this.player.position);
		return out.set(PLAYER_SPAWN.x, 0, PLAYER_SPAWN.z);
	}

	/** Rumbo de la cámara (radianes, 0 = norte/−z). */
	public heading(): number
	{
		const d = new THREE.Vector3();
		this.world.camera.getWorldDirection(d);
		return Math.atan2(d.x, -d.z);
	}

	/**
	 * Busca un punto libre cerca de (x, z): fuera del cauce, de las plataformas de las
	 * estaciones y del helipuerto, para no superponer cuerpos físicos al teletransportar.
	 */
	public freeSpot(x: number, z: number, radius: number, clearPath = false): { x: number, z: number }
	{
		const statics = this.world.physicsWorld.bodies.filter((b) => b.mass === 0 && b.shapes.length && (b.shapes[0] as any).type !== 256);
		const radiusOf = (b: CANNON.Body) => { const he = (b.shapes[0] as any).halfExtents; return he ? Math.hypot(he.x, he.z) : ((b.shapes[0] as any).radius || 1); };
		// Distancia de un punto al segmento (x,z)→(px,pz) en planta.
		const segDist = (px: number, pz: number, cx: number, cz: number) =>
		{
			const dx = px - x, dz = pz - z;
			const L2 = dx * dx + dz * dz || 1;
			const u = Math.max(0, Math.min(1, ((cx - x) * dx + (cz - z) * dz) / L2));
			return Math.hypot(cx - (x + u * dx), cz - (z + u * dz));
		};
		const free = (px: number, pz: number) =>
		{
			if (clearPath)
			{
				for (const b of statics) if (segDist(px, pz, b.position.x, b.position.z) < radiusOf(b) + 0.7) return false;
				for (const k of Object.keys(STATION_POS))
				{
					const s = STATION_POS[k];
					if (segDist(px, pz, s.x, s.z) < s.pad * 0.6) return false;
				}
			}
			if (Math.abs(px) > WORLD_HALF - 8 || Math.abs(pz) > WORLD_HALF - 8) return false;
			if (Math.abs(px - riverX(pz)) < riverHalfWidth(pz) + 8) return false;
			// Terreno casi plano bajo el vehículo (evita que ruede por las orillas)
			const h0 = terrainHeight(px, pz);
			for (const [ox, oz] of [[2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2]]) if (Math.abs(terrainHeight(px + ox, pz + oz) - h0) > 0.45) return false;
			if (Math.hypot(px - HELI_PAD.x, pz - HELI_PAD.z) < 8) return false;
			for (const k of Object.keys(STATION_POS))
			{
				const s = STATION_POS[k];
				if (Math.hypot(px - s.x, pz - s.z) < s.pad + 2.5) return false;
			}
			// Cuerpos estáticos (troncos, cercas, muros, puente): se deja un margen para el vehículo.
			for (const b of statics) if (Math.hypot(px - b.position.x, pz - b.position.z) < radiusOf(b) + 3.2) return false;
			return true;
		};
		for (const r of [radius, radius * 1.6, radius * 2.4])
		{
			for (let i = 0; i < 12; i++)
			{
				const a = (i / 12) * Math.PI * 2;
				const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
				if (free(px, pz)) return { x: px, z: pz };
			}
		}
		return { x: x + radius, z };
	}

	/**
	 * La cámara orbital de Sketchbook no colisiona con el escenario. Aquí se acerca al
	 * objetivo si un colisionador estático (puente, edificios, troncos) se interpone y se
	 * mantiene siempre por encima del terreno y del agua.
	 */
	private keepCameraClear(): void
	{
		const w = this.world;
		const co = w.cameraOperator;
		if (w.inputManager.inputReceiver === co) return;	// cámara libre: sin restricciones
		const cam = w.camera;
		const tgt = co.target;
		this.camFrom.set(tgt.x, tgt.y, tgt.z);
		this.camTo.set(cam.position.x, cam.position.y, cam.position.z);
		let best = Infinity;
		w.physicsWorld.raycastAll(this.camFrom, this.camTo, { skipBackfaces: false, checkCollisionResponse: false } as any, (r: any) =>
		{
			if (r.body && r.body.mass === 0 && r.distance < best && r.shape && r.shape.type !== 256) best = r.distance;
		});
		let moved = false;
		if (best < Infinity)
		{
			const total = this.camFrom.distanceTo(this.camTo) || 1;
			const k = Math.max(0.15, (best - 0.25) / total);
			cam.position.set(tgt.x + (cam.position.x - tgt.x) * k, tgt.y + (cam.position.y - tgt.y) * k, tgt.z + (cam.position.z - tgt.z) * k);
			moved = true;
		}
		const ground = Math.max(terrainHeight(cam.position.x, cam.position.z), WATER_Y) + 0.45;
		if (cam.position.y < ground) { cam.position.y = ground; moved = true; }
		if (moved) cam.lookAt(tgt);
	}

	/** Coloca un cuerpo dinámico en reposo, con orientación vertical y rumbo `yaw`. */
	private placeBody(b: CANNON.Body, x: number, y: number, z: number, yaw = 0): void
	{
		b.position.set(x, y, z);
		(b as any).previousPosition && (b as any).previousPosition.set(x, y, z);
		(b as any).interpolatedPosition && (b as any).interpolatedPosition.set(x, y, z);
		b.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), yaw);
		(b as any).interpolatedQuaternion && (b as any).interpolatedQuaternion.copy(b.quaternion);
		b.velocity.setZero(); b.angularVelocity.setZero();
		(b as any).force && (b as any).force.setZero(); (b as any).torque && (b as any).torque.setZero();
		b.wakeUp();
	}

	/**
	 * Baja al jugador del vehículo de inmediato (sin animación). Se usa en el viaje rápido:
	 * el automóvil queda estacionado donde estaba y el helicóptero vuelve al helipuerto.
	 */
	public dismountNow(): void
	{
		const c = this.player;
		const v = this.vehicle;
		if (!c || !v) return;
		const seat = c.occupyingSeat;
		c.stopControllingVehicle();
		c.controlledObject = undefined;
		this.world.graphicsWorld.attach(c);
		c.modelContainer.visible = true;
		c.resetOrientation();
		c.setPhysicsEnabled(true);
		c.leaveSeat();
		if (seat && seat.door) seat.door.physicsEnabled = true;
		c.setState(new Idle(c));
		c.resetVelocity();
		c.takeControl();
		if (v === this.heli)
		{
			const yaw = 0;
			this.placeBody(v.collision, HELI_PAD.x, HELI_PAD.h + 1.2, HELI_PAD.z, yaw);
		}
	}

	/** Teletransporta al jugador cerca de una estación (si conduce, primero lo baja). */
	public respawnAtStation(id: StationId): void
	{
		if (this.vehicle) this.dismountNow();
		const L = STATION_POS[id];
		const dx = L.ix - L.x, dz = L.iz - L.z;
		const len = Math.hypot(dx, dz) || 1;
		const x = L.ix + (dx / len) * 2.5, z = L.iz + (dz / len) * 2.5;
		this.teleport(x, z);
		this.lastStation = id;
	}

	public teleport(x: number, z: number): void
	{
		if (!this.player) return;
		const y = terrainHeight(x, z);
		const v = this.vehicle;
		if (v)
		{
			const yaw = new THREE.Euler().setFromQuaternion(v.quaternion, 'YXZ').y;
			this.placeBody(v.collision, x, y + (v === this.heli ? 1.2 : 0.9), z, yaw);
		}
		else
		{
			this.player.setPosition(x, y + 1.2, z);
			this.player.resetVelocity();
		}
		this.safe.set(x, y + 1.2, z);
	}

	/** Lleva el automóvil junto al jugador (útil en móviles y en modo desarrollador). */
	public summonCar(): void
	{
		if (!this.car || !this.player || this.vehicle) return;
		const p = this.player.position;
		let spot = this.freeSpot(p.x, p.z, 4.5, true);
		if (Math.hypot(spot.x - p.x - 4.5, spot.z - p.z) < 0.01) spot = this.freeSpot(p.x, p.z, 4.5);
		const x = spot.x, z = spot.z;
		this.placeBody(this.car.collision, x, terrainHeight(x, z) + 0.9, z, Math.atan2(p.x - x, p.z - z) + Math.PI / 2);
	}

	/* ------------------------------------------------------------------ */
	/* Bucle                                                               */
	/* ------------------------------------------------------------------ */

	/**
	 * Resolución adaptativa: mide los fps reales en ventanas de 1 s y baja el pixel ratio
	 * (hasta 50 % en Medio, 70 % en Alto) cuando el equipo no alcanza ~45 fps; lo vuelve a
	 * subir cuando sobra rendimiento. Si aun al mínimo no llega a 24 fps, avisa una vez.
	 */
	private adaptResolution(): void
	{
		const now = performance.now();
		const p = this.perf;
		if (p.last === 0 || now - p.last > 2500) { p.last = now; p.t0 = now; p.frames = 0; return; }	// tras una pausa
		p.last = now;
		p.frames++;
		const span = now - p.t0;
		if (span < 1000) return;
		const fps = (p.frames * 1000) / span;
		p.fps = fps; p.t0 = now; p.frames = 0;
		const maxPR = Math.min(window.devicePixelRatio || 1, this.high ? 1.5 : 1);
		const minPR = Math.min(maxPR, this.high ? 0.7 : 0.5);
		let pr = this.world.renderer.getPixelRatio();
		if (fps < 45 && pr > minPR + 0.01) { pr = Math.max(minPR, pr * 0.85); p.up = 0; }
		else if (fps > 56 && pr < maxPR - 0.01) { if (++p.up >= 3) { pr = Math.min(maxPR, pr * 1.1); p.up = 0; } }
		else p.up = 0;
		this.world.setRenderScale(pr);
		if (pr <= minPR + 0.01 && fps < 24) { if (++p.slow === 6 && this.onSlow) this.onSlow(fps); }
		else p.slow = 0;
	}

	/** Estado del rendimiento (para pruebas y el panel de desarrollo). */
	public perfInfo(): { fps: number, pixelRatio: number }
	{
		return { fps: Math.round(this.perf.fps * 10) / 10, pixelRatio: Math.round(this.world.renderer.getPixelRatio() * 100) / 100 };
	}

	private tick(dt: number): void
	{
		this.time += dt;
		this.adaptResolution();
		this.vegTimer -= dt;
		if (this.vegTimer <= 0) { this.vegTimer = 0.25; this.cullVegetation(); }
		// Freno de estacionamiento: un automóvil sin conductor no rueda cuesta abajo.
		if (this.car)
		{
			const parked = this.car.controllingCharacter === undefined || this.car.controllingCharacter === null;
			if (parked !== this.carParked)
			{
				this.carParked = parked;
				this.car.setBrake(parked ? 1000000 : 0);
			}
		}
		if (this.waterTex) { this.waterTex.offset.y -= dt * 0.02; this.waterTex.offset.x = Math.sin(this.time * 0.1) * 0.02; }
		for (const st of this.stations)
		{
			st.marker.rotation.y += dt * 1.4;
			st.marker.position.y = st.console.y + 2.6 + Math.sin(this.time * 2 + st.console.x) * 0.15;
		}
		if (this.beam.visible) (this.beam.material as THREE.MeshBasicMaterial).opacity = 0.38 + Math.sin(this.time * 2.5) * 0.14;
		for (const c of this.canoes)
		{
			c.z += c.speed * dt;
			if (c.z > WORLD_HALF - 5) c.z = -WORLD_HALF + 5;
			const z = c.z;
			const x = riverX(z) + c.off;
			c.mesh.position.set(x, WATER_Y - 0.1 + Math.sin(this.time * 1.7 + c.off) * 0.05, z);
			const ahead = riverX(z + 1) + c.off;
			c.mesh.rotation.y = Math.atan2(ahead - x, 1);
			c.mesh.rotation.z = Math.sin(this.time * 1.3 + z) * 0.04;
			// Evita las canoas bajo el puente y el muelle
			c.mesh.visible = Math.abs(z - BRIDGE.z) > 4;
		}

		if (this.player && this.ready) this.keepCameraClear();

		if (this.player && this.ready)
		{
			const pos = this.playerPosition();
			// Proximidad a estaciones
			const mode = this.mode;
			const radius = mode === 'car' ? 7 : 3.4;
			let best: StationObj | null = null, bestD = Infinity;
			if (mode === 'foot' || mode === 'car')
			{
				for (const st of this.stations)
				{
					const d = Math.hypot(pos.x - st.console.x, pos.z - st.console.z);
					if (d < radius && d < bestD && Math.abs(pos.y - st.console.y) < 4) { best = st; bestD = d; }
				}
			}
			const nid = best ? best.id : null;
			if (nid !== this.near)
			{
				this.near = nid;
				if (nid) this.lastStation = nid;
				if (this.onNear) this.onNear(nid);
			}
			// Caída al río → vuelve a la orilla segura (sin penalización)
			this.splashCooldown -= dt;
			const inRiver = isRiver(pos.x, pos.z, 0.5);
			if (inRiver && pos.y < WATER_Y - 0.55 && this.splashCooldown <= 0 && mode !== 'heli')
			{
				this.splashCooldown = 1.5;
				this.teleport(this.safe.x, this.safe.z);
				if (this.onSplash) this.onSplash();
			}
			else if (mode === 'heli' && inRiver && pos.y < WATER_Y - 0.3 && this.splashCooldown <= 0)
			{
				this.splashCooldown = 1.5;
				this.teleport(HELI_PAD.x, HELI_PAD.z);
				if (this.onSplash) this.onSplash();
			}
			// Guarda la última posición segura en tierra
			this.safeTimer -= dt;
			if (this.safeTimer <= 0 && !isRiver(pos.x, pos.z, -2.5) && pos.y > WATER_Y + 0.4 && mode !== 'heli')
			{
				this.safeTimer = 0.5;
				this.safe.copy(pos);
			}
		}
		if (this.onFrame) this.onFrame(dt);
	}

	public setSuspended(s: boolean): void
	{
		this.world.suspended = s;
		this.world.inputManager.setEnabled(!s);
	}

	public dispose(): void
	{
		this.world.dispose();
	}
}
