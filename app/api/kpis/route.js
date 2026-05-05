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
      ${where}
    `;

    const rows = await query(sql, params);
    return NextResponse.json(rows[0]);
  } catch (err) {
    console.error('API /kpis error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
