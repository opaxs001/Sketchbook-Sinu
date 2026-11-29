/**
 * Disposición del mundo (pura). La comparten el mundo 3D (Alto/Medio),
 * el mapa 2D (Bajo) y el minimapa, de modo que los tres perfiles muestran
 * el mismo territorio y las mismas estaciones.
 * Coordenadas en metros: x hacia el este, z hacia el sur. El río fluye de norte a sur.
 */

export const WORLD_HALF = 160;

export function riverX(z: number): number
{
	return 14 * Math.sin(z / 38) + 7 * Math.sin(z / 15 + 1.3);
}
export function riverHalfWidth(z: number): number
{
	return 10 + 2 * Math.sin(z / 23);
}

export interface Pad { x: number; z: number; r: number; h: number; }

export interface StationLayout
{
	x: number; z: number;
	/** Punto de interacción (consola) relativo a la estación. */
	ix: number; iz: number;
	pad: number;
	h: number;
}

/** Posiciones de las estaciones. */
export const STATION_POS: { [id: string]: StationLayout } = {
	base:         { x: -27, z: 52,  ix: -20, iz: 50, pad: 12, h: 1.6 },
	casa:         { x: -58, z: 22,  ix: -52, iz: 24, pad: 10, h: 1.8 },
	muelle:       { x: -22, z: 4,   ix: -14, iz: 4,  pad: 9,  h: 1.4 },
	puente:       { x: -40, z: -40, ix: -36, iz: -36, pad: 7, h: 1.4 },
	laboratorio:  { x: 22,  z: -74, ix: 22,  iz: -64, pad: 13, h: 1.8 },
	torre:        { x: 42,  z: -22, ix: 36,  iz: -18, pad: 9,  h: 2.2 },
	mirador:      { x: 46,  z: 36,  ix: 40,  iz: 32, pad: 11, h: 6.0 },
	observatorio: { x: 88,  z: -64, ix: 80,  iz: -60, pad: 11, h: 15.5 },
};

export const PLAYER_SPAWN = { x: -36, z: 70, heading: Math.PI };
export const CAR_SPAWN = { x: -44, z: 58, heading: Math.PI * 0.9 };
export const HELI_PAD = { x: 70, z: -40, h: 4.5 };

/** Puente de las variaciones: 6 tramos (uno por intervalo). */
export const BRIDGE = (() =>
{
	const z = -40;
	const cx = riverX(z);
	const half = riverHalfWidth(z) + 5;
	return { z, x0: cx - half, x1: cx + half, deckY: 1.6, spans: 6 };
})();

/** Caminos (polilíneas) — sirven para colorear el terreno y para el mapa 2D. */
export const ROADS: number[][][] = [
	[[-36, 74], [-34, 60], [-27, 46], [-30, 32], [-24, 14], [-24, -6], [-30, -24], [BRIDGE.x0 - 2, -40]],
	[[-30, 32], [-44, 26], [-56, 22]],
	[[BRIDGE.x1 + 2, -40], [4, -44], [14, -56], [22, -62]],
	[[4, -44], [22, -34], [36, -22], [40, -4], [42, 16], [44, 30]],
	[[22, -34], [50, -38], [HELI_PAD.x, HELI_PAD.z], [78, -52], [84, -60]],
];

/** Altura de la superficie del agua en reposo. */
export const WATER_Y = 0;

function smoothstep(e0: number, e1: number, x: number): number
{
	const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
	return t * t * (3 - 2 * t);
}

function gauss(x: number, z: number, cx: number, cz: number, s: number): number
{
	const dx = x - cx, dz = z - cz;
	return Math.exp(-(dx * dx + dz * dz) / (2 * s * s));
}

function hash(x: number, z: number): number
{
	const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
	return s - Math.floor(s);
}
function vnoise(x: number, z: number): number
{
	const xi = Math.floor(x), zi = Math.floor(z);
	const xf = x - xi, zf = z - zi;
	const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
	const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
	return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Altura del terreno natural (sin plataformas). */
function naturalHeight(x: number, z: number): number
{
	const d = Math.abs(x - riverX(z));
	const w = riverHalfWidth(z);
	// Lecho del río y orillas
	const bed = -3.2 + 1.2 * smoothstep(0, w, d);
	const bank = smoothstep(w - 2.5, w + 6, d);
	let h = bed * (1 - bank) + 1.2 * bank;

	// Llanura con ondulaciones suaves
	const plain = (vnoise(x / 22, z / 22) - 0.5) * 1.6 + (vnoise(x / 7, z / 7) - 0.5) * 0.35;
	h += plain * bank;

	// Colinas de la margen derecha (este) y lomas lejanas
	const hills = 15 * gauss(x, z, 90, -66, 26) + 5.5 * gauss(x, z, 48, 38, 16) + 9 * gauss(x, z, 120, 40, 30)
		+ 7 * gauss(x, z, -120, -100, 35) + 6 * gauss(x, z, -110, 110, 30) + 4 * gauss(x, z, 60, 120, 25);
	h += hills * bank;

	// Bordes del mundo: cerros que encierran el valle
	const edge = Math.max(Math.abs(x), Math.abs(z));
	h += smoothstep(120, 158, edge) * 14 * bank;
	return h;
}

const PADS: Pad[] = Object.keys(STATION_POS).filter((k) => k !== 'puente').map((k) =>
{
	const s = STATION_POS[k];
	return { x: s.x, z: s.z, r: s.pad, h: s.h };
}).concat([{ x: HELI_PAD.x, z: HELI_PAD.z, r: 8, h: HELI_PAD.h }, { x: PLAYER_SPAWN.x, z: PLAYER_SPAWN.z, r: 6, h: 1.4 }]);

/** Altura final del terreno, con plataformas niveladas para las estaciones. */
export function terrainHeight(x: number, z: number): number
{
	let h = naturalHeight(x, z);
	for (const p of PADS)
	{
		const dx = x - p.x, dz = z - p.z;
		const dist = Math.sqrt(dx * dx + dz * dz);
		if (dist < p.r + 8)
		{
			const t = 1 - smoothstep(p.r, p.r + 8, dist);
			h = h * (1 - t) + p.h * t;
		}
	}
	// Rampas de acceso al puente
	const bz = Math.abs(z - BRIDGE.z);
	if (bz < 5)
	{
		for (const ex of [BRIDGE.x0, BRIDGE.x1])
		{
			const dx = Math.abs(x - ex);
			if (dx < 8)
			{
				const t = (1 - smoothstep(2, 8, dx)) * (1 - smoothstep(3, 5, bz));
				h = h * (1 - t) + (BRIDGE.deckY - 0.15) * t;
			}
		}
	}
	return h;
}

export function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number
{
	const vx = bx - ax, vz = bz - az;
	const wx = px - ax, wz = pz - az;
	const l2 = vx * vx + vz * vz;
	let t = l2 > 0 ? (wx * vx + wz * vz) / l2 : 0;
	t = Math.max(0, Math.min(1, t));
	const cx = ax + t * vx, cz = az + t * vz;
	return Math.sqrt((px - cx) * (px - cx) + (pz - cz) * (pz - cz));
}

export function distToRoads(x: number, z: number): number
{
	let best = Infinity;
	for (const road of ROADS)
	{
		for (let i = 0; i < road.length - 1; i++)
		{
			const d = distToSegment(x, z, road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]);
			if (d < best) best = d;
		}
	}
	return best;
}

/** ¿El punto está sobre el cauce del río? */
export function isRiver(x: number, z: number, margin = 0): boolean
{
	return Math.abs(x - riverX(z)) < riverHalfWidth(z) - margin;
}

/** Pseudoaleatorio determinista (vegetación reproducible). */
export function mulberry32(seed: number): () => number
{
	let a = seed >>> 0;
	return () =>
	{
		a = (a + 0x6D2B79F5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
