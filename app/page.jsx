/**
 * Página: Resumen Ejecutivo (ruta /)
 * ---------------------------------------------------------------
 * Vista de portada del dashboard. Compone:
 *   - 7 KPI cards con semáforos basados en umbrales configurables
 *     (espera, cancelación, atención, total citas, duración, etc.)
 *   - Banner de alerta si la espera media supera el umbral verde
 *   - Gráfico de tendencia mensual (citas atendidas + espera media
 *     en doble eje Y)
 *   - Top 5 de especialidades por espera media
 *
 * Esta página es la que más se beneficia de los umbrales del store:
 * los colores de los KPIs se recalculan en tiempo real cuando el
 * usuario los modifica desde el modal de configuración.
 */
'use client';

import { useQuery } from '@tanstack/react-query';
import { useFilterValues, buildQueryString, useUmbralesStore } from '@/lib/store';
import { KPICard } from '@/components/KPICard';
import { Card } from '@/components/Card';
import { Clock, Calendar, AlertTriangle, CheckCircle2, Users, Activity, XCircle } from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, BarChart, Bar, Legend,
} from 'recharts';
import { fmtInt, fmtDec, fmtNum, fmtMin, axisTick, tooltipNum } from '@/lib/format';

// Funciones de evaluación de KPIs vs umbrales configurables.
// Los umbrales vienen del store (persistido en localStorage), de modo que el
// usuario puede ajustarlos desde el botón "Umbrales" del Header.
function getStatusEspera(min, umbrales) {
  if (min === null || min === undefined || isNaN(Number(min))) return 'neutral';
  const v = Number(min);
  if (v <= umbrales.esperaOk) return 'ok';
  if (v <= umbrales.esperaWarning) return 'warning';
  return 'critical';
}

function getStatusCancelacion(pct, umbrales) {
  if (pct === null || pct === undefined || isNaN(Number(pct))) return 'neutral';
  const v = Number(pct);
  if (v <= umbrales.cancelacionOk) return 'ok';
  if (v <= umbrales.cancelacionWarning) return 'warning';
  return 'critical';
}

function getStatusAtencion(pct, umbrales) {
  if (pct === null || pct === undefined || isNaN(Number(pct))) return 'neutral';
  const v = Number(pct);
  if (v >= umbrales.atencionOk) return 'ok';
  if (v >= umbrales.atencionWarning) return 'warning';
  return 'critical';
}

export default function ResumenEjecutivo() {
  const filters = useFilterValues();
  const queryString = buildQueryString(filters);
  const umbrales = useUmbralesStore();

  const { data: kpis, isLoading: loadingKpis } = useQuery({
    queryKey: ['kpis', queryString],
    queryFn: () => fetch(`/api/kpis?${queryString}`).then((r) => r.json()),
  });

  const { data: tendencia } = useQuery({
    queryKey: ['tendencia', queryString],
    queryFn: () => fetch(`/api/tendencia?${queryString}`).then((r) => r.json()),
  });

  const { data: ranking } = useQuery({
    queryKey: ['ranking', queryString],
    queryFn: () => fetch(`/api/ranking-espera?${queryString}`).then((r) => r.json()),
  });

  if (loadingKpis) {
    return <div className="text-slate-400">Cargando indicadores...</div>;
  }

  const kpi = kpis || {};
  const totalCitas = Number(kpi.total_citas) || 0;
  const noPresentados = Number(kpi.no_presentados) || 0;
  const desviacion = Number(kpi.desviacion_media) || 0;
  // Cuando los filtros no devuelven datos, las agregaciones SQL retornan null.
  // En ese caso queremos mostrar "—" en lugar de un falso 0 con semáforo verde.
  const sinDatos = totalCitas === 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Resumen ejecutivo</h1>
        <p className="text-sm text-slate-500 mt-1">
          Panorama general de la actividad del centro sanitario
        </p>
      </div>

      {sinDatos && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center">
          <p className="text-sm text-slate-600">
            No hay datos para los filtros seleccionados. Prueba a ampliar el rango de fechas
            o cambiar la especialidad.
          </p>
        </div>
      )}

      {!sinDatos && Number(kpi.espera_media) > umbrales.esperaOk && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-amber-900">
              La espera media supera el umbral objetivo
            </p>
            <p className="text-xs text-amber-700 mt-1">
              La espera media actual es de {fmtMin(kpi.espera_media)}, por encima del objetivo de{' '}
              {fmtMin(umbrales.esperaOk)}. Revisa el análisis de espera para identificar las
              especialidades más afectadas.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          titulo="Espera media"
          valor={fmtNum(kpi.espera_media, 1)}
          unidad="min"
          descripcion={`Máxima: ${fmtNum(kpi.espera_maxima, 1)} min`}
          status={getStatusEspera(Number(kpi.espera_media), umbrales)}
          icono={Clock}
        />
        <KPICard
          titulo="Tasa de cancelación"
          valor={fmtNum(kpi.tasa_cancelacion, 2)}
          unidad="%"
          descripcion={`${fmtInt(kpi.canceladas)} citas canceladas`}
          status={getStatusCancelacion(Number(kpi.tasa_cancelacion), umbrales)}
          icono={XCircle}
        />
        <KPICard
          titulo="Tasa de atención"
          valor={fmtNum(kpi.tasa_atencion, 2)}
          unidad="%"
          descripcion={`${fmtInt(kpi.atendidas)} citas atendidas`}
          status={getStatusAtencion(Number(kpi.tasa_atencion), umbrales)}
          icono={CheckCircle2}
        />
        <KPICard
          titulo="Total citas"
          valor={fmtInt(kpi.total_citas)}
          descripcion={`${fmtInt(kpi.no_presentados)} no presentados`}
          icono={Calendar}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KPICard
          titulo="Duración media"
          valor={fmtNum(kpi.duracion_media, 1)}
          unidad="min"
          descripcion={`Desviación: ${desviacion > 0 ? '+' : ''}${fmtDec(desviacion, 2)} min`}
          icono={Activity}
        />
        <KPICard
          titulo="Citas retrasadas"
          valor={fmtInt(kpi.retrasadas)}
          descripcion="Espera > 15 minutos"
          icono={AlertTriangle}
        />
        <KPICard
          titulo="No presentados"
          valor={fmtInt(kpi.no_presentados)}
          descripcion={
            totalCitas > 0
              ? `${fmtDec((noPresentados / totalCitas) * 100, 1)} % del total`
              : '—'
          }
          icono={Users}
        />
      </div>

      <Card
        titulo="Tendencia mensual"
        descripcion="Evolución de citas atendidas y espera media a lo largo del tiempo"
      >
        {tendencia && tendencia.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart
              data={tendencia.map((t) => ({
                periodo: `${t.nombre_mes.slice(0, 3)} ${String(t.anio).slice(2)}`,
                atendidas: Number(t.atendidas) || 0,
                espera: Number(t.espera_media) || 0,
              }))}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="periodo" stroke="#64748b" fontSize={11} />
              <YAxis yAxisId="left" stroke="#64748b" fontSize={11} tickFormatter={axisTick} />
              <YAxis yAxisId="right" orientation="right" stroke="#64748b" fontSize={11} tickFormatter={axisTick} />
              <Tooltip formatter={tooltipNum} />
              <Legend />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="atendidas"
                stroke="#2E5E8E"
                strokeWidth={2}
                name="Citas atendidas"
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="espera"
                stroke="#E8A848"
                strokeWidth={2}
                name="Espera media (min)"
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="text-center text-slate-400 py-10">Cargando...</div>
        )}
      </Card>

      <Card
        titulo="Top 5 especialidades por espera media"
        descripcion="Especialidades que requieren atención prioritaria"
      >
        {ranking && ranking.length > 0 ? (
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={ranking.slice(0, 5)} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" stroke="#64748b" fontSize={11} tickFormatter={axisTick} />
              <YAxis
                type="category"
                dataKey="especialidad"
                stroke="#64748b"
                fontSize={11}
                width={140}
              />
              <Tooltip formatter={tooltipNum} />
              <Bar
                dataKey="espera_media"
                fill="#4A90C4"
                radius={[0, 4, 4, 0]}
                name="Espera media (min)"
              />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="text-center text-slate-400 py-10">Cargando...</div>
        )}
      </Card>
    </div>
  );
}
