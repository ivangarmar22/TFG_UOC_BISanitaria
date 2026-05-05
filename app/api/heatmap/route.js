import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { parseFilters, buildWhereClause } from '@/lib/filters';

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const filters = parseFilters(searchParams);
    const { where, params } = buildWhereClause(filters);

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
