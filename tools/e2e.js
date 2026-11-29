#!/usr/bin/env node
/**
 * Pruebas de extremo a extremo de Sinú Quest en un navegador real (Chromium sin interfaz,
 * WebGL por software). Requiere haber ejecutado `npm run build`.
 *
 *   node tools/e2e.js            → todas las pruebas
 *   node tools/e2e.js menu 3d    → solo las indicadas
 *
 * Resultados: docs/validation/e2e-results.json y capturas en docs/validation/screenshots/.
 */
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { launch } = require('./browser');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'validation');
const SHOTS = path.join(OUT, 'screenshots');
const PORT = Number(process.env.E2E_PORT || 8093);
const BASE = process.env.E2E_URL || `http://localhost:${PORT}/`;
fs.mkdirSync(SHOTS, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
let browser;

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

async function newPage(opts = {})
{
	const ctx = await browser.createBrowserContext();
	const page = await ctx.newPage();
	if (opts.mobile) await page.emulate({ viewport: { width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 1, isLandscape: true }, userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' });
	else await page.setViewport({ width: 1280, height: 800 });
	page.errors = [];
	page.on('console', (m) => { if (m.type() === 'error') page.errors.push('console.error: ' + m.text()); });
	page.on('pageerror', (e) => page.errors.push('pageerror: ' + e.message));
	page.on('requestfailed', (r) => page.errors.push('requestfailed: ' + r.url()));
	await page.goto(BASE, { waitUntil: 'load' });
	if (opts.storage)
	{
		await page.evaluate((s) => { localStorage.clear(); for (const k of Object.keys(s)) localStorage.setItem(k, JSON.stringify(s[k])); }, opts.storage);
		await page.reload({ waitUntil: 'load' });
	}
	await page.waitForSelector('#menu-start', { timeout: 20000 }).catch(() => {});
	page.ctx = ctx;
	return page;
}

async function shot(page, name)
{
	await page.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 72 });
}

/** Pulsa un botón visible del panel superior (o del documento) cuyo texto contiene `text`. */
async function clickText(page, text, sel = 'button')
{
	const ok = await page.evaluate((text, sel) =>
	{
		const tops = Array.from(document.querySelectorAll('.overlay'));
		const root = tops.length ? tops[tops.length - 1] : document;
		const el = Array.from(root.querySelectorAll(sel)).find((b) => b.textContent.includes(text) && b.offsetParent !== null && !b.disabled);
		if (el) { el.click(); return true; }
		return false;
	}, text, sel);
	if (!ok) throw new Error(`No se encontró el botón «${text}»`);
	await sleep(120);
}

async function topPanelText(page)
{
	return page.evaluate(() => { const t = Array.from(document.querySelectorAll('.overlay')).pop(); return t ? t.innerText : ''; });
}

async function settingsFor(quality, extra = {})
{
	return { 'sinuquest.settings.v2': Object.assign({ quality, qualityChosen: true, narration: false, reduceMotion: true }, extra) };
}

async function newGame(page, name = 'Ana', group = '10A')
{
	await page.click('#menu-start');
	await page.waitForSelector('#np-name');
	await page.type('#np-name', name);
	await page.type('#np-group', group);
	await page.click('#np-go');
	await page.waitForFunction(() => window.sinu && window.sinu.game && (window.sinu.game.mode === '2d' || (window.sinu.game.river && window.sinu.game.river.ready)), { timeout: 120000 });
	await sleep(600);
}

async function closeAll(page)
{
	await page.evaluate(() => window.sinu.app.overlays.closeAll());
	await sleep(150);
}

async function holdKey(page, code, ms)
{
	await page.keyboard.down(code);
	await sleep(ms);
	await page.keyboard.up(code);
}

const pos = (page) => page.evaluate(() => window.sinu.game.river.playerPosition());
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

async function test(name, fn)
{
	const t0 = Date.now();
	const checks = [];
	const check = (label, cond, detail) => { checks.push({ label, ok: !!cond, detail: detail === undefined ? undefined : detail }); if (!cond) console.log(`   ✘ ${label}` + (detail !== undefined ? ` (${JSON.stringify(detail)})` : '')); else console.log(`   ✔ ${label}`); };
	console.log(`\n▶ ${name}`);
	let error = null;
	let page = null;
	try { page = await fn(check); }
	catch (e) { error = e.stack || String(e); console.log('   ✘ EXCEPCIÓN: ' + e.message); }
	if (page && page.errors)
	{
		const errs = page.errors.filter((e) => !/favicon|Autofocus/.test(e));
		check('Sin errores de JavaScript en la consola', errs.length === 0, errs.slice(0, 8));
	}
	if (page && page.ctx) await page.ctx.close().catch(() => {});
	const ok = !error && checks.every((c) => c.ok);
	results.push({ name, ok, ms: Date.now() - t0, checks, error });
}

/* ------------------------------------------------------------------ */
/* Pruebas                                                             */
/* ------------------------------------------------------------------ */

const TESTS = {
	async menu()
	{
		await test('Menú de inicio, créditos, configuración y contenidos', async (check) =>
		{
			const page = await newPage({ storage: await settingsFor('medium') });
			for (const id of ['menu-start', 'menu-continue', 'menu-contents', 'menu-credits', 'menu-settings', 'menu-fullscreen'])
				check(`Botón #${id} presente`, await page.$('#' + id));
			check('«Continuar partida» deshabilitado sin partidas', await page.$eval('#menu-continue', (b) => b.disabled));
			await shot(page, '01-menu');
			await page.click('#menu-credits');
			await sleep(300);
			const cr = await topPanelText(page);
			for (const s of ['Acosprimi Polo Romero', 'Universidad de Córdoba', 'Licenciatura en Informática', 'Inteligencia Artificial Aplicada a la Educación', 'Víctor Castro Pérez', 'Sketchbook', 'swift502', 'MIT', 'three.js', 'cannon.js'])
				check(`Créditos mencionan «${s}»`, cr.includes(s));
			await shot(page, '02-creditos');
			await closeAll(page);
			await page.click('#menu-settings');
			await sleep(300);
			const st = await topPanelText(page);
			for (const s of ['Perfil gráfico', 'Narración', 'Subtítulos', 'Contraste', 'Modo desarrollador'])
				check(`Configuración incluye «${s}»`, st.toLowerCase().includes(s.toLowerCase()));
			await shot(page, '03-configuracion');
			await closeAll(page);
			await page.click('#menu-fullscreen');
			await sleep(400);
			check('Pantalla completa responde (activa o explica la alternativa)', await page.evaluate(() => !!document.fullscreenElement || document.querySelectorAll('.overlay').length > 0));
			await closeAll(page);
			if (await page.evaluate(() => !!document.fullscreenElement)) await page.evaluate(() => document.exitFullscreen());
			await page.click('#menu-contents');
			await sleep(400);
			const n = await page.$$eval('.overlay .act-card', (els) => els.length);
			check('Contenidos abre la Casa de los Saberes con tarjetas (8 temas + refuerzo)', n >= 9, n);
			await shot(page, '04-contenidos');
			await page.click('.overlay .act-card[data-act]');
			await sleep(400);
			check('Un contenido se abre como actividad desde el menú', await page.$('.panel[data-activity]'));
			await closeAll(page);
			return page;
		});
	},

	async ['3d']()
	{
		await test('Mundo 3D (perfil Medio): física, estaciones, diagnóstico, vehículos', async (check) =>
		{
			const page = await newPage({ storage: await settingsFor('medium') });
			const t0 = Date.now();
			await newGame(page);
			check('El mundo 3D carga', await page.evaluate(() => window.sinu.game.mode === '3d' && window.sinu.game.river.ready), (Date.now() - t0) + ' ms');
			check('HUD y minimapa visibles', await page.$('.hud') && await page.$('.minimap'));
			check('Ayuda de controles visible', await page.$('.controls-help'));
			await sleep(2500);
			await shot(page, '10-mundo3d-inicio');
			const L = await page.evaluate(() => window.sinu.debug.layout.BRIDGE);

			// Física: reposo estable sobre el terreno (Trimesh)
			const p0 = await pos(page);
			const th0 = await page.evaluate((p) => window.sinu.debug.layout.terrainHeight(p.x, p.z), p0);
			check('El personaje reposa sobre el terreno (no atraviesa el Trimesh)', p0.y > th0 - 0.3 && p0.y < th0 + 2.5, { y: p0.y, terreno: th0 });

			// Caminar con WASD. Sketchbook limita cada paso a 1/30 s: con WebGL por software
			// (pocos fps) el tiempo simulado avanza más lento que el real, por eso se espera
			// a que se cumpla la condición en lugar de usar duraciones fijas.
			await closeAll(page);
			await page.keyboard.down('KeyW');
			await page.waitForFunction((p0) => { const p = window.sinu.game.river.playerPosition(); return Math.hypot(p.x - p0.x, p.z - p0.z) > 2; }, { timeout: 30000, polling: 200 }, p0).catch(() => {});
			await page.keyboard.up('KeyW');
			await sleep(600);
			const p1 = await pos(page);
			const th1 = await page.evaluate((p) => window.sinu.debug.layout.terrainHeight(p.x, p.z), p1);
			check('W mueve al personaje (> 2 m)', dist2(p0, p1) > 2, dist2(p0, p1).toFixed(2));
			check('Tras caminar sigue sobre el terreno', p1.y > th1 - 0.3 && p1.y < th1 + 2.5, { y: p1.y, terreno: th1 });
			await page.keyboard.down('Space');
			const maxY = await page.evaluate((y0) => new Promise((res) => { let m = y0; const t = performance.now(); const f = () => { m = Math.max(m, window.sinu.game.river.playerPosition().y); if (performance.now() - t < 6000 && m < y0 + 0.4) requestAnimationFrame(f); else res(m); }; f(); }), p1.y);
			await page.keyboard.up('Space');
			check('Espacio hace saltar al personaje', maxY > p1.y + 0.25, { antes: p1.y, maximo: maxY });
			await sleep(2500);

			// Estación bloqueada
			await page.evaluate(() => window.sinu.game.river.respawnAtStation('muelle'));
			await sleep(1500);
			check('Cerca del Muelle se detecta la estación', await page.evaluate(() => window.sinu.game.river.near === 'muelle'));
			check('El aviso indica que está bloqueada', await page.evaluate(() => document.querySelector('.prompt') && /bloqueada/i.test(document.querySelector('.prompt').textContent)));
			await page.keyboard.press('KeyE'); await sleep(400);
			check('E en estación bloqueada explica qué falta', /Base Sinú/.test(await topPanelText(page)), (await topPanelText(page)).slice(0, 120));
			await closeAll(page);

			// Base Sinú: entrar con E
			await page.evaluate(() => window.sinu.game.river.respawnAtStation('base'));
			await sleep(1500);
			check('Cerca de la Base se detecta la estación', await page.evaluate(() => window.sinu.game.river.near === 'base'));
			await shot(page, '11-base-sinu');
			await page.keyboard.press('KeyE'); await sleep(500);
			check('E abre el panel de la Base Sinú', await page.$('.station-panel'));
			check('El mundo se suspende con paneles abiertos', await page.evaluate(() => window.sinu.game.river.world.inputManager.enabled === false));
			await shot(page, '12-panel-base');
			await page.click('.act-card[data-act="comparacion"]'); await sleep(300);
			check('Actividad bloqueada antes del diagnóstico', /diagnóstico/i.test(await topPanelText(page)));
			await closeAll(page);
			await page.keyboard.press('KeyE'); await sleep(400);

			// Diagnóstico completo por la interfaz (respuestas correctas)
			await page.click('.act-card[data-act="diagnostico"]'); await sleep(400);
			check('Diagnóstico sin botón de pistas', await page.evaluate(() => { const b = document.querySelector('.panel[data-activity="diagnostico"] .hint-btn'); return !b || b.offsetParent === null; }));
			await clickText(page, 'No. Es la primera vez', 'button.choice');
			await clickText(page, 'Empezar el diagnóstico');
			const confirm = async () => { await clickText(page, 'Confirmar respuesta'); await sleep(200); await clickText(page, 'Sí, confirmar'); await sleep(250); };
			// Reto 1: 1,2 m
			await page.type('.panel[data-activity="diagnostico"] input', '1,2');
			await confirm();
			// Reto 2: (5; 3,2) — se usa el teclado alternativo del plano
			for (let i = 0; i < 5; i++) await page.click('.panel[data-activity="diagnostico"] button[aria-label="Día siguiente"]');
			for (let i = 0; i < 2; i++) await page.click('.panel[data-activity="diagnostico"] button[aria-label="Subir 0,1 m"]');
			await page.click('.panel[data-activity="diagnostico"] button[aria-label="Colocar punto"]');
			await shot(page, '13-diagnostico-plano');
			await confirm();
			// Reto 3: intervalo 5 (Sáb–Dom), −0,5
			await page.click('.panel[data-activity="diagnostico"] .chip[data-id="5"]');
			await page.type('.panel[data-activity="diagnostico"] input', '-0,5');
			await confirm();
			// Reto 4: tasa 0,15 (con punto decimal para comprobar ambos separadores)
			await page.type('.panel[data-activity="diagnostico"] input', '0.15');
			await confirm();
			// Reto 5: afirmación del máximo, evidencia viernes
			await page.click('.panel[data-activity="diagnostico"] .choice[data-id="max"]');
			await page.click('.panel[data-activity="diagnostico"] .chip[data-id="4"]');
			await confirm();
			await sleep(400);
			const res = await topPanelText(page);
			check('Diagnóstico muestra resultados solo al final: 5 de 5', /5 de 5/.test(res), res.slice(0, 200));
			await shot(page, '14-diagnostico-resultados');
			const diag = await page.evaluate(() => { const p = window.sinu.game.profile; return { fin: !!p.assessments.diagnostico.finishedAt, n: Object.keys(p.assessments.diagnostico.answers).length }; });
			check('Diagnóstico registrado con 5 respuestas únicas', diag.fin && diag.n === 5, diag);
			await closeAll(page);
			check('Comparación desbloqueada tras el diagnóstico', await page.evaluate(() => { const g = window.sinu.game; return !g.lockReason('comparacion'); }));

			// Agua: devolver a la orilla
			const wpt = await page.evaluate(() => { const d = window.sinu.debug.layout; const z = 40; return { x: d.riverX(z), z }; });
			await page.waitForFunction(() => !window.sinu.game.river.world.suspended && !document.querySelector('.overlay'), { timeout: 15000, polling: 200 }).catch(() => {});
			const t0w = await page.evaluate(() => window.sinu.game.river.world.physicsWorld.time); const w0 = Date.now();
			await page.evaluate((w) => { const r = window.sinu.game.river; r.player.setPosition(w.x, 0.6, w.z); r.player.resetVelocity(); }, wpt);
			// Fase 1: el personaje está realmente en el agua; fase 2: vuelve a tierra firme.
			await page.waitForFunction(() => { const r = window.sinu.game.river; const d = window.sinu.debug.layout; const p = r.playerPosition(); return Math.abs(p.x - d.riverX(p.z)) < d.riverHalfWidth(p.z) - 0.5; }, { timeout: 10000, polling: 100 }).catch(() => {});
			await page.waitForFunction(() => { const r = window.sinu.game.river; const d = window.sinu.debug.layout; const p = r.playerPosition(); return Math.abs(p.x - d.riverX(p.z)) > d.riverHalfWidth(p.z) - 0.5; }, { timeout: 40000, polling: 250 }).catch(() => {});
			await sleep(500);
			const pw = await pos(page);
			const inRiver = await page.evaluate((p) => { const d = window.sinu.debug.layout; return Math.abs(p.x - d.riverX(p.z)) < d.riverHalfWidth(p.z) - 0.5; }, pw);
			const wdbg = await page.evaluate(() => { const r = window.sinu.game.river; return { suspended: r.world.suspended, mode: r.mode, state: r.player.charState && r.player.charState.constructor.name, overlay: !!document.querySelector('.overlay'), t: r.world.physicsWorld.time, ts: r.world.params.Time_Scale, tst: r.world.timeScaleTarget, phys: r.player.physicsEnabled, inWorld: r.world.physicsWorld.bodies.indexOf(r.player.characterCapsule.body) >= 0, hidden: document.hidden, ready: r.ready }; });
			wdbg.dt = wdbg.t - t0w; wdbg.wall = (Date.now() - w0) / 1000;
			check('Caer al río devuelve al personaje a la orilla', !inRiver, Object.assign({}, pw, wdbg));
			await closeAll(page);

			// Puente: el tablero sostiene al personaje
			await page.evaluate((B) => { const r = window.sinu.game.river; r.player.setPosition((B.x0 + B.x1) / 2, B.deckY + 1.5, B.z); r.player.resetVelocity(); }, L);
			await sleep(2500);
			const pb = await pos(page);
			check('El tablero del puente tiene colisión (el personaje se sostiene)', Math.abs(pb.y - (L.deckY + 0.9)) < 0.9, { y: pb.y, deckY: L.deckY });
			await shot(page, '15-puente');
			await closeAll(page);

			// Automóvil
			await page.evaluate(() => window.sinu.game.river.respawnAtStation('base'));
			await sleep(800);
			await page.evaluate(() => window.sinu.game.river.summonCar());
			await sleep(2500);
			const car = await page.evaluate(() => { const r = window.sinu.game.river; const c = r.car; return { d: c.position.distanceTo(r.player.position), v: c.collision.velocity.length() }; });
			check('El automóvil aparece junto al jugador sin salir despedido', car.d < 12 && car.v < 3, car);
			await page.keyboard.press('KeyF');
			await page.waitForFunction(() => window.sinu.game.river.mode === 'car', { timeout: 45000, polling: 250 }).catch(() => {});
			check('F sube al automóvil', await page.evaluate(() => window.sinu.game.river.mode === 'car'));
			check('Controles de conducción en la ayuda', await page.evaluate(() => /acelerar|Acelerar/i.test(document.querySelector('.controls-help') ? document.querySelector('.controls-help').textContent : '')));
			const c0 = await pos(page);
			await page.keyboard.down('KeyW');
			await page.waitForFunction((p0) => { const p = window.sinu.game.river.playerPosition(); return Math.hypot(p.x - p0.x, p.z - p0.z) > 3; }, { timeout: 30000, polling: 200 }, c0).catch(() => {});
			await page.keyboard.up('KeyW');
			await sleep(300);
			const c1 = await pos(page);
			check('El automóvil avanza con W (> 3 m)', dist2(c0, c1) > 3, dist2(c0, c1).toFixed(2));
			const cy = await page.evaluate((p) => window.sinu.debug.layout.terrainHeight(p.x, p.z), c1);
			check('El automóvil rueda sobre el terreno', c1.y > cy - 0.5 && c1.y < cy + 3, { y: c1.y, terreno: cy });
			await shot(page, '16-automovil');
			await page.keyboard.press('KeyF');
			await page.waitForFunction(() => window.sinu.game.river.mode === 'foot', { timeout: 45000, polling: 250 }).catch(() => {});
			check('F baja del automóvil', await page.evaluate(() => window.sinu.game.river.mode === 'foot'));

			// Helicóptero
			await page.evaluate(() => { const d = window.sinu.debug.layout.HELI_PAD; window.sinu.game.river.teleport(d.x - 5, d.z); });
			await sleep(1200);
			await page.keyboard.press('KeyF');
			await page.waitForFunction(() => window.sinu.game.river.mode === 'heli', { timeout: 45000, polling: 250 }).catch(() => {});
			check('F sube al helicóptero', await page.evaluate(() => window.sinu.game.river.mode === 'heli'));
			const hy = await page.evaluate(() => { const d = window.sinu.debug.layout; const p = window.sinu.game.river.playerPosition(); return d.terrainHeight(p.x, p.z); });
			await page.keyboard.down('ShiftLeft');
			await page.waitForFunction((hy) => window.sinu.game.river.playerPosition().y > hy + 2, { timeout: 40000, polling: 250 }, hy).catch(() => {});
			await page.keyboard.up('ShiftLeft');
			const hp = await pos(page);
			check('El helicóptero se eleva con Shift', hp.y > hy + 1.5, { y: hp.y, terreno: hy });
			await shot(page, '17-helicoptero');

			// Mapa / viaje rápido y paneles
			await page.keyboard.press('KeyM'); await sleep(300);
			check('M abre el mapa con viaje rápido', await page.$('[data-travel="base"]'));
			await page.click('[data-travel="base"]'); await sleep(1500);
			check('El viaje rápido baja del helicóptero y lleva a la Base', await page.evaluate(() => window.sinu.game.river.mode === 'foot' && window.sinu.game.river.near === 'base'));
			const heliBack = await page.evaluate(() => { const r = window.sinu.game.river; const d = window.sinu.debug.layout.HELI_PAD; return Math.hypot(r.heli.position.x - d.x, r.heli.position.z - d.z); });
			check('El helicóptero vuelve a su helipuerto', heliBack < 3, heliBack.toFixed(2));
			await holdKey(page, 'KeyW', 600);
			check('Tras el viaje rápido el personaje responde a los controles', await page.evaluate(() => window.sinu.game.river.world.inputManager.inputReceiver === window.sinu.game.river.player));
			await page.keyboard.press('KeyP'); await sleep(400);
			check('P abre «Mi avance»', /avance/i.test(await topPanelText(page)));
			await shot(page, '18-mi-avance');
			await closeAll(page);
			await page.keyboard.press('Escape'); await sleep(300);
			check('Esc abre el menú de pausa', /Pausa/.test(await topPanelText(page)) || /Continuar/.test(await topPanelText(page)));
			await closeAll(page);
			const fps = await page.evaluate(() => new Promise((res) => { let n = 0; const t = performance.now(); const f = () => { n++; if (performance.now() - t < 2000) requestAnimationFrame(f); else res(n / 2); }; requestAnimationFrame(f); }));
			check('Rendimiento medido (WebGL por software, referencia)', true, fps.toFixed(1) + ' fps');
			// Guardado
			await page.evaluate(() => window.sinu.app.store.flush());
			await page.reload({ waitUntil: 'load' });
			await page.waitForSelector('#menu-continue');
			check('Tras recargar, «Continuar partida» está disponible', await page.$eval('#menu-continue', (b) => !b.disabled));
			await page.click('#menu-continue');
			await page.waitForFunction(() => window.sinu.game && window.sinu.game.river && window.sinu.game.river.ready, { timeout: 120000 });
			check('La partida continúa con el diagnóstico guardado', await page.evaluate(() => !!window.sinu.game.profile.assessments.diagnostico.finishedAt));
			return page;
		});
	},

	async high()
	{
		await test('Perfil Alto (sombras y materiales PBR)', async (check) =>
		{
			const page = await newPage({ storage: await settingsFor('high') });
			await newGame(page, 'Beto');
			check('El mundo 3D (Alto) carga', await page.evaluate(() => window.sinu.game.river.ready && window.sinu.game.river.world.quality === 'high'));
			check('Sombras activas en Alto', await page.evaluate(() => window.sinu.game.river.world.renderer.shadowMap.enabled));
			await sleep(2500);
			await shot(page, '19-perfil-alto');
			return page;
		});
	},

	async ['2d']()
	{
		await test('Perfil Bajo (2D, sin WebGL)', async (check) =>
		{
			const page = await newPage({ storage: await settingsFor('low') });
			await newGame(page, 'Caro');
			check('Se muestra el mapa 2D', await page.$('.map2d svg'));
			check('No se crea ningún canvas WebGL', await page.evaluate(() => document.querySelectorAll('canvas').length === 0 || !window.sinu.game.river));
			await sleep(800);
			await shot(page, '20-mapa-2d');
			await page.click('.st-node[data-id="base"]');
			await sleep(1600);
			check('Tocar la Base abre su panel', await page.$('.station-panel'));
			await closeAll(page);
			await page.evaluate(() => document.querySelector('.st-node[data-id="casa"]').focus());
			await page.keyboard.press('Enter');
			await sleep(1600);
			check('Teclado: Enter sobre una estación la abre', await page.$('.station-panel'));
			await closeAll(page);
			await page.click('.st-node[data-id="muelle"]');
			await sleep(1600);
			check('Estación bloqueada en 2D explica el requisito', /Base Sinú/.test(await topPanelText(page)));
			await closeAll(page);
			return page;
		});
	},

	async mobile()
	{
		await test('Móvil/tableta: controles táctiles en 3D', async (check) =>
		{
			const page = await newPage({ mobile: true, storage: await settingsFor('medium') });
			await newGame(page, 'Dani');
			check('Capa táctil visible', await page.$('.touch-layer'));
			check('Joystick y botones', await page.$('.joy-base') && (await page.$$('.tbtn')).length >= 2);
			const p0 = await pos(page);
			await page.touchscreen.touchStart(130, 280);
			for (let i = 1; i <= 8; i++) { await page.touchscreen.touchMove(130, 280 - i * 7); await sleep(40); }
			await page.waitForFunction((p0) => { const p = window.sinu.game.river.playerPosition(); return Math.hypot(p.x - p0.x, p.z - p0.z) > 1.5; }, { timeout: 30000, polling: 200 }, p0).catch(() => {});
			await page.touchscreen.touchEnd();
			await sleep(300);
			const p1 = await pos(page);
			check('El joystick mueve al personaje', dist2(p0, p1) > 1.5, dist2(p0, p1).toFixed(2));
			await shot(page, '21-movil-tactil');
			await page.evaluate(() => window.sinu.game.river.respawnAtStation('base'));
			await sleep(1500);
			const act = await page.$('.tbtn.act');
			check('Aparece el botón «Entrar» cerca de una estación', act && await act.evaluate((b) => b.offsetParent !== null));
			if (act) { const bb = await act.boundingBox(); await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); }
			await sleep(500);
			check('Tocar «Entrar» abre la estación', await page.$('.station-panel'));
			await shot(page, '22-movil-panel');
			return page;
		});
	},

	async activities()
	{
		await test('Modo desarrollador: todas las actividades abren y responden', async (check) =>
		{
			const page = await newPage({ storage: await settingsFor('low', { devMode: true }) });
			check('Insignia de modo desarrollador en el menú', await page.$('.dev-badge'));
			await newGame(page, 'Prueba');
			const sep = await page.evaluate(() => { window.sinu.app.store.flush(); const n = localStorage.getItem('sinuquest.save.v2'); const d = JSON.parse(localStorage.getItem('sinuquest.dev.v2') || '{}'); return { key: window.sinu.app.store.key, normal: n ? Object.keys(JSON.parse(n).profiles || {}).length : 0, dev: Object.keys(d.profiles || {}).length }; });
			check('Partida de prueba en almacenamiento separado', sep.key === 'sinuquest.dev.v2' && sep.normal === 0 && sep.dev === 1, sep);
			const missing = await page.evaluate(() => window.sinu.debug.missingRenderers());
			check('Todas las actividades del catálogo tienen implementación', missing.length === 0, missing);
			check('Panel de desarrollo visible', await page.$('.dev-panel'));
			const ids = await page.evaluate(() => window.sinu.debug.activities());
			check('Catálogo con todas las actividades', ids.length >= 40, ids.length);
			fs.mkdirSync(path.join(SHOTS, 'actividades'), { recursive: true });
			const perAct = [];
			for (const id of ids)
			{
				await closeAll(page);
				const before = page.errors.length;
				await page.evaluate((id) => window.sinu.game.openActivity(id), id);
				await sleep(350);
				const info = await page.evaluate((id) =>
				{
					const p = document.querySelector(`.panel[data-activity="${id}"]`);
					if (!p) return null;
					const body = p.querySelector('.panel-body');
					return {
						text: body.innerText.length, tasks: p.querySelectorAll('.task').length, checks: p.querySelectorAll('.task-check').length,
						crashed: /Ocurrió un error al abrir/.test(body.innerText), devKeys: p.querySelectorAll('.dev-key').length,
						hint: !!p.querySelector('.hint-btn') && p.querySelector('.hint-btn').offsetParent !== null,
					};
				}, id);
				await page.screenshot({ path: path.join(SHOTS, 'actividades', id + '.jpg'), type: 'jpeg', quality: 60 });
				// Comprobar sin responder y pedir pistas: nunca debe fallar.
				let hintTexts = [];
				if (info && !info.crashed)
				{
					await page.evaluate((id) => { document.querySelectorAll(`.panel[data-activity="${id}"] .task-check`).forEach((b) => { if (!b.disabled) b.click(); }); }, id);
					await sleep(150);
					if (info.hint)
					{
						for (let k = 0; k < 3; k++)
						{
							await page.evaluate((id) => { const b = document.querySelector(`.panel[data-activity="${id}"] .hint-btn`); if (b && !b.disabled) b.click(); }, id);
							await sleep(120);
						}
						hintTexts = await page.evaluate((id) => Array.from(document.querySelectorAll(`.panel[data-activity="${id}"] .hint-bubble`)).map((e) => e.innerText), id);
					}
				}
				const newErr = page.errors.slice(before);
				const ok = info && !info.crashed && info.text > 40 && newErr.length === 0;
				perAct.push({ id, ok, ...info, hintTexts: hintTexts.join(' | ').slice(0, 300), errors: newErr });
				check(`Actividad «${id}» abre (${info ? info.tasks + ' tareas' : 'sin panel'})`, ok, newErr.length ? newErr : undefined);
			}
			fs.writeFileSync(path.join(OUT, 'e2e-activities.json'), JSON.stringify(perAct, null, 2));
			await closeAll(page);
			// Saltar a actividad desde el panel de desarrollo
			const devBtn = await page.$('.dev-panel button[data-dev-act="exp3"]');
			if (devBtn) await devBtn.evaluate((b) => b.click());
			await sleep(300);
			check('El panel de desarrollo salta a una actividad', await page.$('.panel[data-activity="exp3"]'));
			await closeAll(page);
			await shot(page, '23-modo-desarrollador');
			return page;
		});
	},

	async solve()
	{
		await test('Resolver actividades por la interfaz (correctas, errores, pistas y evidencias)', async (check) =>
		{
			const page = await newPage({ storage: await settingsFor('low') });
			await newGame(page, 'Sofía', '10C');
			// Solo para la prueba: desbloquea estaciones sin recorrer la cadena completa.
			await page.evaluate(() => { window.sinu.game.unlockAll = true; });
			const T = (act, task) => `.panel[data-activity="${act}"] .task[data-task="${task}"]`;
			const fill = (act, task, idx, val) => page.evaluate((s, idx, val) =>
			{
				const inp = document.querySelectorAll(s + ' input')[idx];
				inp.value = val; inp.dispatchEvent(new Event('input', { bubbles: true }));
			}, T(act, task), idx, val);
			const press = async (act, task) => { await page.evaluate((s) => document.querySelector(s + ' .task-check').click(), T(act, task)); await sleep(200); };
			const fb = (act, task) => page.evaluate((s) => document.querySelector(s + ' .feedback').innerText, T(act, task));
			const solved = (act, task) => page.evaluate((s) => document.querySelector(s).classList.contains('solved'), T(act, task));
			const rec = (act) => page.evaluate((a) => { const p = window.sinu.game.profile; const r = p.activities[a]; return r ? JSON.parse(JSON.stringify(r)) : null; }, act);

			// ── Tasas: e1 al primer intento (con punto decimal), e2 con un error típico y reintento (con coma), e3 elección.
			await page.evaluate(() => window.sinu.game.openActivity('tasas')); await sleep(400);
			check('Antes de responder no se muestra la solución', !/0,45 m\/día|\+0,60 m\/día/.test(await topPanelText(page)));
			await fill('tasas', 'e1', 0, '0.9'); await fill('tasas', 'e1', 1, '0.45'); await press('tasas', 'e1');
			check('Tasas e1 correcta al primer intento (punto decimal)', await solved('tasas', 'e1'));
			await fill('tasas', 'e2', 0, '-0,3'); await fill('tasas', 'e2', 1, '-0,3'); await press('tasas', 'e2');
			const fe2 = await fb('tasas', 'e2');
			check('Error típico (tasa = cambio) recibe retroalimentación específica, sin la respuesta', !(await solved('tasas', 'e2')) && fe2.length > 10 && !/−0,10|-0,10|-0,1\b/.test(fe2), fe2.slice(0, 160));
			await fill('tasas', 'e2', 1, '-0,1'); await press('tasas', 'e2');
			check('Tasas e2 correcta en el reintento (coma decimal)', await solved('tasas', 'e2'));
			await page.evaluate((s) => document.querySelector(s + ' .chip[data-id="jv"]').click(), T('tasas', 'e3')); await press('tasas', 'e3');
			check('Tasas e3 (comparar rapidez) correcta', await solved('tasas', 'e3'));
			const rt = await rec('tasas');
			check('Evidencia: e1 primer intento, e2 un error + reintento, actividad completada', rt && rt.status === 'completed' && rt.checks.e1.attempts.length === 1 && rt.checks.e1.attempts[0].ok && rt.checks.e2.attempts.length === 2 && !rt.checks.e2.attempts[0].ok && rt.checks.e2.attempts[1].ok, rt && { status: rt.status, e1: rt.checks.e1.attempts.length, e2: rt.checks.e2.attempts.map((a) => a.ok) });
			const ind = await page.evaluate(() => { const g = window.sinu; return g.debug.indicators ? g.debug.indicators('tasas') : null; });
			if (ind) check('Indicadores: no cuenta como primer intento global; 1 reintento', !ind.firstAttemptCorrect && ind.retries === 1 && ind.wrong === 1, ind);
			await closeAll(page);

			// ── Intervalos (puente): seis tramos; una pista en el primero.
			await page.evaluate(() => window.sinu.game.openActivity('intervalos')); await sleep(400);
			await page.evaluate(() => { const b = document.querySelector('.panel[data-activity="intervalos"] .hint-btn'); if (b) b.click(); }); await sleep(200);
			const hint1 = await page.evaluate(() => Array.from(document.querySelectorAll('.panel[data-activity="intervalos"] .hint-bubble')).map((e) => e.innerText).join(' '));
			check('La primera pista es una pregunta orientadora, sin el valor', /\?/.test(hint1) && !/\+0,4/.test(hint1), hint1.slice(0, 160));
			const ivs = await page.evaluate(() => { const R = [2.4, 2.8, 3.3, 3.0, 3.6, 3.2, 2.7]; return R.slice(1).map((v, i) => Math.round((v - R[i]) * 10) / 10); });
			for (let i = 0; i < 6; i++)
			{
				const ch = ivs[i]; const kind = ch > 0 ? 'aumento' : ch < 0 ? 'disminucion' : 'constante';
				await page.evaluate((s, kind) => document.querySelector(s + ` .chip[data-id="${kind}"]`).click(), T('intervalos', 'tramo' + i), kind);
				await fill('intervalos', 'tramo' + i, 0, (ch > 0 ? '+' : '') + String(ch).replace('.', ','));
				await press('intervalos', 'tramo' + i);
			}
			const ri = await rec('intervalos');
			const allSpans = ri && [0, 1, 2, 3, 4, 5].every((i) => ri.checks['tramo' + i] && ri.checks['tramo' + i].solved);
			check('Los seis tramos del puente quedan reparados', allSpans, ivs.join(' '));
			check('La pista quedó registrada como ayuda', ri && (ri.hints >= 1 || Object.values(ri.checks).some((c) => c.hints >= 1)));
			check('Puente marcado como reparado en el progreso', await page.evaluate(() => window.sinu.game.profile.activities.intervalos.status === 'completed'));
			await closeAll(page);

			// ── Desafío 1: tocar el punto en la gráfica y registrar día + altura (error típico: confundir con el mayor incremento).
			await page.evaluate(() => window.sinu.game.openActivity('des1')); await sleep(400);
			await page.click(T('des1', 'accion') + ' circle[aria-label="Punto del Viernes"]'); await sleep(150);
			await press('des1', 'accion');
			check('Desafío 1: el punto máximo se selecciona tocando la gráfica', await solved('des1', 'accion'));
			await page.select(T('des1', 'registro') + ' select', '4');
			await fill('des1', 'registro', 0, '0,6'); await press('des1', 'registro');
			const fd = await fb('des1', 'registro');
			check('Confundir máximo con mayor incremento tiene retroalimentación propia', !(await solved('des1', 'registro')) && fd.length > 10 && !/3,6/.test(fd), fd.slice(0, 160));
			await fill('des1', 'registro', 0, '3,6 m'); await press('des1', 'registro');
			check('Desafío 1 completado (acepta la unidad escrita)', await solved('des1', 'registro'));
			await closeAll(page);

			// ── La partida guarda todo y se recupera tras recargar.
			await page.evaluate(() => window.sinu.app.store.flush());
			await page.reload({ waitUntil: 'load' });
			await page.waitForSelector('#menu-continue');
			const saved = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('sinuquest.save.v2')); const p = (s.profiles && Object.values(s.profiles)[0]) || null; return p ? ['tasas', 'intervalos', 'des1'].map((a) => p.activities[a] && p.activities[a].status) : null; });
			check('El progreso persiste después de recargar', saved && saved.every((s) => s === 'completed'), saved);
			return page;
		});
	},

	async assess()
	{
		await test('Evaluaciones, explicación e informe por la interfaz', async (check) =>
		{
			const page = await newPage({ storage: await settingsFor('low') });
			await newGame(page, 'Tomás', '10C');
			const P = (a) => `.panel[data-activity="${a}"]`;
			const confirm = async () => { await clickText(page, 'Confirmar respuesta'); await sleep(150); await clickText(page, 'Sí, confirmar'); await sleep(200); };
			const noCorrection = async (a) => page.evaluate((s) => { const el = document.querySelector(s); return !el.querySelector('.feedback.ok.show, .feedback.bad.show') && !/Correcto|Incorrecto/.test(el.innerText); }, P(a));
			const placePoint = async (a, day, level) =>
			{
				for (let i = 0; i < day; i++) await page.click(`${P(a)} button[aria-label="Día siguiente"]`);
				for (let k = 0; k < 60; k++)
				{
					const cur = await page.evaluate((s) => { const g = document.querySelector(s + ' [role="group"][aria-label="Colocar punto con botones"]'); const m = g && g.innerText.match(/(\d+,\d)\s*m/); return m ? parseFloat(m[1].replace(',', '.')) : null; }, P(a));
					if (cur === null || Math.abs(cur - level) < 0.01) break;
					await page.click(`${P(a)} button[aria-label="${cur < level ? 'Subir 0,1 m' : 'Bajar 0,1 m'}"]`);
				}
				await page.click(`${P(a)} button[aria-label="Colocar punto"]`);
			};

			// ── Diagnóstico con un error deliberado en el reto 4.
			await page.evaluate(() => window.sinu.game.openActivity('diagnostico')); await sleep(400);
			await clickText(page, 'No. Es la primera vez', 'button.choice');
			await clickText(page, 'Empezar el diagnóstico');
			await page.type(`${P('diagnostico')} input`, '1,2'); await confirm();
			let clean = await noCorrection('diagnostico');
			await placePoint('diagnostico', 5, 3.2); await confirm();
			clean = clean && await noCorrection('diagnostico');
			await page.click(`${P('diagnostico')} .chip[data-id="5"]`); await page.type(`${P('diagnostico')} input`, '-0,5'); await confirm();
			clean = clean && await noCorrection('diagnostico');
			await page.type(`${P('diagnostico')} input`, '0,2'); await confirm();
			clean = clean && await noCorrection('diagnostico');
			check('Durante el diagnóstico no hay corrección ni pistas entre retos', clean);
			await page.click(`${P('diagnostico')} .choice[data-id="max"]`); await page.click(`${P('diagnostico')} .chip[data-id="4"]`); await confirm();
			await sleep(300);
			const rd = await topPanelText(page);
			check('Diagnóstico: resultado al final (4 de 5 con un error deliberado)', /4 de 5/.test(rd), rd.slice(0, 120));
			await closeAll(page);
			await page.evaluate(() => window.sinu.game.openActivity('diagnostico')); await sleep(300);
			check('El diagnóstico no se puede repetir (única respuesta)', !(await page.$(`${P('diagnostico')} input`)) && /4 de 5/.test(await topPanelText(page)));
			await closeAll(page);

			// ── Verificación final: serie distinta, todas correctas.
			await page.evaluate(() => { window.sinu.game.unlockAll = true; window.sinu.game.openActivity('verificacion'); }); await sleep(400);
			await clickText(page, 'Empezar la verificación');
			await page.type(`${P('verificacion')} input`, '1,4'); await confirm();
			await placePoint('verificacion', 1, 3.4); await confirm();
			await page.click(`${P('verificacion')} .chip[data-id="4"]`); await page.type(`${P('verificacion')} input`, '-0,6'); await confirm();
			await page.type(`${P('verificacion')} input`, '0,55'); await confirm();
			await page.click(`${P('verificacion')} .choice[data-id="max"]`); await page.click(`${P('verificacion')} .chip[data-id="4"]`); await confirm();
			await sleep(300);
			const rv = await topPanelText(page);
			check('Verificación final: 5 de 5 con la serie final', /5 de 5/.test(rv), rv.slice(0, 120));
			check('Comparación diagnóstico frente a verificación por habilidad', /Diagnóstico frente a verificación/.test(rv));
			const sc = await page.evaluate(() => { const p = window.sinu.game.profile; return { d: Object.values(p.assessments.diagnostico.answers).filter((a) => a.ok).length, v: Object.values(p.assessments.verificacion.answers).filter((a) => a.ok).length }; });
			check('Puntajes guardados (diagnóstico 4, verificación 5)', sc.d === 4 && sc.v === 5, sc);
			await closeAll(page);

			// ── Explicación propia: reglas de entrega y autoevaluación.
			await page.evaluate(() => window.sinu.game.openActivity('explicacion')); await sleep(400);
			const deliver = () => clickText(page, 'Entregar explicación');
			await page.evaluate((s) => document.querySelector(s + ' .chip').click(), P('explicacion'));
			await page.type(`${P('explicacion')} textarea`, 'No fue creciente.');
			await deliver();
			const e1 = await page.evaluate((s) => document.querySelector(s + ' .feedback.bad.show') ? document.querySelector(s + ' .feedback.bad.show').innerText : '', P('explicacion'));
			check('Explicación: exige al menos dos evidencias', /dos evidencias/.test(e1), e1);
			await page.evaluate((s) => document.querySelectorAll(s + ' .chip')[1].click(), P('explicacion'));
			await deliver();
			const e2 = await page.evaluate((s) => document.querySelector(s + ' .feedback.bad.show').innerText, P('explicacion'));
			check('Explicación: exige un texto de al menos 40 caracteres', /40 caracteres/.test(e2), e2);
			await page.type(`${P('explicacion')} textarea`, ' Subió de lunes a viernes, pero el jueves bajó 0,3 m y el sábado y el domingo también bajó.');
			await deliver();
			const e3 = await page.evaluate((s) => document.querySelector(s + ' .feedback.bad.show').innerText, P('explicacion'));
			check('Explicación: exige completar la autoevaluación', /autoevaluación/.test(e3), e3);
			await page.evaluate((s) => { const groups = Array.from(document.querySelectorAll(s + ' .row.between')); groups.forEach((g) => { const c = g.querySelector('.chip[data-id="si"]'); if (c) c.click(); }); }, P('explicacion'));
			await deliver(); await sleep(200);
			const ex = await page.evaluate(() => { const p = window.sinu.game.profile; return { st: p.activities.explicacion && p.activities.explicacion.status, chars: (p.texts.explicacion || '').length, ev: (p.evidence.explicacion || []).length, self: p.selfCheck.explicacion }; });
			check('Explicación entregada con texto, evidencias y autoevaluación (sin calificación automática)', ex.st === 'completed' && ex.chars >= 40 && ex.ev >= 2 && ex.self && ex.self.length === 4, ex);
			check('La rúbrica queda pendiente hasta que la puntúe el docente', await page.evaluate(() => { const p = window.sinu.game.profile; return !p.rubric.explicacion && window.sinu.debug.rubricTotal(p.rubric.explicacion) === null; }));
			await closeAll(page);

			// ── Informe científico.
			await page.evaluate(() => window.sinu.game.openActivity('informe')); await sleep(400);
			const it = await topPanelText(page);
			check('El informe del estudiante reúne evaluaciones y explicación', /Verificación|verificación/.test(it) && /Diagnóstico|diagnóstico/.test(it), it.slice(0, 120));
			await clickText(page, 'Entregar informe'); await sleep(300);
			check('Informe entregado y registrado', await page.evaluate(() => { const p = window.sinu.game.profile; return !!p.report.deliveredAt && p.activities.informe.status === 'completed'; }));
			await closeAll(page);
			return page;
		});
	},

	async teacher()
	{
		await test('Panel docente e informe', async (check) =>
		{
			const page = await newPage({ storage: await settingsFor('low') });
			await newGame(page, 'Eva', '10B');
			await page.evaluate(() => window.sinu.app.store.flush());
			await page.reload({ waitUntil: 'load' });
			await page.waitForSelector('.chip-btn');
			await clickText(page, 'Panel docente', '.chip-btn');
			await sleep(400);
			const t = await topPanelText(page);
			check('El panel docente lista la partida', t.includes('Eva') && t.includes('10B'));
			await clickText(page, 'Ver informe');
			await sleep(400);
			const r = await topPanelText(page);
			check('El informe docente incluye la rúbrica', /rúbrica/i.test(r), r.slice(0, 160));
			await shot(page, '24-informe-docente');
			return page;
		});
	},
};

/* ------------------------------------------------------------------ */

(async () =>
{
	let server = null;
	if (!process.env.E2E_URL)
	{
		if (!fs.existsSync(path.join(ROOT, 'dist', 'index.html'))) { console.error('Falta dist/. Ejecuta: npm run build'); process.exit(1); }
		server = spawn(process.execPath, [path.join(__dirname, 'serve.js'), String(PORT)], { stdio: 'ignore' });
		await sleep(700);
	}
	browser = await launch();
	const want = process.argv.slice(2);
	const names = want.length ? want : Object.keys(TESTS);
	for (const n of names)
	{
		if (!TESTS[n]) { console.log('Prueba desconocida: ' + n); continue; }
		await TESTS[n]();
	}
	await browser.close();
	if (server) server.kill();
	const ok = results.every((r) => r.ok);
	const total = results.reduce((a, r) => a + r.checks.length, 0);
	const failed = results.reduce((a, r) => a + r.checks.filter((c) => !c.ok).length, 0);
	const out = { date: new Date().toISOString(), browser: 'Chromium 131 (headless, WebGL SwiftShader)', ok, total, failed, results };
	let prev = {};
	const file = path.join(OUT, 'e2e-results.json');
	if (want.length && fs.existsSync(file)) { try { prev = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { prev = {}; } }
	if (want.length && prev.results)
	{
		const merged = prev.results.filter((r) => !results.find((x) => x.name === r.name)).concat(results);
		out.results = merged; out.ok = merged.every((r) => r.ok);
		out.total = merged.reduce((a, r) => a + r.checks.length, 0);
		out.failed = merged.reduce((a, r) => a + r.checks.filter((c) => !c.ok).length, 0);
	}
	fs.writeFileSync(file, JSON.stringify(out, null, 2));
	console.log(`\n${ok ? '✔' : '✘'} ${total - failed}/${total} comprobaciones superadas en esta ejecución.`);
	process.exit(ok ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
