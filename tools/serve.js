#!/usr/bin/env node
/**
 * Servidor estático mínimo (sin dependencias) para la versión compilada en dist/.
 * Uso: node tools/serve.js [puerto] [carpeta]   → http://localhost:8080
 * Escucha en 0.0.0.0 para poder abrir el juego desde otros dispositivos de la red local
 * (celulares o tabletas del aula) usando la IP del computador.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const port = Number(process.argv[2] || process.env.PORT || 8080);
const root = path.resolve(process.argv[3] || path.join(__dirname, '..', 'dist'));

const TYPES = {
	'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
	'.json': 'application/json', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary',
	'.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
	'.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
};

if (!fs.existsSync(path.join(root, 'index.html')))
{
	console.error(`No se encontró ${path.join(root, 'index.html')}. Ejecuta primero: npm run build`);
	process.exit(1);
}

const server = http.createServer((req, res) =>
{
	let rel;
	try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); }
	catch (e) { res.writeHead(400); res.end('Bad request'); return; }
	if (rel.endsWith('/')) rel += 'index.html';
	const file = path.normalize(path.join(root, rel));
	if (!file.startsWith(root)) { res.writeHead(403); res.end('Forbidden'); return; }
	fs.stat(file, (err, st) =>
	{
		if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('No encontrado'); return; }
		res.writeHead(200, {
			'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
			'Content-Length': st.size,
			'Cache-Control': 'no-cache',
		});
		if (req.method === 'HEAD') { res.end(); return; }
		fs.createReadStream(file).pipe(res);
	});
});

server.listen(port, '0.0.0.0', () =>
{
	console.log(`Sinú Quest disponible en http://localhost:${port}`);
	for (const list of Object.values(os.networkInterfaces()))
	{
		for (const a of list || []) if (a.family === 'IPv4' && !a.internal) console.log(`  En la red local: http://${a.address}:${port}`);
	}
	console.log('Ctrl+C para detener.');
});
