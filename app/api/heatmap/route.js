/**
 * Endpoint: GET /api/heatmap
 * ---------------------------------------------------------------
 * Devuelve la carga de citas atendidas agrupada por día de la
 * semana y hora de inicio. Es la fuente de datos del mapa de calor
 * de la página de análisis de espera.
 *
 * Sólo se incluyen citas con estado='atendida' porque el mapa
 * representa actividad real efectuada (excluye canceladas y
 * no-presentadas, que distorsionarían la lectura operativa).
 *
 * Acepta los filtros estándar (fechaInicio, fechaFin, especialidad,
 * medico, sala). El filtro de estado se concatena al WHERE
 * generado por buildWhereClause().
 */
import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { parseFilters, buildWhereClause } from '@/lib/filters';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const filters = parseFilters(searchParams);
    const { where, params } = buildWhereClause(filters);

    // Inyección segura del filtro de estado: si el usuario aplicó
    // filtros, añadimos AND; si no, abrimos un WHERE nuevo.
    const extraWhere = where ? `${where} AND fc.estado = 'atendida'` : `WHERE fc.estado = 'atendida'`;

    const sql = `
      SELECT
        dt.dia_semana,
        dt.nombre_dia,
        EXTRACT(HOUR FROM fc.hora_citada)::int AS hora,
        COUNT(*) AS total_citas,
        ROUND(AVG(fc.tiempo_espera_min), 2) AS espera_media
      FROM fact_citas fc
      JOIN dim_tiempo dt ON fc.tiempo_id = dt.tiempo_id
      JOIN dim_especialidad de ON fc.especialidad_id = de.especialidad_id
      JOIN dim_medico dm ON fc.medico_id = dm.medico_id
      JOIN dim_sala ds ON fc.sala_id = ds.sala_id
      ${extraWhere}
      GROUP BY dt.dia_semana, dt.nombre_dia, EXTRACT(HOUR FROM fc.hora_citada)
      ORDER BY dt.dia_semana, hora
    `;

    const rows = await query(sql, params);
    return NextResponse.json(rows);
  } catch (err) {
    console.error('API /heatmap error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
