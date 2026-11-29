/** Créditos y avisos de licencia de terceros. */
import { h } from '../core/dom';
import { Overlays } from '../ui/overlay';
import { EXTERNAL_RESOURCES } from '../data/catalog';
import { DISCLAIMER } from '../data/series';

const MIT_SKETCHBOOK = `MIT License

Copyright (c) 2020 swift502

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;

export const THIRD_PARTY = [
	{ name: 'Sketchbook', by: 'swift502 (Blaž Ogrin)', lic: 'MIT', note: 'Motor base: mundo, física, personaje, vehículos, cámara y controles. Modelos boxman, car, heli y airplane incluidos en el repositorio de Sketchbook.' },
	{ name: 'three.js 0.113', by: 'three.js authors', lic: 'MIT', note: 'Renderizado 3D (incluye EffectComposer, FXAA, GLTFLoader y BufferGeometryUtils de los ejemplos).' },
	{ name: 'cannon.js 0.6', by: 'Stefan Hedman y colaboradores', lic: 'MIT', note: 'Motor de física (versión incluida en Sketchbook).' },
	{ name: 'three-csm', by: 'vtHawk', lic: 'MIT', note: 'Sombras en cascada (perfil Alto).' },
	{ name: 'three-to-cannon', by: 'Don McCurdy', lic: 'MIT', note: 'Conversión de mallas (motor de Sketchbook).' },
	{ name: 'lodash', by: 'OpenJS Foundation', lic: 'MIT', note: 'Utilidades.' },
	{ name: 'dat.GUI', by: 'Google Data Arts Team', lic: 'Apache 2.0', note: 'Panel de parámetros del modo desarrollador.' },
	{ name: 'stats.js', by: 'mrdoob', lic: 'MIT', note: 'Medidor de FPS (modo desarrollador).' },
	{ name: 'Fraunces', by: 'The Fraunces Project Authors (Undercase Type)', lic: 'SIL OFL 1.1', note: 'Tipografía de títulos (paquete @fontsource/fraunces).' },
	{ name: 'Atkinson Hyperlegible', by: 'Braille Institute of America', lic: 'SIL OFL 1.1', note: 'Tipografía de texto de alta legibilidad (paquete @fontsource/atkinson-hyperlegible).' },
];

export function openCredits(overlays: Overlays): void
{
	const p = overlays.open({ title: 'Créditos', kicker: 'Sinú Quest', width: 'normal' });
	p.body.appendChild(h('div', { class: 'credits' },
		h('h3', {}, 'Autoría'),
		h('dl', {},
			h('dt', {}, 'Autor'), h('dd', {}, 'Acosprimi Polo Romero'),
			h('dt', {}, 'Institución'), h('dd', {}, 'Universidad de Córdoba'),
			h('dt', {}, 'Programa'), h('dd', {}, 'Licenciatura en Informática'),
			h('dt', {}, 'Curso'), h('dd', {}, 'Inteligencia Artificial Aplicada a la Educación'),
			h('dt', {}, 'Docente'), h('dd', {}, 'Ing. MsC. Víctor Castro Pérez')),
		h('h3', {}, 'Propósito'),
		h('p', {}, 'Juego educativo de matemáticas para grado 10.º: lectura de datos, coordenadas, variaciones, tasa media de cambio, extremos, argumentación con evidencia y modelación con funciones, a partir de una semana de niveles del río Sinú (Córdoba, Colombia).'),
		h('div', { class: 'disclaimer' }, DISCLAIMER),
		h('h3', {}, 'Tecnología y licencias de terceros'),
		h('p', { class: 'small' }, 'Sinú Quest se construyó directamente sobre el proyecto Sketchbook y conserva sus avisos de licencia. Todo el arte del mundo (terreno, río, estaciones, vegetación, texturas, ilustraciones y sonidos) es procedural y original de este proyecto; no se usan paquetes de recursos externos.'),
		h('div', { class: 'table-scroll' }, h('table', { class: 'data compact' },
			h('thead', {}, h('tr', {}, h('th', {}, 'Componente'), h('th', {}, 'Autoría'), h('th', {}, 'Licencia'), h('th', {}, 'Uso'))),
			h('tbody', {}, ...THIRD_PARTY.map((t) => h('tr', {}, h('td', { style: { textAlign: 'left' } }, h('b', {}, t.name)), h('td', { style: { textAlign: 'left' } }, t.by), h('td', {}, t.lic), h('td', { class: 'small', style: { textAlign: 'left' } }, t.note)))))),
		h('h3', {}, 'Licencia de Sketchbook'),
		h('pre', { class: 'lic', style: { whiteSpace: 'pre-wrap' } }, MIT_SKETCHBOOK),
		h('p', { class: 'small' }, 'Los textos completos de las licencias se incluyen en el archivo THIRD_PARTY_LICENSES.md del paquete y en el encabezado del archivo JavaScript compilado.'),
		h('h3', {}, 'Recursos externos sugeridos (opcionales)'),
		h('ul', {}, ...EXTERNAL_RESOURCES.map((r) => h('li', {}, h('a', { href: r.url, target: '_blank', rel: 'noopener' }, r.name), ' — ', h('span', { class: 'small' }, r.note))))));
}
