/**
 * Endpoint: GET /api/calidad
 * ---------------------------------------------------------------
 * Devuelve la última evaluación de cada par (tabla, métrica) de
 * data_quality_log. El ETL inserta una nueva fila por cada métrica
 * en cada ejecución; aquí sólo nos interesa el estado actual.
 *
 * DISTINCT ON (PostgreSQL) + ORDER BY ... fecha_evaluacion DESC
 * es la forma idiomática de obtener «la fila más reciente por
 * grupo» en una sola pasada (más eficiente que un subquery con
 * MAX(fecha) o una window function).
 *
 * No acepta filtros: refleja el estado del datamart, no el de un
 * subconjunto filtrado de citas.
 */
import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const sql = `
      SELECT DISTINCT ON (tabla, metrica)
        tabla, metrica, valor, umbral_alerta, estado, fecha_evaluacion
      FROM data_quality_log
      ORDER BY tabla, metrica, fecha_evaluacion DESC
    `;
    const rows = await query(sql);
    return NextResponse.json(rows);
  } catch (err) {
    console.error('API /calidad error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
