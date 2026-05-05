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
        dm.codigo_medico,
        dm.nombre AS medico,
        de.nombre AS especialidad,
        COUNT(*) AS total_citas,
        ROUND(AVG(fc.tiempo_espera_min), 2) AS espera_media,
        ROUND(AVG(fc.duracion_real_min), 2) AS duracion_media,
        ROUND(
          SUM(fc.duracion_real_min) / NULLIF(480 * COUNT(DISTINCT fc.fecha_cita), 0) * 100, 2
        ) AS utilizacion_pct
      FROM fact_citas fc
      JOIN dim_medico dm ON fc.medico_id = dm.medico_id
      JOIN dim_especialidad de ON dm.especialidad_id = de.especialidad_id
      ${extraWhere}
      GROUP BY dm.codigo_medico, dm.nombre, de.nombre
      ORDER BY total_citas DESC
      LIMIT 50
    `;

    const rows = await query(sql, params);
    return NextResponse.json(rows);
  } catch (err) {
    console.error('API /carga-medico error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
