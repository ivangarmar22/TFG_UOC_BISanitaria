/**
 * TFG: Plataforma BI Sanitaria - Pipeline ETL
 * Versión PEC3 - Completado con métricas y reporte detallado
 *
 * Carga los CSVs generados al datamart PostgreSQL,
 * aplicando validaciones de calidad y registrando métricas.
 *
 * Autor: Iván García Martín
 * Última modificación: Abril 2026
 *
 * Uso: node etl/load-data.js
 */

const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');

const DB_CONFIG = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'bi_sanitaria',
  user: process.env.DB_USER || 'bi_admin',
  password: process.env.DB_PASSWORD || 'bi_tfg_2026',
};

const DATA_DIR = path.join(__dirname, '..', 'data');
const BATCH_SIZE = 1000;

// =============================================================
// CLASE PIPELINE
// =============================================================

class ETLPipeline {
  constructor() {
    this.client = null;
    this.stats = {};
    this.errors = [];
    this.startTime = Date.now();
  }

  async connect() {
    this.client = new Client(DB_CONFIG);
    await this.client.connect();
    console.log('✓ Conectado a PostgreSQL');
  }

  async disconnect() {
    if (this.client) await this.client.end();
    console.log('✓ Desconectado de PostgreSQL');
  }

  // EXTRACT — lee un CSV del directorio data/ y lo convierte a un
  // array de objetos. Las columnas se infieren de la primera fila
  // (`columns: true`); se ignoran líneas vacías y se trimean
  // valores. La operación es síncrona porque los CSVs caben en
  // memoria (~5 MB el más grande).
  extract(filename) {
    const filepath = path.join(DATA_DIR, filename);
    if (!fs.existsSync(filepath)) {
      throw new Error(`Archivo no encontrado: ${filepath}`);
    }
    const content = fs.readFileSync(filepath, 'utf-8');
    const records = parse(content, { columns: true, skip_empty_lines: true, trim: true });
    console.log(`  [Extract] ${filename}: ${records.length} registros leídos`);
    return records;
  }

  // TRANSFORM — aplica las reglas de validación de la tabla, separa
  // registros válidos de rechazados y normaliza tipos:
  //   - cadenas vacías y "null" → null
  //   - "true" / "false" → boolean
  // La validación devuelve `true` o un mensaje de error que se
  // acumula en `errors`. Si hay rechazos se loguean los primeros 3
  // para depuración sin saturar la consola.
  transform(records, tableName, rules) {
    const valid = [];
    const rejected = [];
    for (const record of records) {
      const errors = [];
      const cleaned = { ...record };
      for (const rule of rules) {
        const result = rule(cleaned);
        if (result !== true) errors.push(result);
      }
      for (const key of Object.keys(cleaned)) {
        if (cleaned[key] === '' || cleaned[key] === 'null') cleaned[key] = null;
      }
      for (const key of Object.keys(cleaned)) {
        if (cleaned[key] === 'true') cleaned[key] = true;
        if (cleaned[key] === 'false') cleaned[key] = false;
      }
      if (errors.length === 0) {
        valid.push(cleaned);
      } else {
        rejected.push({ record, errors });
      }
    }
    console.log(`  [Transform] ${tableName}: ${valid.length} válidos, ${rejected.length} rechazados`);
    if (rejected.length > 0 && rejected.length <= 5) {
      rejected.forEach(r => console.log(`    ⚠ Rechazado: ${JSON.stringify(r.errors)}`));
    } else if (rejected.length > 5) {
      console.log(`    ⚠ Primeros 3 rechazos: ${rejected.slice(0,3).map(r => r.errors.join('; ')).join(' | ')}`);
    }
    return { valid, rejected };
  }

  // LOAD — inserta los registros válidos en la tabla destino en
  // lotes de BATCH_SIZE filas. Construye un único INSERT por lote
  // con N×M placeholders ($1, $2, …) en lugar de N inserts: reduce
  // drásticamente el round-trip a la base de datos.
  // ON CONFLICT DO NOTHING hace que la operación sea idempotente:
  // si el ETL se relanza con datos parcialmente cargados, no falla
  // por claves duplicadas (clave surrogate viene del CSV).
  async load(records, tableName, columns) {
    if (records.length === 0) return 0;
    let loaded = 0;
    for (let i = 0; i < records.length; i += BATCH_SIZE) {
      const batch = records.slice(i, i + BATCH_SIZE);
      const values = [];
      const placeholders = [];
      batch.forEach((record, batchIdx) => {
        const rowPh = columns.map((col, colIdx) => {
          const idx = batchIdx * columns.length + colIdx + 1;
          values.push(record[col] !== undefined ? record[col] : null);
          return `$${idx}`;
        });
        placeholders.push(`(${rowPh.join(',')})`);
      });
      const query = `INSERT INTO ${tableName} (${columns.join(',')}) VALUES ${placeholders.join(',')} ON CONFLICT DO NOTHING`;
      try {
        await this.client.query(query, values);
        loaded += batch.length;
      } catch (err) {
        console.error(`  ✗ Error cargando lote en ${tableName}: ${err.message}`);
        this.errors.push({ table: tableName, batch: i, error: err.message });
      }
    }
    console.log(`  [Load] ${tableName}: ${loaded} registros cargados`);
    return loaded;
  }

  async logETL(fase, stats, archivo) {
    const duracion = ((Date.now() - this.startTime) / 1000).toFixed(2);
    try {
      await this.client.query(
        `INSERT INTO etl_log (fase, registros_leidos, registros_validos, registros_rechazados, registros_cargados, duracion_segundos, estado, archivo_origen)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [fase, stats.leidos, stats.validos, stats.rechazados, stats.cargados, duracion, 'completado', archivo]
      );
    } catch (err) {
      // No interrumpe el pipeline si falla el log, pero advertimos en consola.
      console.warn(`  ⚠ No se pudo registrar entrada en etl_log: ${err.message}`);
    }
  }

  // QUALITY EVAL — ejecuta cuatro métricas sobre el datamart ya
  // poblado y deja el resultado en data_quality_log con un estado
  // ok/warning/critical según el umbral configurado.
  //
  // Las cuatro dimensiones de calidad evaluadas siguen el marco
  // clásico de gobernanza de datos:
  //   - completitud: % campos clave no nulos donde se esperan
  //   - consistencia: reglas de negocio (hora_atencion ≥ hora_citada)
  //   - unicidad: % códigos únicos en la dimensión paciente
  //   - frescura: horas desde la última carga (recencia del dato)
  async evaluarCalidad() {
    console.log('\n── Evaluación de Calidad de Datos ──');
    const checks = [
      {
        tabla: 'fact_citas',
        metrica: 'completitud',
        sql: `SELECT ROUND(100.0 * COUNT(*) FILTER (WHERE tiempo_espera_min IS NOT NULL) / NULLIF(COUNT(*) FILTER (WHERE estado='atendida'), 0), 2) AS val FROM fact_citas`,
        umbral: 95,
      },
      {
        tabla: 'fact_citas',
        metrica: 'consistencia',
        sql: `SELECT ROUND(100.0 * COUNT(*) FILTER (WHERE hora_atencion >= hora_citada OR estado != 'atendida') / NULLIF(COUNT(*), 0), 2) AS val FROM fact_citas`,
        umbral: 98,
      },
      {
        tabla: 'dim_paciente',
        metrica: 'unicidad',
        sql: `SELECT ROUND(100.0 * COUNT(DISTINCT codigo_paciente) / NULLIF(COUNT(*), 0), 2) AS val FROM dim_paciente`,
        umbral: 100,
      },
      {
        tabla: 'fact_citas',
        metrica: 'frescura',
        sql: `SELECT EXTRACT(EPOCH FROM (NOW() - MAX(fecha_carga))) / 3600 AS val FROM fact_citas`,
        umbral: 24,
      },
    ];

    // Las métricas tienen dos sentidos opuestos:
    //   - frescura: cuanto MÁS BAJO el valor (horas), mejor.
    //     warning si supera el umbral; critical si lo dobla.
    //   - resto (porcentajes): cuanto MÁS ALTO, mejor.
    //     warning si está al 90% del umbral; critical si por debajo.
    for (const check of checks) {
      try {
        const res = await this.client.query(check.sql);
        const valor = parseFloat(res.rows[0]?.val || 0);
        let estado;
        if (check.metrica === 'frescura') {
          if (valor <= check.umbral) estado = 'ok';
          else if (valor <= check.umbral * 2) estado = 'warning';
          else estado = 'critical';
        } else {
          if (valor >= check.umbral) estado = 'ok';
          else if (valor >= check.umbral * 0.9) estado = 'warning';
          else estado = 'critical';
        }
        const icon = estado === 'ok' ? '✓' : (estado === 'warning' ? '⚠' : '✗');
        const unidad = check.metrica === 'frescura' ? 'h' : '%';
        console.log(`  ${icon} ${check.tabla}.${check.metrica}: ${valor.toFixed(4)}${unidad} (umbral: ${check.umbral}${unidad})`);
        await this.client.query(
          `INSERT INTO data_quality_log (tabla, metrica, valor, umbral_alerta, estado) VALUES ($1, $2, $3, $4, $5)`,
          [check.tabla, check.metrica, valor, check.umbral, estado]
        );
      } catch (err) {
        console.log(`  ✗ Error evaluando ${check.tabla}.${check.metrica}: ${err.message}`);
      }
    }
  }

  async resumenFinal() {
    console.log('\n── Resumen del Datamart ──');
    const tablas = [
      'dim_especialidad', 'dim_medico', 'dim_sala',
      'dim_paciente', 'dim_tiempo', 'fact_citas',
    ];
    for (const t of tablas) {
      const res = await this.client.query(`SELECT COUNT(*) AS n FROM ${t}`);
      console.log(`  ${t.padEnd(20)} ${parseInt(res.rows[0].n).toLocaleString('es-ES')} registros`);
    }
  }
}

// =============================================================
// REGLAS DE VALIDACIÓN POR TABLA
// =============================================================

const RULES = {
  dim_especialidad: [
    (r) => r.codigo ? true : 'código vacío',
    (r) => r.nombre ? true : 'nombre vacío',
    (r) => parseInt(r.duracion_media_min) > 0 ? true : 'duración inválida',
  ],
  dim_medico: [
    (r) => r.codigo_medico ? true : 'código vacío',
    (r) => r.nombre ? true : 'nombre vacío',
    (r) => parseInt(r.especialidad_id) > 0 ? true : 'especialidad inválida',
  ],
  dim_sala: [
    (r) => r.codigo_sala ? true : 'código vacío',
    (r) => r.nombre ? true : 'nombre vacío',
  ],
  dim_paciente: [
    (r) => r.codigo_paciente ? true : 'código vacío',
    (r) => ['0-14', '15-30', '31-45', '46-60', '61-75', '76+'].includes(r.rango_edad) ? true : 'rango edad inválido',
    (r) => !r.sexo || ['M', 'F'].includes(r.sexo) ? true : 'sexo inválido',
  ],
  dim_tiempo: [
    (r) => r.fecha ? true : 'fecha vacía',
    (r) => parseInt(r.mes) >= 1 && parseInt(r.mes) <= 12 ? true : 'mes inválido',
    (r) => parseInt(r.dia_semana) >= 1 && parseInt(r.dia_semana) <= 7 ? true : 'día semana inválido',
  ],
  fact_citas: [
    (r) => r.fecha_cita ? true : 'fecha_cita vacía',
    (r) => r.hora_citada ? true : 'hora_citada vacía',
    (r) => parseInt(r.tiempo_id) > 0 ? true : 'tiempo_id inválido',
    (r) => parseInt(r.medico_id) > 0 ? true : 'medico_id inválido',
    (r) => parseInt(r.paciente_id) > 0 ? true : 'paciente_id inválido',
    (r) => ['programada', 'confirmada', 'atendida', 'cancelada', 'no_presentado'].includes(r.estado) ? true : `estado inválido: ${r.estado}`,
    (r) => {
      if (r.estado === 'atendida' && (!r.tiempo_espera_min || parseFloat(r.tiempo_espera_min) < 0)) {
        return 'espera negativa en cita atendida';
      }
      return true;
    },
  ],
};

const COLUMNS = {
  dim_especialidad: ['especialidad_id', 'codigo', 'nombre', 'categoria', 'duracion_media_min', 'requiere_equipamiento', 'activo'],
  dim_medico: ['medico_id', 'codigo_medico', 'nombre', 'especialidad_id', 'antiguedad_anios', 'tipo_contrato', 'jornada', 'activo'],
  dim_sala: ['sala_id', 'codigo_sala', 'nombre', 'planta', 'capacidad', 'tiene_equipamiento_especial', 'tipo', 'activo'],
  dim_paciente: ['paciente_id', 'codigo_paciente', 'rango_edad', 'sexo', 'codigo_postal', 'cronico', 'primera_visita'],
  dim_tiempo: ['tiempo_id', 'fecha', 'anio', 'trimestre', 'mes', 'nombre_mes', 'semana_anio', 'dia_mes', 'dia_semana', 'nombre_dia', 'es_fin_semana', 'es_festivo', 'franja_horaria', 'hora_inicio', 'hora_fin', 'estacion'],
  fact_citas: ['cita_id', 'tiempo_id', 'medico_id', 'paciente_id', 'especialidad_id', 'sala_id', 'fecha_cita', 'hora_citada', 'hora_llegada', 'hora_atencion', 'hora_fin_atencion', 'tiempo_espera_min', 'duracion_real_min', 'duracion_esperada_min', 'desviacion_duracion_min', 'retraso_paciente_min', 'estado', 'motivo_cancelacion', 'es_urgente', 'es_primera_consulta', 'cita_retrasada'],
};

// =============================================================
// MAIN
// =============================================================

async function main() {
  console.log('═══════════════════════════════════════════════');
  console.log(' TFG BI Sanitaria - Pipeline ETL PEC3');
  console.log('═══════════════════════════════════════════════\n');

  const etl = new ETLPipeline();

  try {
    await etl.connect();

    const pipeline = [
      { file: 'dim_especialidad.csv', table: 'dim_especialidad' },
      { file: 'dim_medico.csv', table: 'dim_medico' },
      { file: 'dim_sala.csv', table: 'dim_sala' },
      { file: 'dim_paciente.csv', table: 'dim_paciente' },
      { file: 'dim_tiempo.csv', table: 'dim_tiempo' },
      { file: 'fact_citas.csv', table: 'fact_citas' },
    ];

    // Estrategia "full refresh": antes de cada carga truncamos la
    // tabla. Es aceptable para un datamart de demostración con
    // ~55K registros y elimina la complejidad de detectar deltas.
    // En un escenario productivo con carga incremental haría falta
    // un mecanismo de SCD (Slowly Changing Dimensions) y MERGE.
    // El CASCADE propaga el truncado a fact_citas si truncamos una
    // dimensión, manteniendo la integridad referencial.
    for (const step of pipeline) {
      console.log(`\n── ${step.table.toUpperCase()} ──`);
      await etl.client.query(`TRUNCATE TABLE ${step.table} CASCADE`);
      const records = etl.extract(step.file);
      const { valid, rejected } = etl.transform(records, step.table, RULES[step.table] || []);
      const loaded = await etl.load(valid, step.table, COLUMNS[step.table]);
      await etl.logETL('carga_completa', {
        leidos: records.length,
        validos: valid.length,
        rechazados: rejected.length,
        cargados: loaded,
      }, step.file);
    }

    await etl.evaluarCalidad();
    await etl.resumenFinal();

    const duracion = ((Date.now() - etl.startTime) / 1000).toFixed(2);
    console.log(`\n═══════════════════════════════════════════════`);
    console.log(` ETL completado en ${duracion}s`);
    if (etl.errors.length > 0) {
      console.log(` ⚠ ${etl.errors.length} errores durante la carga`);
    } else {
      console.log(` ✓ Sin errores`);
    }
    console.log(`═══════════════════════════════════════════════`);

  } catch (err) {
    console.error(`\n✗ Error fatal: ${err.message}`);
    process.exit(1);
  } finally {
    await etl.disconnect();
  }
}

main();
