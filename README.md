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
| Visualizaciones | Recharts + ApexCharts |
| Estado | Zustand + React Query |
| API | Next.js API Routes (REST) |
| Validación | Zod |
| Base de datos | PostgreSQL 15 |
| ETL | Node.js + csv-parse + pg |
| Contenedores | Docker + Docker Compose |

---

## Páginas del dashboard

- **/** — Resumen ejecutivo con KPIs y semáforos
- **/dashboard/espera** — Análisis de tiempos de espera (heatmap, ranking)
- **/dashboard/recursos** — Carga por médico y especialidad
- **/dashboard/tendencias** — Evolución mensual de indicadores
- **/dashboard/calidad** — Panel de calidad de datos

---

## API Endpoints

| Endpoint | Descripción |
|----------|-------------|
| `GET /api/kpis` | KPIs ejecutivos (espera media, cancelación, atención) |
| `GET /api/heatmap` | Carga horaria por día de la semana |
| `GET /api/ranking-espera` | Ranking de espera por especialidad |
| `GET /api/tendencia` | Evolución mensual de indicadores |
| `GET /api/carga-medico` | Top 50 médicos por carga |
| `GET /api/calidad` | Métricas de calidad del datamart |

Todos los endpoints aceptan los parámetros: `fechaInicio`, `fechaFin`, `especialidad`, `medico`.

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
