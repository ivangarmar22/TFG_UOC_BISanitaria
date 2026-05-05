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
