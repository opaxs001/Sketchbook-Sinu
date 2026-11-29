/** Panel de estación: narrativa breve, avance y tarjetas de actividades con su estado. */
import { h, btn, icon, clear } from '../core/dom';
import { StationId, station, activitiesOf, ActivityMeta, EXTERNAL_RESOURCES, requiredOf } from '../data/catalog';
import { Profile, isComplete, activityUnlocked, stationUnlocked, stationProgress, indicators, stationComplete } from '../game/progress';
import { progressRing } from '../ui/art';
import { Panel, Overlays } from '../ui/overlay';
import { bitacoraView } from '../activities/lab';
import { bridgeDiagram } from '../activities/variations';
import { isSolved } from '../game/progress';

export const STATION_STORY: Record<StationId, string> = {
	base: 'La última creciente descalibró los sensores de la estación. Aquí empieza todo: muestra lo que ya sabes y revisa los registros de la semana.',
	muelle: 'En el muelle, las lanchas usan un plano cartesiano pintado en el tablero: los días van en el eje horizontal y los metros en el vertical.',
	puente: 'Seis tramos unen siete días. Cada tramo es un intervalo: repáralo calculando cuánto cambió el nivel.',
	laboratorio: 'Aquí no hay una única respuesta: predice, modifica la copia experimental y comprueba condiciones. La serie de referencia nunca se modifica.',
	torre: 'Cinco desafíos para calibrar los sensores: extremos, el mayor incremento, un dato perdido y el rango.',
	mirador: 'Desde aquí se ve toda la semana. Argumenta con evidencia, explica con tus palabras, verifica lo aprendido y entrega tu informe.',
	observatorio: 'Ruta opcional de modelación: funciones constante, afín, por tramos y cuadrática con el ciclo Predecir → Observar → Explicar → Aplicar. Se registra aparte y no afecta la ruta principal.',
	casa: 'Contenidos breves con demostraciones que puedes manipular y una práctica corta. Ven cuando quieras. Si los consultas antes del diagnóstico, quedará registrado para tu docente.',
};

export const KIND_LABEL: { [k: string]: string } = {
	diagnostic: 'Evaluación', practice: 'Práctica', experiment: 'Experimento', challenge: 'Desafío', final: 'Evaluación final',
	report: 'Informe', tool: 'Herramienta', model: 'Modelación', content: 'Contenido', library: 'Refuerzo', explore: 'Exploración',
};

export interface StationPanelHost
{
	profile: Profile;
	overlays: Overlays;
	unlockAll: boolean;
	openActivity(id: string): void;
	openProgress(): void;
	lockReason(id: string): string;
}

export function openStationPanel(host: StationPanelHost, id: StationId): { panel: Panel, render: () => void }
{
	const meta = station(id);
	const panel = host.overlays.open({ title: meta.name, kicker: meta.block + (meta.optional ? ' · opcional' : ''), color: meta.color, width: 'wide', className: 'station-panel' });
	const render = () =>
	{
		const p = host.profile;
		clear(panel.body);
		const prog = stationProgress(p, id);
		const unlocked = stationUnlocked(p, id, host.unlockAll);
		panel.body.appendChild(h('div', { class: 'station-hero' },
			h('div', {}, h('p', { class: 'lead', style: { margin: 0 } }, meta.tagline), h('p', { class: 'small', style: { margin: '.4rem 0 0' } }, STATION_STORY[id])),
			h('div', { style: { textAlign: 'center' } }, h('div', { class: 'progress-ring', style: { position: 'relative', display: 'grid', placeItems: 'center' } },
				progressRing(prog.total ? prog.done / prog.total : 0, 74, meta.color, 'rgba(0,0,0,.1)'),
				h('b', { style: { position: 'absolute' } }, `${prog.done}/${prog.total}`)), h('div', { class: 'tiny muted' }, 'actividades'))));
		if (!unlocked)
		{
			panel.body.appendChild(h('div', { class: 'feedback info show', style: { marginBottom: '1rem' } }, icon('lock', 18), ' ', host.lockReason(id)));
		}
		if (id === 'puente')
		{
			const d = bridgeDiagram({ repaired: (i) => isSolved(p, 'intervalos', 'tramo' + i) });
			panel.body.appendChild(h('div', { style: { maxWidth: '560px', margin: '0 auto 1rem' } }, d.el));
		}
		const grid = h('div', { class: 'act-grid' });
		const acts = activitiesOf(id);
		const next = acts.find((a) => !isComplete(p, a.id) && activityUnlocked(p, a.id, host.unlockAll) && a.kind !== 'tool' && a.kind !== 'explore');
		for (const a of acts) grid.appendChild(card(host, a, next === a));
		panel.body.appendChild(grid);

		const extra = h('div', { class: 'row', style: { marginTop: '1rem' } });
		if (id === 'laboratorio') extra.appendChild(btn(h('span', {}, icon('book', 18), ' Bitácora del laboratorio'), () =>
		{
			const b = host.overlays.open({ title: 'Bitácora del laboratorio', kicker: 'Registros de tus experimentos', width: 'normal' });
			b.body.appendChild(bitacoraView(p));
		}, 'btn'));
		if (id === 'mirador') extra.appendChild(btn(h('span', {}, icon('chart', 18), ' Mi avance e informe'), () => host.openProgress(), 'btn'));
		if (extra.childNodes.length) panel.body.appendChild(extra);
		if (id === 'casa')
		{
			panel.body.appendChild(h('div', { style: { marginTop: '1.2rem' } },
				h('h3', {}, 'Recursos externos (opcionales)'),
				h('ul', {}, ...EXTERNAL_RESOURCES.map((r) => h('li', {}, h('a', { href: r.url, target: '_blank', rel: 'noopener' }, r.name), h('span', { class: 'small muted' }, ' — ' + r.note))))));
		}
		if (id === 'observatorio') panel.body.appendChild(h('p', { class: 'small muted', style: { marginTop: '1rem' } }, 'Los modelos son aproximaciones: entre dos registros solo hay estimaciones, nunca mediciones.'));
		if (stationComplete(p, id) && requiredOf(id).length) panel.body.appendChild(h('div', { class: 'feedback ok show', style: { marginTop: '1rem' } }, '¡Estación completa! Puedes repasar cualquier actividad: tus indicadores no cambiarán.'));
	};
	render();
	return { panel, render };
}

function card(host: StationPanelHost, a: ActivityMeta, isNext: boolean): HTMLElement
{
	const p = host.profile;
	const done = isComplete(p, a.id);
	const unlocked = activityUnlocked(p, a.id, host.unlockAll);
	const rec = p.activities[a.id];
	const ind = indicators(rec);
	const state = done ? h('span', { class: 'state' }, icon('check', 16), 'Completada')
		: !unlocked ? h('span', { class: 'state', style: { color: 'var(--ink-2)' } }, icon('lock', 16), 'Bloqueada')
			: rec && rec.opens ? h('span', { class: 'state', style: { color: 'var(--river)' } }, 'En curso') : null;
	const badges = h('div', { class: 'badges' });
	if (a.milestone) badges.appendChild(h('span', { class: 'badge info' }, 'Hito'));
	if (a.kind === 'tool' || a.kind === 'explore') badges.appendChild(h('span', { class: 'badge info' }, 'Libre'));
	if (done && a.kind !== 'diagnostic' && a.kind !== 'report' && ind.checks) badges.appendChild(h('span', { class: 'badge ' + (ind.autonomous ? 'ok' : 'warn') }, ind.autonomous ? 'Autónoma' : `Con apoyo · ${ind.retries} reint. · ${ind.hints} pistas`));
	const el = h('button', {
		class: 'act-card' + (done ? ' done' : '') + (!unlocked ? ' locked' : '') + (isNext ? ' next' : ''), type: 'button', 'data-act': a.id,
		'aria-label': `${a.title}. ${done ? 'Completada' : !unlocked ? 'Bloqueada' : 'Disponible'}`,
		title: !unlocked ? host.lockReason(a.id) : a.teaser,
	}, state, h('span', { class: 'k' }, KIND_LABEL[a.kind] || ''), h('span', { class: 't' }, a.title), h('span', { class: 'small muted' }, a.teaser), badges);
	el.addEventListener('click', () => host.openActivity(a.id));
	return el;
}
