# TFG · Plataforma BI Sanitaria

Plataforma de Business Intelligence para análisis de citas, tiempos de espera y optimización de recursos en un entorno sanitario.

**Autor:** Iván García Martín
**Trabajo Final de Grado** · Grado en Ingeniería Informática · UOC
**Tutor:** Humberto Andrés Sanz
**Versión:** PEC3 (10/05/2026)

---

## Estructura del proyecto

```
tfg-bi-sanitaria/
├── sql/                    Schema DDL del datamart PostgreSQL
│   └── 01_create_schema.sql
├── generator/              Generador de datos sintéticos
│   └── generate-data.js
├── etl/                    Pipeline ETL (Extract-Transform-Load)
│   └── load-data.js
├── app/                    Aplicación Next.js 14
│   ├── api/                Endpoints REST (API Routes)
│   ├── dashboard/          Páginas del dashboard
│   ├── layout.js
│   └── page.jsx            Página principal (resumen ejecutivo)
├── components/             Componentes React reutilizables
├── lib/                    Utilidades (BD, filtros, store)
├── docker-compose.yml      Infraestructura PostgreSQL + pgAdmin
└── package.json
```

---

## Instalación y ejecución

### Requisitos previos

- Node.js 18 o superior
- Docker y Docker Compose
- 4 GB de RAM disponibles

### Pasos

**1. Levantar la infraestructura (PostgreSQL + pgAdmin)**

```bash
docker-compose up -d
```

Espera ~10 segundos a que PostgreSQL esté listo.

**2. Instalar dependencias**

```bash
npm install
```

**3. Generar datos sintéticos**

```bash
npm run generate-data
```

Esto crea ~55.000 registros en `data/*.csv` con patrones realistas y seed fijo (42).

**4. Ejecutar pipeline ETL**

```bash
npm run etl
```

Carga los CSVs al datamart y evalúa la calidad de datos.

**5. Lanzar el dashboard**

```bash
npm run dev
```

Accede a [http://localhost:3000](http://localhost:3000)

---

## Tecnologías

| Capa | Tecnología |
|------|-----------|
| Frontend | Next.js 14 (App Router) + TailwindCSS |
| Visualizaciones | Recharts |
| Estado | Zustand (con persist) + TanStack Query |
| API | Next.js API Routes (REST) |
| Validación | Zod |
| Base de datos | PostgreSQL 15 |
| ETL | Node.js + csv-parse + pg |
| Contenedores | Docker + Docker Compose |

> **Nota sobre el stack**: la PEC1 contemplaba inicialmente *ApexCharts*
> y *Pandas* para el ETL. Tras la fase de diseño se optó por mantener
> *Recharts* (cubre todas las visualizaciones requeridas) y por
> implementar el ETL en Node.js (mismo runtime que el resto del
> proyecto, evita una dependencia con Python). *FastAPI + scikit-learn*
> queda reservado para la PEC4 (modelos de Machine Learning).

---

## Páginas del dashboard

- **/** — Resumen ejecutivo con 7 KPI cards, semáforos con **umbrales
  configurables** (modal accesible desde el botón «Umbrales»),
  tendencia mensual y top 5 especialidades por espera.
- **/dashboard/espera** — Análisis de tiempos de espera con mapa de
  calor (día × hora), ranking por especialidad y tabla detalle.
- **/dashboard/recursos** — Carga total por especialidad y top 20
  médicos con utilización codificada por color.
- **/dashboard/tendencias** — Evolución mensual: volumen de citas,
  espera media y tasa de cancelación.
- **/dashboard/calidad** — Panel de las 4 métricas del datamart
  (completitud, consistencia, unicidad, frescura).

### Filtros globales

La cabecera permite filtrar todo el dashboard por **rango de fechas**,
**especialidad**, **médico** y **sala**. Los filtros se persisten en
el store de Zustand y al cambiarlos React Query invalida y refetcha
automáticamente las queries afectadas. Al cambiar de especialidad,
el dropdown de médicos se filtra para mostrar solo los relevantes.

---

## API Endpoints

| Endpoint | Descripción |
|----------|-------------|
| `GET /api/kpis` | KPIs ejecutivos (espera media/máxima, tasas de cancelación y atención, duración media, totales) |
| `GET /api/heatmap` | Carga horaria por día de la semana (citas atendidas) |
| `GET /api/ranking-espera` | Ranking de especialidades por espera media |
| `GET /api/tendencia` | Evolución mensual de citas, espera y cancelación |
| `GET /api/carga-medico` | Top 50 profesionales por carga + utilización |
| `GET /api/calidad` | Última evaluación de cada métrica del datamart |
| `GET /api/medicos` | Catálogo de médicos activos (alimenta el filtro) |
| `GET /api/salas` | Catálogo de salas activas (alimenta el filtro) |

Los endpoints con datos de fact_citas aceptan los parámetros opcionales
`fechaInicio`, `fechaFin`, `especialidad`, `medico` y `sala`. El filtrado
es validado con Zod en `lib/filters.js` y aplicado mediante consultas
parametrizadas (sin riesgo de inyección SQL).

---

## Modelo dimensional

Esquema en estrella siguiendo la metodología de Kimball:

- **fact_citas** (tabla de hechos): una fila por cita médica
- **dim_tiempo**: fecha + franja horaria (mañana/tarde)
- **dim_especialidad**: 12 especialidades médicas
- **dim_medico**: profesionales sanitarios (anonimizados)
- **dim_paciente**: pacientes (anonimizados, rango de edad)
- **dim_sala**: consultas y gabinetes

Tablas adicionales: `etl_log`, `data_quality_log`. Vistas analíticas predefinidas: 6.

---

## Licencia

Esta obra está sujeta a una licencia de Reconocimiento-NoComercial-SinObraDerivada 3.0 España de Creative Commons.
