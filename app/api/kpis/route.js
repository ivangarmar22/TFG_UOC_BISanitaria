/**
 * Endpoint: GET /api/kpis
 * ---------------------------------------------------------------
 * Devuelve los KPIs ejecutivos agregados de la tabla de hechos
 * (espera media/máxima, tasas de cancelación y atención, duración
 * media, totales por estado y nº de citas retrasadas).
 *
 * Acepta los filtros estándar de la plataforma vía querystring:
 *   fechaInicio, fechaFin, especialidad, medico, sala
 *
 * Implementación:
 *  - Una única query con agregaciones FILTER (WHERE …) para evitar
 *    múltiples scans de fact_citas y minimizar latencia.
 *  - NULLIF() en los denominadores protege frente a divisiones por
 *    cero cuando el filtro deja un subconjunto vacío.
 *  - Los JOINs con las dimensiones se necesitan para que las
 *    cláusulas WHERE de filtros (codigo de especialidad, médico y
 *    sala) puedan resolverse contra los códigos de negocio.
 */
import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { parseFilters, buildWhereClause } from '@/lib/filters';

// Forzamos render dinámico: la respuesta depende de los searchParams
// y nunca debe cachearse como contenido estático durante el build.
export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const filters = parseFilters(searchParams);
    const { where, params } = buildWhereClause(filters);

    const sql = `
      SELECT
        ROUND(AVG(fc.tiempo_espera_min), 2) AS espera_media,
        ROUND(MAX(fc.tiempo_espera_min), 2) AS espera_maxima,
        ROUND(
          COUNT(*) FILTER (WHERE fc.estado = 'cancelada')::NUMERIC /
          NULLIF(COUNT(*), 0) * 100, 2
        ) AS tasa_cancelacion,
        ROUND(
          COUNT(*) FILTER (WHERE fc.estado = 'atendida')::NUMERIC /
          NULLIF(COUNT(*) FILTER (WHERE fc.estado IN ('atendida','cancelada','no_presentado')), 0) * 100, 2
        ) AS tasa_atencion,
        ROUND(AVG(fc.duracion_real_min), 2) AS duracion_media,
        ROUND(AVG(fc.desviacion_duracion_min), 2) AS desviacion_media,
        COUNT(*) AS total_citas,
        COUNT(*) FILTER (WHERE fc.estado = 'atendida') AS atendidas,
        COUNT(*) FILTER (WHERE fc.estado = 'cancelada') AS canceladas,
        COUNT(*) FILTER (WHERE fc.estado = 'no_presentado') AS no_presentados,
        COUNT(*) FILTER (WHERE fc.cita_retrasada = true) AS retrasadas
      FROM fact_citas fc
      JOIN dim_especialidad de ON fc.especialidad_id = de.especialidad_id
      JOIN dim_medico dm ON fc.medico_id = dm.medico_id
      JOIN dim_sala ds ON fc.sala_id = ds.sala_id
      ${where}
    `;

    const rows = await query(sql, params);
    return NextResponse.json(rows[0]);
  } catch (err) {
    console.error('API /kpis error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
