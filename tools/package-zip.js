#!/usr/bin/env node
/**
 * Empaqueta la entrega de Sinú Quest en un ZIP (sin dependencias externas).
 *
 *   npm run build && npm run zip      → release/SinuQuest-v<versión>.zip
 *
 * Contenido:
 *   - Código fuente (src/sinu, src/ts, src/lib, src/img), pruebas, herramientas y configuración.
 *   - public/ (modelos .glb de Sketchbook, licencias, manifiesto).
 *   - dist/: versión compilada lista para jugar (requiere `npm run build` antes).
 *   - Documentación (README, docs/, licencias) y el reporte de validación con capturas.
 *   - Lanzadores JUGAR-Windows.bat y jugar.sh.
 *
 * Se excluyen node_modules, .git, salidas temporales y los archivos de la demostración
 * original de Sketchbook que Sinú Quest no usa (build/, src/blend, src/css, index.html raíz).
 * Siguen disponibles en el repositorio original: https://github.com/swift502/Sketchbook
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const TOP = 'SinuQuest';
const OUT_DIR = path.join(ROOT, 'release');
const OUT = path.join(OUT_DIR, `SinuQuest-v${pkg.version}.zip`);

const EXCLUDE = [
	/^node_modules\//, /^\.git\//, /^\.cache\//, /^\.test-dist\//, /^release\//, /^\.vscode\//,
	/^build\//, /^src\/blend\//, /^src\/css\//, /^index\.html$/, /^favicon\.ico$/,
	/^Unselected files\//, /(^|\/)\.DS_Store$/,
];

if (!fs.existsSync(path.join(ROOT, 'dist', 'index.html')) || !fs.existsSync(path.join(ROOT, 'dist', 'js', 'sinuquest.js')))
{
	console.error('Falta la versión compilada. Ejecuta primero: npm run build');
	process.exit(1);
}

// ── Lista de archivos ─────────────────────────────────────────────────────────
function walk(dir, base = '')
{
	const out = [];
	for (const name of fs.readdirSync(dir))
	{
		const rel = base ? base + '/' + name : name;
		const abs = path.join(dir, name);
		const st = fs.statSync(abs);
		if (st.isDirectory()) out.push(...walk(abs, rel));
		else if (st.isFile()) out.push(rel);
	}
	return out;
}

let files;
try
{
	files = execSync('git ls-files -co --exclude-standard', { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 })
		.split('\n').map((s) => s.trim()).filter(Boolean)
		.filter((f) => fs.existsSync(path.join(ROOT, f)) && fs.statSync(path.join(ROOT, f)).isFile());
}
catch (e)
{
	files = walk(ROOT).filter((f) => !/^dist\//.test(f));
}
files = files.filter((f) => !EXCLUDE.some((re) => re.test(f)));
files.push(...walk(path.join(ROOT, 'dist'), 'dist'));
files = Array.from(new Set(files)).sort();

// ── Lanzadores ────────────────────────────────────────────────────────────────
const extra = {
	'JUGAR-Windows.bat': [
		'@echo off',
		'chcp 65001 >nul',
		'cd /d "%~dp0"',
		'where node >nul 2>nul || (echo Necesitas Node.js 18 o superior: https://nodejs.org & pause & exit /b 1)',
		'echo Abriendo Sinu Quest en http://localhost:8080 ...',
		'start "" http://localhost:8080',
		'node tools\\serve.js 8080',
		'pause',
		'',
	].join('\r\n'),
	'jugar.sh': [
		'#!/usr/bin/env sh',
		'# Inicia Sinú Quest en http://localhost:8080 (requiere Node.js 18 o superior).',
		'cd "$(dirname "$0")"',
		'command -v node >/dev/null 2>&1 || { echo "Necesitas Node.js 18 o superior: https://nodejs.org"; exit 1; }',
		'( sleep 1; (xdg-open http://localhost:8080 || open http://localhost:8080) >/dev/null 2>&1 ) &',
		'exec node tools/serve.js 8080',
		'',
	].join('\n'),
};

// ── Escritor ZIP mínimo (deflate, CRC-32) ─────────────────────────────────────
const CRC_TABLE = (() =>
{
	const t = new Uint32Array(256);
	for (let n = 0; n < 256; n++)
	{
		let c = n;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
		t[n] = c >>> 0;
	}
	return t;
})();
function crc32(buf)
{
	if (typeof zlib.crc32 === 'function') return zlib.crc32(buf) >>> 0;
	let c = 0xFFFFFFFF;
	for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
	return (c ^ 0xFFFFFFFF) >>> 0;
}
function dosTime(d)
{
	const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
	const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
	return { time, date };
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const fd = fs.openSync(OUT, 'w');
let offset = 0;
const central = [];
const write = (b) => { fs.writeSync(fd, b); offset += b.length; };

function addEntry(name, data, mtime, executable)
{
	const nameBuf = Buffer.from(TOP + '/' + name, 'utf8');
	const crc = crc32(data);
	const STORE_EXT = /\.(png|jpe?g|glb|zip|woff2?|ico)$/i;
	let method = 8, comp = zlib.deflateRawSync(data, { level: 9 });
	if (STORE_EXT.test(name) || comp.length >= data.length) { method = 0; comp = data; }
	const { time, date } = dosTime(mtime);
	const flags = 0x0800;	// nombres en UTF-8

	const local = Buffer.alloc(30);
	local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(flags, 6);
	local.writeUInt16LE(method, 8); local.writeUInt16LE(time, 10); local.writeUInt16LE(date, 12);
	local.writeUInt32LE(crc, 14); local.writeUInt32LE(comp.length, 18); local.writeUInt32LE(data.length, 22);
	local.writeUInt16LE(nameBuf.length, 26); local.writeUInt16LE(0, 28);
	const at = offset;
	write(local); write(nameBuf); write(comp);

	const cen = Buffer.alloc(46);
	cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE((3 << 8) | 20, 4); cen.writeUInt16LE(20, 6);
	cen.writeUInt16LE(flags, 8); cen.writeUInt16LE(method, 10); cen.writeUInt16LE(time, 12); cen.writeUInt16LE(date, 14);
	cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(comp.length, 20); cen.writeUInt32LE(data.length, 24);
	cen.writeUInt16LE(nameBuf.length, 28); cen.writeUInt16LE(0, 30); cen.writeUInt16LE(0, 32);
	cen.writeUInt16LE(0, 34); cen.writeUInt16LE(0, 36);
	const mode = executable ? 0o100755 : 0o100644;
	cen.writeUInt32LE((mode << 16) >>> 0, 38); cen.writeUInt32LE(at, 42);
	central.push(Buffer.concat([cen, nameBuf]));
	return { size: data.length, comp: comp.length };
}

let raw = 0, packed = 0;
for (const f of files)
{
	const abs = path.join(ROOT, f);
	const st = fs.statSync(abs);
	const r = addEntry(f, fs.readFileSync(abs), st.mtime, /\.sh$/.test(f) || (st.mode & 0o111) !== 0);
	raw += r.size; packed += r.comp;
}
for (const [name, text] of Object.entries(extra))
{
	const r = addEntry(name, Buffer.from(text, 'utf8'), new Date(), name.endsWith('.sh'));
	raw += r.size; packed += r.comp;
}
const cdStart = offset;
for (const c of central) write(c);
const cdSize = offset - cdStart;
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(0, 4); end.writeUInt16LE(0, 6);
end.writeUInt16LE(central.length, 8); end.writeUInt16LE(central.length, 10);
end.writeUInt32LE(cdSize, 12); end.writeUInt32LE(cdStart, 16); end.writeUInt16LE(0, 20);
write(end);
fs.closeSync(fd);

const mb = (n) => (n / 1048576).toFixed(1) + ' MB';
console.log(`✔ ${path.relative(ROOT, OUT)}: ${central.length} archivos, ${mb(raw)} → ${mb(packed)}`);
