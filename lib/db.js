import { Pool, types } from 'pg';

// PostgreSQL devuelve por defecto NUMERIC y BIGINT como string para preservar precisión.
// En este proyecto el rango de valores es pequeño y necesitamos comparar con umbrales
// numéricos en el dashboard. Registramos parsers para convertir a Number en la lectura.
// OID 1700 = NUMERIC, OID 20 = BIGINT/INT8
types.setTypeParser(1700, (val) => val === null ? null : parseFloat(val));
types.setTypeParser(20, (val) => val === null ? null : parseInt(val, 10));

let pool;

export function getPool() {
  if (!pool) {
    pool = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      database: process.env.DB_NAME || 'bi_sanitaria',
      user: process.env.DB_USER || 'bi_admin',
      password: process.env.DB_PASSWORD || 'bi_tfg_2026',
      max: 10,
      idleTimeoutMillis: 30000,
    });
  }
  return pool;
}

export async function query(sql, params = []) {
  const pool = getPool();
  const result = await pool.query(sql, params);
  return result.rows;
}
