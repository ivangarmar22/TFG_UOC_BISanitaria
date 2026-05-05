/**
 * Endpoint: GET /api/salas
 * ---------------------------------------------------------------
 * Catálogo de salas / consultas activas. Alimenta el select de
 * filtro «Sala» del Header. Se ordena por planta y código para
 * que el usuario las encuentre en orden físico.
 */
import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const sql = `
      SELECT
        codigo_sala,
        nombre,
        planta,
        tipo
      FROM dim_sala
      WHERE activo = true
      ORDER BY planta, codigo_sala
    `;
    const rows = await query(sql);
    return NextResponse.json(rows);
  } catch (err) {
    console.error('API /salas error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
