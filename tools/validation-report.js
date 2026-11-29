#!/usr/bin/env node
/**
 * Convierte los resultados de las pruebas automatizadas (docs/validation/*.json) en un
 * documento legible: docs/validation/RESULTADOS_E2E.md
 *
 *   node tools/e2e.js && node tools/validation-report.js
 */
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'docs', 'validation');
const res = JSON.parse(fs.readFileSync(path.join(DIR, 'e2e-results.json'), 'utf8'));
let acts = [];
try { acts = JSON.parse(fs.readFileSync(path.join(DIR, 'e2e-activities.json'), 'utf8')); } catch (e) { /* opcional */ }

const esc = (s) => String(s).replace(/\|/g, '\\|').replace(/\n+/g, ' ').trim();
const detail = (d) =>
{
	if (d === undefined || d === null) return '';
	if (Array.isArray(d) && d.length === 0) return '';
	const s = typeof d === 'string' ? d : JSON.stringify(d);
	return esc(s.length > 140 ? s.slice(0, 137) + '…' : s);
};

const L = [];
L.push('# Resultados de las pruebas de extremo a extremo');
L.push('');
L.push('> Documento generado automáticamente por `tools/validation-report.js` a partir de');
L.push('> `e2e-results.json` y `e2e-activities.json`. No editar a mano.');
L.push('');
L.push(`- **Fecha:** ${res.date}`);
L.push(`- **Navegador:** ${res.browser}`);
L.push(`- **Resultado:** ${res.total - res.failed} de ${res.total} comprobaciones superadas${res.failed ? ` (**${res.failed} fallidas**)` : ''}.`);
L.push('');
L.push('| Grupo | Comprobaciones | Duración |');
L.push('|---|---|---|');
for (const r of res.results)
{
	const ok = r.checks.filter((c) => c.ok).length;
	L.push(`| ${r.ok ? '✔' : '✘'} ${esc(r.name)} | ${ok}/${r.checks.length} | ${(r.ms / 1000).toFixed(1)} s |`);
}
L.push('');
for (const r of res.results)
{
	L.push(`## ${r.ok ? '✔' : '✘'} ${r.name}`);
	L.push('');
	L.push('| | Comprobación | Detalle medido |');
	L.push('|---|---|---|');
	for (const c of r.checks) L.push(`| ${c.ok ? '✔' : '✘'} | ${esc(c.label)} | ${detail(c.detail)} |`);
	L.push('');
}
if (acts.length)
{
	L.push('## Recorrido por todas las actividades (modo desarrollador)');
	L.push('');
	L.push('Para cada actividad del catálogo, la prueba:');
	L.push('');
	L.push('1. La abre.');
	L.push('2. Cuenta sus tareas.');
	L.push('3. Pulsa «Comprobar» sin responder (no debe fallar ni revelar la solución).');
	L.push('4. Pide hasta tres pistas.');
	L.push('5. Guarda una captura en `screenshots/actividades/<id>.jpg`.');
	L.push('');
	L.push('Las evaluaciones (diagnóstico y verificación final) no tienen botón de pista, por diseño.');
	L.push('');
	L.push('| Actividad | Abre sin errores | Tareas | Pistas disponibles | Captura |');
	L.push('|---|---|---|---|---|');
	for (const a of acts)
	{
		L.push(`| \`${a.id}\` | ${a.ok ? '✔' : '✘'} | ${a.tasks ?? '–'} | ${a.hint ? 'sí' : 'no'} | [ver](screenshots/actividades/${a.id}.jpg) |`);
	}
	L.push('');
}
fs.writeFileSync(path.join(DIR, 'RESULTADOS_E2E.md'), L.join('\n'));
console.log('✔ docs/validation/RESULTADOS_E2E.md');
