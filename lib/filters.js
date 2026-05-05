import { z } from 'zod';

export const FilterSchema = z.object({
  fechaInicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  fechaFin: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  especialidad: z.string().optional(),
  medico: z.string().optional(),
  sala: z.string().optional(),
});

/**
 * Construye los filtros a partir de los searchParams. Si alguno no cumple el
 * schema (p.ej. fecha mal formada), se descarta silenciosamente para evitar
 * errores 500 cuando la URL viene manipulada. La UI siempre envía valores
 * válidos, pero esta defensa protege contra integraciones externas.
 */
export function parseFilters(searchParams) {
  const raw = Object.fromEntries(searchParams.entries());
  const result = FilterSchema.safeParse(raw);
  if (result.success) return result.data;
  // Fallback: limpiar campos inválidos y aceptar el resto.
  const clean = {};
  for (const key of ['fechaInicio', 'fechaFin', 'especialidad', 'medico', 'sala']) {
    const single = FilterSchema.pick({ [key]: true }).safeParse({ [key]: raw[key] });
    if (single.success && single.data[key] !== undefined) {
      clean[key] = single.data[key];
    }
  }
  return clean;
}

export function buildWhereClause(filters, alias = 'fc') {
  const clauses = [];
  const params = [];
  let i = 1;

  if (filters.fechaInicio) {
    clauses.push(`${alias}.fecha_cita >= $${i++}`);
    params.push(filters.fechaInicio);
  }
  if (filters.fechaFin) {
    clauses.push(`${alias}.fecha_cita <= $${i++}`);
    params.push(filters.fechaFin);
  }
  if (filters.especialidad) {
    clauses.push(`de.codigo = $${i++}`);
    params.push(filters.especialidad);
  }
  if (filters.medico) {
    clauses.push(`dm.codigo_medico = $${i++}`);
    params.push(filters.medico);
  }

  return {
    where: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '',
    params,
  };
}
