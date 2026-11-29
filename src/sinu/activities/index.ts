/** Registro de actividades: id → función de renderizado. */
import { Runner } from './framework';
import { renderAssessment } from './assessment';
import { renderComparacion, renderEscala, renderOrganizacion, renderInformacion } from './base';
import { renderEjes, renderGrafica } from './coords';
import { renderIntervalos, renderExtremosVar, renderTasas, renderTrazador } from './variations';
import { renderExperiment, renderExplorar } from './lab';
import { renderDes1, renderDes2, renderDes3, renderDes4, renderDes5 } from './challenges';
import { renderArgumentacion, renderExplicacion, renderInforme } from './final';
import { renderModelLevel } from './modeling';
import { renderContent } from './contents';
import { ACTIVITIES } from '../data/catalog';

export const RENDERERS: { [id: string]: (r: Runner) => void } = {
	diagnostico: (r) => renderAssessment(r, 'diagnostico'),
	comparacion: renderComparacion, escala: renderEscala, organizacion: renderOrganizacion, informacion: renderInformacion,
	ejes: renderEjes, grafica: renderGrafica,
	intervalos: renderIntervalos, extremosvar: renderExtremosVar, tasas: renderTasas, trazador: renderTrazador,
	exp1: (r) => renderExperiment(r, 'exp1'), exp2: (r) => renderExperiment(r, 'exp2'), exp3: (r) => renderExperiment(r, 'exp3'),
	exp4: (r) => renderExperiment(r, 'exp4'), exp5: (r) => renderExperiment(r, 'exp5'), explorar: renderExplorar,
	des1: renderDes1, des2: renderDes2, des3: renderDes3, des4: renderDes4, des5: renderDes5,
	argumentacion: renderArgumentacion, explicacion: renderExplicacion,
	verificacion: (r) => renderAssessment(r, 'verificacion'), informe: renderInforme,
	mod1: (r) => renderModelLevel(r, 'mod1'), mod2: (r) => renderModelLevel(r, 'mod2'), mod3: (r) => renderModelLevel(r, 'mod3'),
	mod4: (r) => renderModelLevel(r, 'mod4'), mod5: (r) => renderModelLevel(r, 'mod5'),
};
for (const a of ACTIVITIES) if (a.kind === 'content' || a.kind === 'library') RENDERERS[a.id] = (r) => renderContent(r, a.id);

/** Lista de ids del catálogo que no tienen renderizador (debe estar vacía). */
export function missingRenderers(): string[]
{
	return ACTIVITIES.filter((a) => !RENDERERS[a.id]).map((a) => a.id);
}
