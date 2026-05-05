-- ============================================================
-- TFG: Plataforma BI Sanitaria
-- Modelo Dimensional en Estrella (Kimball)
-- Versión PEC3 - Schema completo
--
-- Base de datos: PostgreSQL 15+
-- Autor: Iván García Martín
-- Última modificación: Abril 2026
-- ============================================================

-- Eliminar tablas si existen (orden inverso por FK)
DROP TABLE IF EXISTS fact_citas CASCADE;
DROP TABLE IF EXISTS dim_tiempo CASCADE;
DROP TABLE IF EXISTS dim_medico CASCADE;
DROP TABLE IF EXISTS dim_paciente CASCADE;
DROP TABLE IF EXISTS dim_especialidad CASCADE;
DROP TABLE IF EXISTS dim_sala CASCADE;
DROP TABLE IF EXISTS etl_log CASCADE;
DROP TABLE IF EXISTS data_quality_log CASCADE;

-- ============================================================
-- DIMENSIÓN: TIEMPO
-- Granularidad: día + franja horaria (mañana/tarde)
-- ============================================================
CREATE TABLE dim_tiempo (
    tiempo_id       SERIAL PRIMARY KEY,
    fecha           DATE NOT NULL,
    anio            SMALLINT NOT NULL,
    trimestre       SMALLINT NOT NULL CHECK (trimestre BETWEEN 1 AND 4),
    mes             SMALLINT NOT NULL CHECK (mes BETWEEN 1 AND 12),
    nombre_mes      VARCHAR(20) NOT NULL,
    semana_anio     SMALLINT NOT NULL,
    dia_mes         SMALLINT NOT NULL,
    dia_semana      SMALLINT NOT NULL CHECK (dia_semana BETWEEN 1 AND 7),
    nombre_dia      VARCHAR(15) NOT NULL,
    es_fin_semana   BOOLEAN NOT NULL DEFAULT FALSE,
    es_festivo      BOOLEAN NOT NULL DEFAULT FALSE,
    franja_horaria  VARCHAR(15) NOT NULL,
    hora_inicio     TIME,
    hora_fin        TIME,
    estacion        VARCHAR(15),
    UNIQUE(fecha, franja_horaria)
);

CREATE INDEX idx_dim_tiempo_fecha ON dim_tiempo(fecha);
CREATE INDEX idx_dim_tiempo_anio_mes ON dim_tiempo(anio, mes);
CREATE INDEX idx_dim_tiempo_dia_semana ON dim_tiempo(dia_semana);

-- ============================================================
-- DIMENSIÓN: ESPECIALIDAD
-- ============================================================
CREATE TABLE dim_especialidad (
    especialidad_id     SERIAL PRIMARY KEY,
    codigo              VARCHAR(10) NOT NULL UNIQUE,
    nombre              VARCHAR(100) NOT NULL,
    categoria           VARCHAR(50),
    duracion_media_min  SMALLINT NOT NULL DEFAULT 15,
    requiere_equipamiento BOOLEAN DEFAULT FALSE,
    activo              BOOLEAN NOT NULL DEFAULT TRUE
);

-- ============================================================
-- DIMENSIÓN: MÉDICO
-- ============================================================
CREATE TABLE dim_medico (
    medico_id           SERIAL PRIMARY KEY,
    codigo_medico       VARCHAR(20) NOT NULL UNIQUE,
    nombre              VARCHAR(100) NOT NULL,
    especialidad_id     INTEGER NOT NULL REFERENCES dim_especialidad(especialidad_id),
    antiguedad_anios    SMALLINT DEFAULT 0,
    tipo_contrato       VARCHAR(30),
    jornada             VARCHAR(20),
    activo              BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX idx_dim_medico_especialidad ON dim_medico(especialidad_id);

-- ============================================================
-- DIMENSIÓN: PACIENTE (anonimizada)
-- ============================================================
CREATE TABLE dim_paciente (
    paciente_id     SERIAL PRIMARY KEY,
    codigo_paciente VARCHAR(20) NOT NULL UNIQUE,
    rango_edad      VARCHAR(20) NOT NULL,
    sexo            CHAR(1) CHECK (sexo IN ('M', 'F')),
    codigo_postal   VARCHAR(5),
    cronico         BOOLEAN DEFAULT FALSE,
    primera_visita  DATE
);

CREATE INDEX idx_dim_paciente_rango_edad ON dim_paciente(rango_edad);

-- ============================================================
-- DIMENSIÓN: SALA / CONSULTA
-- ============================================================
CREATE TABLE dim_sala (
    sala_id         SERIAL PRIMARY KEY,
    codigo_sala     VARCHAR(20) NOT NULL UNIQUE,
    nombre          VARCHAR(100) NOT NULL,
    planta          SMALLINT,
    capacidad       SMALLINT DEFAULT 1,
    tiene_equipamiento_especial BOOLEAN DEFAULT FALSE,
    tipo            VARCHAR(30),
    activo          BOOLEAN NOT NULL DEFAULT TRUE
);

-- ============================================================
-- TABLA DE HECHOS: CITAS MÉDICAS
-- Granularidad: una fila por cada cita médica
-- ============================================================
CREATE TABLE fact_citas (
    cita_id                 SERIAL PRIMARY KEY,
    tiempo_id               INTEGER NOT NULL REFERENCES dim_tiempo(tiempo_id),
    medico_id               INTEGER NOT NULL REFERENCES dim_medico(medico_id),
    paciente_id             INTEGER NOT NULL REFERENCES dim_paciente(paciente_id),
    especialidad_id         INTEGER NOT NULL REFERENCES dim_especialidad(especialidad_id),
    sala_id                 INTEGER NOT NULL REFERENCES dim_sala(sala_id),
    fecha_cita              DATE NOT NULL,
    hora_citada             TIME NOT NULL,
    hora_llegada            TIME,
    hora_atencion           TIME,
    hora_fin_atencion       TIME,
    tiempo_espera_min       NUMERIC(6,2),
    duracion_real_min       NUMERIC(6,2),
    duracion_esperada_min   NUMERIC(6,2),
    desviacion_duracion_min NUMERIC(6,2),
    retraso_paciente_min    NUMERIC(6,2),
    estado                  VARCHAR(20) NOT NULL DEFAULT 'programada',
    motivo_cancelacion      VARCHAR(50),
    es_urgente              BOOLEAN DEFAULT FALSE,
    es_primera_consulta     BOOLEAN DEFAULT FALSE,
    cita_retrasada          BOOLEAN DEFAULT FALSE,
    fecha_carga             TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fuente_datos            VARCHAR(50) DEFAULT 'generador_sintetico'
);

CREATE INDEX idx_fact_citas_tiempo ON fact_citas(tiempo_id);
CREATE INDEX idx_fact_citas_medico ON fact_citas(medico_id);
CREATE INDEX idx_fact_citas_especialidad ON fact_citas(especialidad_id);
CREATE INDEX idx_fact_citas_sala ON fact_citas(sala_id);
CREATE INDEX idx_fact_citas_paciente ON fact_citas(paciente_id);
CREATE INDEX idx_fact_citas_fecha ON fact_citas(fecha_cita);
CREATE INDEX idx_fact_citas_estado ON fact_citas(estado);
CREATE INDEX idx_fact_citas_fecha_esp ON fact_citas(fecha_cita, especialidad_id);

-- ============================================================
-- TABLA DE LOG ETL
-- ============================================================
CREATE TABLE etl_log (
    log_id              SERIAL PRIMARY KEY,
    fecha_ejecucion     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fase                VARCHAR(30) NOT NULL,
    registros_leidos    INTEGER DEFAULT 0,
    registros_validos   INTEGER DEFAULT 0,
    registros_rechazados INTEGER DEFAULT 0,
    registros_cargados  INTEGER DEFAULT 0,
    duracion_segundos   NUMERIC(8,2),
    estado              VARCHAR(20) DEFAULT 'completado',
    mensaje_error       TEXT,
    archivo_origen      VARCHAR(255)
);

-- ============================================================
-- TABLA DE CALIDAD DE DATOS
-- ============================================================
CREATE TABLE data_quality_log (
    quality_id          SERIAL PRIMARY KEY,
    fecha_evaluacion    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    tabla               VARCHAR(50) NOT NULL,
    metrica             VARCHAR(50) NOT NULL,
    valor               NUMERIC(8,4),
    detalle             TEXT,
    umbral_alerta       NUMERIC(8,4),
    estado              VARCHAR(10)
);

-- ============================================================
-- VISTAS ANALÍTICAS PREDEFINIDAS
-- ============================================================

CREATE OR REPLACE VIEW v_resumen_diario_especialidad AS
SELECT
    dt.fecha,
    dt.nombre_dia,
    dt.es_fin_semana,
    de.nombre AS especialidad,
    COUNT(*) AS total_citas,
    COUNT(*) FILTER (WHERE fc.estado = 'atendida') AS citas_atendidas,
    COUNT(*) FILTER (WHERE fc.estado = 'cancelada') AS citas_canceladas,
    COUNT(*) FILTER (WHERE fc.estado = 'no_presentado') AS no_presentados,
    ROUND(AVG(fc.tiempo_espera_min), 2) AS espera_media_min,
    ROUND(MAX(fc.tiempo_espera_min), 2) AS espera_maxima_min,
    ROUND(AVG(fc.duracion_real_min), 2) AS duracion_media_min,
    ROUND(
        COUNT(*) FILTER (WHERE fc.estado = 'cancelada')::NUMERIC /
        NULLIF(COUNT(*), 0) * 100, 2
    ) AS tasa_cancelacion_pct
FROM fact_citas fc
JOIN dim_tiempo dt ON fc.tiempo_id = dt.tiempo_id
JOIN dim_especialidad de ON fc.especialidad_id = de.especialidad_id
WHERE fc.estado IN ('atendida', 'cancelada', 'no_presentado')
GROUP BY dt.fecha, dt.nombre_dia, dt.es_fin_semana, de.nombre
ORDER BY dt.fecha, de.nombre;

CREATE OR REPLACE VIEW v_heatmap_carga_horaria AS
SELECT
    dt.nombre_dia,
    dt.dia_semana,
    EXTRACT(HOUR FROM fc.hora_citada) AS hora,
    de.nombre AS especialidad,
    COUNT(*) AS total_citas,
    ROUND(AVG(fc.tiempo_espera_min), 2) AS espera_media_min
FROM fact_citas fc
JOIN dim_tiempo dt ON fc.tiempo_id = dt.tiempo_id
JOIN dim_especialidad de ON fc.especialidad_id = de.especialidad_id
WHERE fc.estado = 'atendida'
GROUP BY dt.nombre_dia, dt.dia_semana, EXTRACT(HOUR FROM fc.hora_citada), de.nombre
ORDER BY dt.dia_semana, hora;

CREATE OR REPLACE VIEW v_kpis_ejecutivos AS
SELECT
    ROUND(AVG(tiempo_espera_min), 2) AS espera_media_global,
    ROUND(
        COUNT(*) FILTER (WHERE estado = 'cancelada')::NUMERIC /
        NULLIF(COUNT(*), 0) * 100, 2
    ) AS tasa_cancelacion_pct,
    ROUND(
        COUNT(*) FILTER (WHERE estado = 'atendida')::NUMERIC /
        NULLIF(COUNT(*) FILTER (WHERE estado IN ('atendida','cancelada','no_presentado')), 0) * 100, 2
    ) AS tasa_atencion_pct,
    ROUND(AVG(duracion_real_min), 2) AS duracion_media_min,
    ROUND(AVG(desviacion_duracion_min), 2) AS desviacion_duracion_media,
    COUNT(*) AS total_citas,
    COUNT(*) FILTER (WHERE estado = 'atendida') AS total_atendidas,
    MAX(fecha_carga) AS ultima_carga
FROM fact_citas;

CREATE OR REPLACE VIEW v_carga_medico AS
SELECT
    dm.codigo_medico,
    dm.nombre AS medico,
    de.nombre AS especialidad,
    COUNT(*) AS total_citas,
    COUNT(*) FILTER (WHERE fc.estado = 'atendida') AS citas_atendidas,
    ROUND(AVG(fc.tiempo_espera_min), 2) AS espera_media,
    ROUND(AVG(fc.duracion_real_min), 2) AS duracion_media,
    -- % utilización: tiempo atendiendo / capacidad teórica diaria (8h = 480 min) por días trabajados.
    ROUND(
        SUM(fc.duracion_real_min) / NULLIF(480 * COUNT(DISTINCT fc.fecha_cita), 0) * 100, 2
    ) AS utilizacion_pct
FROM fact_citas fc
JOIN dim_medico dm ON fc.medico_id = dm.medico_id
JOIN dim_especialidad de ON dm.especialidad_id = de.especialidad_id
WHERE fc.estado = 'atendida'
GROUP BY dm.codigo_medico, dm.nombre, de.nombre
ORDER BY total_citas DESC;

-- Vista nueva PEC3: ranking de espera por especialidad
CREATE OR REPLACE VIEW v_ranking_espera_especialidad AS
SELECT
    de.codigo,
    de.nombre AS especialidad,
    COUNT(*) AS total_atendidas,
    ROUND(AVG(fc.tiempo_espera_min), 2) AS espera_media,
    ROUND(MAX(fc.tiempo_espera_min), 2) AS espera_maxima,
    ROUND(MIN(fc.tiempo_espera_min), 2) AS espera_minima,
    ROUND(
        COUNT(*) FILTER (WHERE fc.tiempo_espera_min > 15)::NUMERIC /
        NULLIF(COUNT(*), 0) * 100, 2
    ) AS pct_retrasadas
FROM fact_citas fc
JOIN dim_especialidad de ON fc.especialidad_id = de.especialidad_id
WHERE fc.estado = 'atendida'
GROUP BY de.codigo, de.nombre
ORDER BY espera_media DESC;

-- Vista nueva PEC3: tendencia mensual
CREATE OR REPLACE VIEW v_tendencia_mensual AS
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
GROUP BY dt.anio, dt.mes, dt.nombre_mes
ORDER BY dt.anio, dt.mes;
