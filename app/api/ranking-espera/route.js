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
        de.codigo,
        de.nombre AS especialidad,
        COUNT(*) AS total_atendidas,
        ROUND(AVG(fc.tiempo_espera_min), 2) AS espera_media,
        ROUND(MAX(fc.tiempo_espera_min), 2) AS espera_maxima,
        ROUND(
          COUNT(*) FILTER (WHERE fc.tiempo_espera_min > 15)::NUMERIC /
          NULLIF(COUNT(*), 0) * 100, 2
        ) AS pct_retrasadas
      FROM fact_citas fc
      JOIN dim_especialidad de ON fc.especialidad_id = de.especialidad_id
      JOIN dim_medico dm ON fc.medico_id = dm.medico_id
      ${extraWhere}
      GROUP BY de.codigo, de.nombre
      ORDER BY espera_media DESC
    `;

    const rows = await query(sql, params);
    return NextResponse.json(rows);
  } catch (err) {
    console.error('API /ranking-espera error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
