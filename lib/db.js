/**
 * Capa de acceso a PostgreSQL.
 * ---------------------------------------------------------------
 * Expone:
 *   - getPool(): instancia singleton del pool de conexiones (se crea
 *     en el primer uso y se reutiliza durante el ciclo de vida del
 *     proceso Next; en desarrollo, HMR puede reiniciarlo).
 *   - query(sql, params): helper para ejecutar consultas y devolver
 *     directamente las filas, ocultando el detalle de QueryResult.
 *
 * La configuración se lee desde variables de entorno con valores
 * por defecto alineados con docker-compose.yml. En producción sería
 * recomendable mover las credenciales a un .env y eliminar el
 * fallback en password.
 */
import { Pool, types } from 'pg';

// PostgreSQL devuelve por defecto NUMERIC y BIGINT como string para
// preservar precisión arbitraria. En este TFG los rangos son pequeños
// (decimales con 2 decimales, recuentos de citas) y necesitamos
// comparar contra umbrales numéricos en el frontend, así que
// registramos parsers que conviertan a Number en la lectura.
//   OID 1700 = NUMERIC, OID 20 = BIGINT/INT8
// Si en el futuro se trabajara con métricas financieras o IDs muy
// grandes, este parseo debería revisarse para no perder precisión.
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
      max: 10,                  // Tamaño máximo del pool: suficiente para los ~6 endpoints concurrentes del dashboard
      idleTimeoutMillis: 30000, // Cierra conexiones ociosas tras 30 s para no agotar slots de PostgreSQL
    });
  }
  return pool;
}

export async function query(sql, params = []) {
  const pool = getPool();
  const result = await pool.query(sql, params);
  return result.rows;
}
