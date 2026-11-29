/**
 * Retroalimentación por tipo de error. Orienta el razonamiento sin dar la respuesta.
 */
import { ErrorTag, Verdict } from '../data/check';

export const FEEDBACK: Record<ErrorTag, string> = {
	'empty': 'Aún falta tu respuesta. Completa todos los campos antes de comprobar.',
	'nan': 'No reconozco ese número. Escribe solo cifras, con coma o punto decimal (por ejemplo 2,5).',
	'sign': 'La magnitud parece correcta, pero revisa el signo: ¿el valor final es mayor o menor que el inicial?',
	'magnitude': 'Ese valor no coincide. Vuelve a los datos: ¿qué valor es el final y cuál el inicial?',
	'change-vs-rate': 'Parece que escribiste el cambio total. La tasa media reparte ese cambio entre los días transcurridos.',
	'rate-vs-change': 'Parece que escribiste una tasa. Aquí se pide el cambio total: final − inicial, sin dividir.',
	'wrong-choice': 'Esa opción no es la mejor sustentada por los datos. Compara de nuevo.',
	'incomplete': 'Vas bien, pero falta información. Revisa si consideraste todos los elementos necesarios.',
	'extra': 'Incluiste algo que no corresponde. Quita lo que no aporte evidencia a la pregunta.',
	'order': 'El orden aún no es correcto. Piensa en qué día empieza la semana y cuál le sigue.',
	'interval': 'Revisa el intervalo elegido: compara todos los tramos, no solo algunos.',
	'day': 'Ese día no es el que buscas. Compara todos los valores de la semana.',
	'value': 'El día está bien, pero el valor no. Léelo con cuidado en la tabla o la gráfica.',
	'all-selected': 'Seleccionar todo no sirve como evidencia: elige solo los datos que sustentan la afirmación.',
	'x-coord': 'La altura está bien, pero el día (eje horizontal) no. ¿Qué número corresponde a ese día si lunes es 0?',
	'y-coord': 'El día está bien, pero la altura (eje vertical) no coincide con el registro.',
	'both-coords': 'Ninguna de las dos coordenadas coincide. Primero ubica el día en el eje horizontal y luego sube hasta el nivel.',
	'swapped': 'Parece que intercambiaste los ejes: el día va en el eje horizontal y el nivel en el vertical.',
	'too-short': 'Tu texto es demasiado breve. Agrega datos concretos (día y valor) y explica cómo apoyan tu idea.',
	'condition': 'La serie aún no cumple la condición. Observa el indicador y ajusta los niveles.',
	'magnitude-vs-signed': 'Distingue la magnitud (sin signo) del cambio firmado (con signo).',
	'max-vs-increase': 'Cuidado: el nivel máximo no es lo mismo que el mayor aumento entre dos días.',
	'min-vs-decrease': 'Cuidado: el nivel mínimo no es lo mismo que la mayor disminución entre dos días.',
	'range-vs-net': 'Ese parece ser el cambio neto (domingo − lunes). El rango compara el máximo con el mínimo.',
	'range': 'Revisa el rango: máximo − mínimo.',
	'height-vs-rate': 'Ese número es una altura, no una tasa. La tasa compara cuánto cambia la altura por cada día.',
};

export function feedbackFor(v: Verdict, custom?: Partial<Record<ErrorTag, string>>): string
{
	if (v.ok) return '';
	const tag = v.tag || 'wrong-choice';
	if (custom && custom[tag]) return custom[tag];
	let msg = FEEDBACK[tag] || FEEDBACK['wrong-choice'];
	if (tag === 'extra' && v.detail && v.detail.extra) msg += ` (${v.detail.extra} ${v.detail.extra === 1 ? 'elemento sobra' : 'elementos sobran'})`;
	if (tag === 'order' && v.detail && v.detail.wrongCount) msg += ` (${v.detail.wrongCount} fuera de lugar)`;
	if (tag === 'too-short' && v.detail && v.detail.missing) msg += ` (faltan al menos ${v.detail.missing} caracteres)`;
	return msg;
}
