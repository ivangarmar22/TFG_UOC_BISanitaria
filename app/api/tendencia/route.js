import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { parseFilters, buildWhereClause } from '@/lib/filters';

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const filters = parseFilters(searchParams);
    const { where, params } = buildWhereClause(filters);

    const sql = `
      SELECT
        dt.anio,
        dt.mes,
        dt.nombre_mes,
        COUNT(*) AS total_citas,
        COUNT(*) FILTER (WHERE fc.estado = 'atendida') AS atendidas,
        ROUND(AVG(fc.tiempo_espera_min), 2) AS espera_media,
        ROUND(
          COUNT(*) FILTER (WHERE fc.estado = 'cancelada')::NUMERIC /
          NULLIF(COUNT(*), 0) * 100, 2
        ) AS tasa_cancelacion
      FROM fact_citas fc
      JOIN dim_tiempo dt ON fc.tiempo_id = dt.tiempo_id
      JOIN dim_especialidad de ON fc.especialidad_id = de.especialidad_id
      JOIN dim_medico dm ON fc.medico_id = dm.medico_id
      ${where}
      GROUP BY dt.anio, dt.mes, dt.nombre_mes
      ORDER BY dt.anio, dt.mes
    `;

    const rows = await query(sql, params);
    return NextResponse.json(rows);
  } catch (err) {
    console.error('API /tendencia error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
