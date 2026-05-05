/**
 * Endpoint: GET /api/carga-medico
 * ---------------------------------------------------------------
 * Top 50 profesionales con más citas atendidas, junto a su espera
 * media, duración media y porcentaje de utilización.
 *
 * Cálculo de utilización (utilizacion_pct):
 *   tiempo_total_atendiendo / capacidad_teorica * 100
 *   donde capacidad_teorica = 480 min/día * dias_trabajados.
 *
 * Los 480 minutos representan una jornada completa de 8h. En el
 * dataset sintético la cobertura horaria es limitada (mañana 8-14
 * + tarde 15-19, no toda jornada), por eso los porcentajes salen
 * bajos. Es coherente: lo que mide la metría es la proporción de
 * la jornada teórica realmente ocupada, no la productividad del
 * profesional.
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
      JOIN dim_sala ds ON fc.sala_id = ds.sala_id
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
