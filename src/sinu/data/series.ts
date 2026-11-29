/**
 * Datos de Sinú Quest — "La ruta de los datos".
 *
 * ADVERTENCIA OBLIGATORIA: todos los valores de las tres series son FICTICIOS,
 * simulados con fines educativos. No corresponden a mediciones reales del río Sinú.
 * La serie de referencia es inmutable (Object.freeze); la experimentación trabaja
 * sobre una copia y la prueba final usa otra serie.
 */

export const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'] as const;
export const DAYS_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;
export const DAYS_LOWER = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'] as const;

export type Series = ReadonlyArray<number>;

/** Serie de referencia (m). Lunes = x = 0 … Domingo = x = 6. */
export const REFERENCE: Series = Object.freeze([2.4, 2.8, 3.3, 3.0, 3.6, 3.2, 2.7]);
/** Serie de la prueba final / verificación (m). */
export const FINAL_TEST: Series = Object.freeze([2.7, 3.4, 3.0, 3.3, 4.1, 3.5, 3.6]);
/** Serie de práctica (m) — usada en los contenidos complementarios. */
export const PRACTICE: Series = Object.freeze([2.5, 2.9, 2.9, 2.6, 2.6, 3.1, 3.4]);

/** Rango de la simulación del laboratorio. */
export const SIM_MIN = 1.5;
export const SIM_MAX = 4.5;
export const SIM_STEP = 0.1;

export const DISCLAIMER = 'Todos los valores son ficticios, simulados con fines educativos. No corresponden a mediciones reales del río Sinú.';
export const DISCLAIMER_SHORT = 'Datos simulados con fines educativos · no son mediciones reales del río Sinú.';

export function intervalName(i: number): string
{
	return `${DAYS[i]}–${DAYS[i + 1].toLowerCase()}`;
}
export function intervalShort(i: number): string
{
	return `${DAYS_SHORT[i]}–${DAYS_SHORT[i + 1]}`;
}

/** Modelos de ejemplo de la profundización. */
export const MODEL_EXAMPLES = Object.freeze({
	constant: { a: 0, b: 0, c: 2.5 },
	affine: { a: 0, b: 0.3, c: 2.0 },
	quadratic: { a: -0.1, b: 0.6, c: 2.0 },
	fitLine: { a: 0, b: 0.07, c: 2.79 },
	fitParabola: { a: -0.09, b: 0.59, c: 2.36 },
});
