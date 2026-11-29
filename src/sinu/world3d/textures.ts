/** Texturas procedurales (canvas): sin archivos externos, sin licencias adicionales. */
import * as THREE from 'three';

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D]
{
	const c = document.createElement('canvas');
	c.width = w; c.height = h;
	return [c, c.getContext('2d')];
}

function tex(c: HTMLCanvasElement, repeat = true): THREE.CanvasTexture
{
	const t = new THREE.CanvasTexture(c);
	if (repeat) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; }
	t.anisotropy = 4;
	return t;
}

/** Franja con el motivo de la trenza zenú (sombrero vueltiao): grecas negras sobre caña clara. */
export function zenuTexture(): THREE.CanvasTexture
{
	const [c, g] = canvas(256, 64);
	g.fillStyle = '#efe2c0'; g.fillRect(0, 0, 256, 64);
	g.fillStyle = '#1f1a14';
	g.fillRect(0, 0, 256, 6); g.fillRect(0, 58, 256, 6);
	// Grecas escalonadas
	for (let i = 0; i < 8; i++)
	{
		const x = i * 32;
		g.fillRect(x + 4, 14, 24, 6);
		g.fillRect(x + 4, 14, 6, 36);
		g.fillRect(x + 4, 44, 18, 6);
		g.fillRect(x + 16, 26, 6, 24);
		g.fillRect(x + 16, 26, 12, 6);
	}
	return tex(c);
}

/** Regla del limnímetro: metros y décimas, como la del laboratorio. */
export function gaugeTexture(): THREE.CanvasTexture
{
	const [c, g] = canvas(64, 1024);
	g.fillStyle = '#f7f3e8'; g.fillRect(0, 0, 64, 1024);
	// 0 a 8 m de abajo hacia arriba (128 px por metro)
	for (let d = 0; d <= 80; d++)
	{
		const y = 1024 - d * 12.8;
		const major = d % 10 === 0, half = d % 5 === 0;
		g.fillStyle = d % 2 === 0 ? '#b4442f' : '#1f1a14';
		g.fillRect(0, y - 2, major ? 64 : half ? 44 : 28, major ? 4 : 2);
		if (major && d > 0)
		{
			g.font = 'bold 22px sans-serif';
			g.fillStyle = '#1f1a14';
			g.fillText(String(d / 10), 40, y + 22);
		}
	}
	return tex(c, false);
}

/** Mapa de normales para el agua: suma de ondas, repetible. */
export function waterNormalTexture(): THREE.CanvasTexture
{
	const N = 128;
	const [c, g] = canvas(N, N);
	const img = g.createImageData(N, N);
	const hgt = (x: number, y: number) =>
	{
		const u = (x / N) * Math.PI * 2, v = (y / N) * Math.PI * 2;
		return Math.sin(u * 3 + Math.sin(v * 2)) * 0.5 + Math.sin(v * 5 + u) * 0.3 + Math.sin((u + v) * 7) * 0.15 + Math.sin(u * 11 - v * 4) * 0.08;
	};
	for (let y = 0; y < N; y++)
	{
		for (let x = 0; x < N; x++)
		{
			const dx = hgt(x + 1, y) - hgt(x - 1, y);
			const dy = hgt(x, y + 1) - hgt(x, y - 1);
			const nx = -dx * 2, ny = -dy * 2, nz = 1;
			const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
			const i = (y * N + x) * 4;
			img.data[i] = (nx / l * 0.5 + 0.5) * 255;
			img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255;
			img.data[i + 2] = (nz / l * 0.5 + 0.5) * 255;
			img.data[i + 3] = 255;
		}
	}
	g.putImageData(img, 0, 0);
	return tex(c);
}

/** Tablones de madera. */
export function plankTexture(base = '#8a5a33'): THREE.CanvasTexture
{
	const [c, g] = canvas(128, 128);
	g.fillStyle = base; g.fillRect(0, 0, 128, 128);
	for (let i = 0; i < 8; i++)
	{
		const y = i * 16;
		g.fillStyle = `rgba(0,0,0,${0.08 + (i % 3) * 0.05})`;
		g.fillRect(0, y, 128, 16);
		g.fillStyle = 'rgba(0,0,0,.35)';
		g.fillRect(0, y + 15, 128, 1);
		for (let k = 0; k < 10; k++)
		{
			g.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`;
			g.fillRect(Math.random() * 128, y + Math.random() * 14, 20 + Math.random() * 40, 1);
		}
	}
	return tex(c);
}

/** Helipuerto. */
export function helipadTexture(): THREE.CanvasTexture
{
	const [c, g] = canvas(256, 256);
	g.fillStyle = '#5d6466'; g.fillRect(0, 0, 256, 256);
	g.strokeStyle = '#f2c46b'; g.lineWidth = 14;
	g.beginPath(); g.arc(128, 128, 100, 0, Math.PI * 2); g.stroke();
	g.fillStyle = '#f4ecda';
	g.fillRect(84, 70, 22, 116); g.fillRect(150, 70, 22, 116); g.fillRect(84, 118, 88, 20);
	return tex(c, false);
}

/** Etiqueta flotante con el nombre de una estación. */
export function labelTexture(text: string, color: string, sub?: string): { tex: THREE.CanvasTexture, aspect: number }
{
	const [c, g] = canvas(512, 128);
	g.font = '800 54px Fraunces, Georgia, serif';
	const w = Math.min(500, Math.max(g.measureText(text).width + 60, 200));
	const x0 = (512 - w) / 2;
	g.fillStyle = 'rgba(11,29,32,.82)';
	const r = 26;
	g.beginPath();
	g.moveTo(x0 + r, 8); g.lineTo(x0 + w - r, 8); g.quadraticCurveTo(x0 + w, 8, x0 + w, 8 + r);
	g.lineTo(x0 + w, 96 - r); g.quadraticCurveTo(x0 + w, 96, x0 + w - r, 96); g.lineTo(x0 + r, 96);
	g.quadraticCurveTo(x0, 96, x0, 96 - r); g.lineTo(x0, 8 + r); g.quadraticCurveTo(x0, 8, x0 + r, 8); g.fill();
	g.fillStyle = color; g.fillRect(x0 + 18, 84, w - 36, 6);
	g.fillStyle = '#f4ecda'; g.textAlign = 'center'; g.textBaseline = 'middle';
	g.fillText(text, 256, sub ? 44 : 52, 480);
	if (sub) { g.font = '600 22px sans-serif'; g.fillStyle = '#f2c46b'; g.fillText(sub, 256, 74, 460); }
	const t = tex(c, false);
	return { tex: t, aspect: 4 };
}

/** Degradado vertical para el haz de luz del objetivo. */
export function beamTexture(): THREE.CanvasTexture
{
	const [c, g] = canvas(4, 128);
	const grd = g.createLinearGradient(0, 0, 0, 128);
	grd.addColorStop(0, 'rgba(255,255,255,0)');
	grd.addColorStop(0.7, 'rgba(255,255,255,.55)');
	grd.addColorStop(1, 'rgba(255,255,255,.9)');
	g.fillStyle = grd; g.fillRect(0, 0, 4, 128);
	return tex(c, false);
}
