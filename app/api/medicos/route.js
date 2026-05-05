/**
 * Endpoint: GET /api/medicos
 * ---------------------------------------------------------------
 * Catálogo de médicos activos con su especialidad. Alimenta el
 * select de filtro «Médico» del Header.
 *
 * Se devuelve también el código de especialidad para que el
 * frontend pueda filtrar el dropdown según la especialidad
 * actualmente seleccionada (no tiene sentido mostrar a un
 * cardiólogo cuando el filtro de especialidad es Pediatría).
 */
import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const sql = `
      SELECT
        dm.codigo_medico,
        dm.nombre,
        de.codigo  AS especialidad_codigo,
        de.nombre  AS especialidad_nombre
      FROM dim_medico dm
      JOIN dim_especialidad de ON dm.especialidad_id = de.especialidad_id
      WHERE dm.activo = true
      ORDER BY de.nombre, dm.nombre
    `;
    const rows = await query(sql);
    return NextResponse.json(rows);
  } catch (err) {
    console.error('API /medicos error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
