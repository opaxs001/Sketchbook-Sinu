/** Panel docente: partidas del dispositivo, informe completo con rúbrica, exportación e importación. */
import { h, btn, icon, clear, download } from '../core/dom';
import { Overlays } from '../ui/overlay';
import { Store } from '../core/store';
import { Profile, overallProgress, assessmentScore, milestonesDone, rubricTotal } from '../game/progress';
import { teacherReport } from '../ui/report';
import { MILESTONES } from '../data/catalog';

export function openTeacherReport(overlays: Overlays, store: Store, p: Profile, onChanged?: () => void): void
{
	const panel = overlays.open({ title: 'Informe docente · ' + p.name, kicker: store.dev ? 'Partida de prueba (modo desarrollador)' : 'Evidencias de aprendizaje', width: 'wide' });
	panel.body.appendChild(teacherReport(p, {
		save: () => { store.save(); if (onChanged) onChanged(); },
	}));
}

export function openTeacherPanel(overlays: Overlays, store: Store): void
{
	const p = overlays.open({ title: 'Panel docente', kicker: store.dev ? 'Modo desarrollador · datos de prueba' : 'Partidas en este dispositivo', width: 'wide' });
	const fileInput = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' }, multiple: true }) as HTMLInputElement;
	const msg = h('div', { class: 'feedback' });
	fileInput.addEventListener('change', async () =>
	{
		const files = Array.from(fileInput.files || []);
		let ok = 0;
		const errors: string[] = [];
		for (const f of files)
		{
			try
			{
				const text = await f.text();
				const obj = JSON.parse(text);
				if (obj && Array.isArray(obj.profiles)) { for (const pr of obj.profiles) { store.importProfile(JSON.stringify({ profile: pr })); ok++; } }
				else { store.importProfile(text); ok++; }
			}
			catch (e) { errors.push(`${f.name}: ${(e as Error).message}`); }
		}
		msg.className = 'feedback show ' + (errors.length ? 'bad' : 'ok');
		msg.textContent = `${ok} partida(s) importada(s).` + (errors.length ? ' Errores: ' + errors.join(' · ') : '');
		fileInput.value = '';
		render();
	});
	const listBox = h('div');
	const render = () =>
	{
		clear(listBox);
		const profiles = store.profiles();
		if (!profiles.length) { listBox.appendChild(h('p', { class: 'muted' }, 'No hay partidas en este dispositivo. Puedes importar archivos JSON exportados por los estudiantes.')); return; }
		listBox.appendChild(h('div', { class: 'table-scroll' }, h('table', { class: 'data compact' },
			h('thead', {}, h('tr', {}, h('th', {}, 'Estudiante'), h('th', {}, 'Grupo'), h('th', {}, 'Avance'), h('th', {}, 'Hitos'), h('th', {}, 'Diagnóstico'), h('th', {}, 'Verificación'), h('th', {}, 'Rúbrica'), h('th', {}, 'Informe'), h('th', {}, ''))),
			h('tbody', {}, ...profiles.map((pr) =>
			{
				const d = assessmentScore(pr.assessments.diagnostico), f = assessmentScore(pr.assessments.verificacion);
				const rt = rubricTotal(pr.rubric['explicacion']);
				return h('tr', {},
					h('td', { style: { textAlign: 'left' } }, h('b', {}, pr.name)),
					h('td', {}, pr.group || '—'),
					h('td', {}, Math.round(overallProgress(pr) * 100) + '%'),
					h('td', {}, `${milestonesDone(pr)}/${MILESTONES.length}`),
					h('td', {}, d === null ? '—' : `${d}/5`),
					h('td', {}, f === null ? '—' : `${f}/5`),
					h('td', {}, rt === null ? 'pendiente' : `${rt}/8`),
					h('td', {}, pr.report.deliveredAt ? new Date(pr.report.deliveredAt).toLocaleDateString('es-CO') : '—'),
					h('td', {}, h('div', { class: 'row', style: { flexWrap: 'nowrap' } },
						btn('Ver informe', () => openTeacherReport(overlays, store, pr, render), 'btn small primary'),
						btn(icon('download', 16, 'Exportar'), () => download(`sinuquest-${pr.name.replace(/\s+/g, '_')}.json`, store.exportProfile(pr.id)), 'btn small', { 'aria-label': 'Exportar partida de ' + pr.name }))));
			})))));
	};
	p.body.appendChild(h('div', { class: 'stack' },
		h('p', {}, 'Revise el avance, las evidencias y los textos de cada estudiante. La rúbrica de la explicación propia y de la reflexión de modelación la valora usted (0–2 por criterio); el juego no califica textos automáticamente.'),
		h('div', { class: 'row' },
			btn(h('span', {}, icon('download', 18), ' Importar partidas (JSON)'), () => fileInput.click(), 'btn'),
			btn(h('span', {}, icon('download', 18), ' Exportar todas'), () =>
			{
				const all = store.profiles().map((x) => JSON.parse(store.exportProfile(x.id)).profile);
				download(`sinuquest-grupo-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'sinu-quest', version: 2, exportedAt: new Date().toISOString(), profiles: all }, null, 2));
			}, 'btn'),
			fileInput),
		msg, listBox,
		h('p', { class: 'tiny muted' }, 'Los indicadores distinguen acierto al primer intento, reintentos y pistas. La velocidad, la conducción o los reflejos no se registran como dominio.')));
	render();
}
