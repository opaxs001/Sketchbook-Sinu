/** Pantalla de inicio, creación/selección de partida y selección de perfil gráfico. */
import { h, btn, icon, clear } from '../core/dom';
import { landscape, sinuAvatar, progressRing } from '../ui/art';
import { Overlays } from '../ui/overlay';
import { Profile, overallProgress, assessmentScore, milestonesDone } from '../game/progress';
import { Store } from '../core/store';
import { Quality, QUALITY_LABEL, detectQuality } from '../core/settings';
import { MILESTONES } from '../data/catalog';

export interface MenuHandlers
{
	start(): void;
	continue(): void;
	contents(): void;
	credits(): void;
	settings(): void;
	fullscreen(): void;
	teacher(): void;
}

export function menuScreen(opts: { hasSave: boolean, lastName?: string, dev: boolean, version: string }, hd: MenuHandlers): HTMLElement
{
	const item = (n: string, label: string, desc: string, fn: () => void, disabled = false, id?: string) =>
		h('li', {}, h('button', { class: 'menu-item', type: 'button', disabled, id, onclick: fn }, h('span', { class: 'n' }, n), h('span', {}, label, h('span', { class: 'd' }, desc))));
	const list = h('ul', { class: 'menu-list' },
		item('01', 'Iniciar aventura', 'Nueva partida: el río te espera', hd.start, false, 'menu-start'),
		item('02', 'Continuar partida', opts.hasSave ? `Seguir como ${opts.lastName || 'tu última partida'}` : 'Aún no hay partidas guardadas', hd.continue, !opts.hasSave, 'menu-continue'),
		item('03', 'Contenidos', 'Temas, demostraciones y práctica libre', hd.contents, false, 'menu-contents'),
		item('04', 'Créditos', 'Autoría y licencias', hd.credits, false, 'menu-credits'),
		item('05', 'Configuración', 'Gráficos, sonido, SINU-01 y accesibilidad', hd.settings, false, 'menu-settings'),
		item('06', 'Pantalla completa', 'Activar o salir', hd.fullscreen, false, 'menu-fullscreen'));
	const brand = h('div', { class: 'brand' },
		h('div', { class: 'over' }, 'Río Sinú · Córdoba, Colombia'),
		h('h1', {}, 'Sinú ', h('em', {}, 'Quest')),
		h('div', { class: 'sub' }, 'Una semana de río para entender cómo cambian las cosas'),
		h('div', { class: 'trenza light', 'aria-hidden': 'true' }),
		h('nav', { 'aria-label': 'Menú principal' }, list));
	const avatar = sinuAvatar('menu-avatar');
	const foot = h('div', { class: 'menu-foot' },
		h('span', {}, 'Matemáticas · grado 10.º · Universidad de Córdoba'),
		h('span', { class: 'row', style: { gap: '.5rem' } },
			h('button', { class: 'chip-btn', type: 'button', onclick: hd.teacher }, icon('chart', 16), ' Panel docente'),
			h('span', { class: 'tiny' }, `v${opts.version} · construido sobre Sketchbook (MIT)`)));
	const root = h('div', { class: 'screen menu-screen', role: 'main' }, landscape(), h('div', { class: 'menu-grid' }, brand, avatar), foot);
	if (opts.dev) root.appendChild(h('div', { class: 'dev-badge' }, 'MODO DESARROLLADOR · PROGRESO SEPARADO'));
	return root;
}

/** Formulario de nueva partida. */
export function newProfileDialog(overlays: Overlays): Promise<{ name: string, group: string } | null>
{
	return new Promise((resolve) =>
	{
		let done = false;
		const p = overlays.open({ title: 'Nueva partida', kicker: 'Iniciar aventura', width: 'narrow', onClose: () => { if (!done) resolve(null); } });
		const name = h('input', { type: 'text', maxlength: 40, autocomplete: 'off', id: 'np-name', autofocus: true, placeholder: 'Tu nombre o apodo' }) as HTMLInputElement;
		const group = h('input', { type: 'text', maxlength: 20, autocomplete: 'off', id: 'np-group', placeholder: 'Ej.: 10-2' }) as HTMLInputElement;
		const err = h('div', { class: 'feedback bad' });
		const go = () =>
		{
			if (!name.value.trim()) { err.textContent = 'Escribe un nombre para identificar tu partida.'; err.classList.add('show'); name.focus(); return; }
			done = true;
			p.close();
			resolve({ name: name.value.trim(), group: group.value.trim() });
		};
		name.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
		group.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
		p.body.appendChild(h('div', { class: 'stack' },
			h('label', { for: 'np-name' }, h('b', {}, 'Nombre')),
			h('div', { class: 'field wide' }, name),
			h('label', { for: 'np-group' }, h('b', {}, 'Grupo (opcional)')),
			h('div', { class: 'field wide' }, group),
			err,
			h('p', { class: 'small muted' }, 'Tu progreso se guarda solo en este dispositivo y navegador. Tu docente puede pedirte exportar el informe al final.'),
			h('div', { class: 'row end' }, btn('Cancelar', () => p.close(), 'btn'), btn(h('span', {}, 'Comenzar ', icon('play', 16)), go, 'btn primary', { id: 'np-go' }))));
	});
}

/** Lista de partidas guardadas. */
export function chooseProfileDialog(overlays: Overlays, store: Store): Promise<Profile | null>
{
	return new Promise((resolve) =>
	{
		let done = false;
		const p = overlays.open({ title: 'Continuar partida', kicker: 'Partidas en este dispositivo', onClose: () => { if (!done) resolve(null); } });
		const render = () =>
		{
			clear(p.body);
			const profiles = store.profiles();
			if (!profiles.length) { p.body.appendChild(h('p', {}, 'No hay partidas guardadas.')); return; }
			const list = h('div', { class: 'stack' });
			for (const pr of profiles)
			{
				const pct = overallProgress(pr);
				const d = assessmentScore(pr.assessments.diagnostico), f = assessmentScore(pr.assessments.verificacion);
				const card = h('div', { class: 'task', style: { display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: '.8rem', alignItems: 'center' } },
					h('div', { class: 'ring-btn', style: { background: 'var(--night)' } }, progressRing(pct, 54, '#e9a23b'), h('span', { class: 'pct' }, Math.round(pct * 100) + '%')),
					h('div', {},
						h('b', { style: { fontSize: '1.1em' } }, pr.name), pr.group ? h('span', { class: 'muted' }, ' · ' + pr.group) : null,
						h('div', { class: 'small muted' }, `Hitos ${milestonesDone(pr)}/${MILESTONES.length} · Diagnóstico ${d === null ? '—' : d + '/5'} · Verificación ${f === null ? '—' : f + '/5'}`),
						h('div', { class: 'tiny muted' }, 'Última vez: ' + new Date(pr.updatedAt).toLocaleString('es-CO'))),
					h('div', { class: 'row' },
						btn('Jugar', () => { done = true; p.close(); resolve(pr); }, 'btn primary small'),
						btn(icon('close', 16, 'Eliminar'), async () =>
						{
							const ok = await overlays.confirm('Eliminar partida', `¿Eliminar la partida de ${pr.name}? Esta acción no se puede deshacer. Si la necesitas, exporta antes el informe desde el panel docente.`, 'Eliminar');
							if (ok) { store.remove(pr.id); render(); }
						}, 'btn small ghost', { 'aria-label': 'Eliminar partida de ' + pr.name })));
				list.appendChild(card);
			}
			p.body.appendChild(list);
		};
		render();
	});
}

/** Elección del perfil gráfico (Alto, Medio o Bajo). */
export function chooseQuality(overlays: Overlays, current: Quality): Promise<Quality | null>
{
	return new Promise((resolve) =>
	{
		let done = false;
		const rec = detectQuality();
		const p = overlays.open({ title: 'Perfil gráfico', kicker: 'Elige cómo ver el río', onClose: () => { if (!done) resolve(null); } });
		const cards = h('div', { class: 'quality-cards', role: 'group', 'aria-label': 'Perfiles gráficos' });
		const desc: Record<Quality, string> = {
			high: 'Mundo 3D con sombras, más vegetación y suavizado. Para computadores con buena tarjeta gráfica.',
			medium: 'Mundo 3D optimizado: sin sombras, menos vegetación y resolución limitada. Recomendado para celulares y tabletas.',
			low: 'Mapa ilustrado 2D sin renderizado 3D. Para equipos modestos o si el 3D va lento. Mismas actividades y mismo progreso.',
		};
		let sel: Quality = current;
		const btns: { [q: string]: HTMLElement } = {};
		(['high', 'medium', 'low'] as Quality[]).forEach((q) =>
		{
			const b = h('button', { class: 'qcard', type: 'button', 'aria-pressed': q === sel ? 'true' : 'false', 'data-q': q, onclick: () => { sel = q; for (const k of Object.keys(btns)) btns[k].setAttribute('aria-pressed', k === q ? 'true' : 'false'); } },
				q === rec ? h('span', { class: 'rec' }, 'RECOMENDADO PARA ESTE EQUIPO') : null,
				h('b', {}, q === 'high' ? 'Alto' : q === 'medium' ? 'Medio' : 'Bajo'),
				h('span', { class: 'small' }, QUALITY_LABEL[q]),
				h('span', { class: 'tiny' }, desc[q]));
			btns[q] = b;
			cards.appendChild(b);
		});
		p.body.appendChild(h('div', { class: 'stack' }, cards,
			h('p', { class: 'small muted' }, 'Puedes cambiarlo cuando quieras en Configuración. Los tres perfiles comparten el mismo progreso.'),
			h('div', { class: 'row end' }, btn('Continuar', () => { done = true; p.close(); resolve(sel); }, 'btn primary', { autofocus: true, id: 'quality-go' }))));
	});
}
