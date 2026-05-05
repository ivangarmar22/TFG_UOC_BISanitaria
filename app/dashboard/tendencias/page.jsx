/**
 * Página: Tendencias temporales (ruta /dashboard/tendencias)
 * ---------------------------------------------------------------
 * Tres gráficos de evolución mensual:
 *   1. Volumen de citas (área): total vs. atendidas
 *   2. Espera media (línea)
 *   3. Tasa de cancelación (línea)
 *
 * Los datos vienen ya agregados por mes desde /api/tendencia, por
 * lo que el componente solo se encarga de adaptarlos al formato
 * que esperan los charts (`periodo` corto tipo «Ene 24»).
 */
'use client';

import { useQuery } from '@tanstack/react-query';
import { useFilterValues, buildQueryString } from '@/lib/store';
import { Card } from '@/components/Card';
import {
  LineChart, Line, AreaChart, Area, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, Legend,
} from 'recharts';
import { axisTick, tooltipNum } from '@/lib/format';

export default function Tendencias() {
  const filters = useFilterValues();
  const queryString = buildQueryString(filters);

  const { data } = useQuery({
    queryKey: ['tendencia', queryString],
    queryFn: () => fetch(`/api/tendencia?${queryString}`).then((r) => r.json()),
  });

  // Adaptamos el resultado del endpoint al formato del chart.
  // El periodo «Ene 24» (3 letras + 2 dígitos del año) es lo
  // suficientemente corto para no solapar etiquetas en el eje X
  // aunque haya 24 meses de datos.
  const chartData = (data || []).map((t) => ({
    periodo: `${t.nombre_mes.slice(0, 3)} ${String(t.anio).slice(2)}`,
    total: Number(t.total_citas) || 0,
    atendidas: Number(t.atendidas) || 0,
    espera: Number(t.espera_media) || 0,
    cancelacion: Number(t.tasa_cancelacion) || 0,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Tendencias temporales</h1>
        <p className="text-sm text-slate-500 mt-1">
          Evolución mensual de los principales indicadores
        </p>
      </div>

      <Card titulo="Volumen de citas mensual" descripcion="Total y atendidas por mes">
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="periodo" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} tickFormatter={axisTick} />
              <Tooltip formatter={tooltipNum} />
              <Legend />
              <Area
                type="monotone"
                dataKey="total"
                stroke="#94a3b8"
                fill="#94a3b8"
                fillOpacity={0.3}
                name="Total"
              />
              <Area
                type="monotone"
                dataKey="atendidas"
                stroke="#2E5E8E"
                fill="#2E5E8E"
                fillOpacity={0.5}
                name="Atendidas"
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="text-center text-slate-400 py-10">Cargando...</div>
        )}
      </Card>

      <Card
        titulo="Espera media mensual"
        descripcion="Tiempo medio de espera de los pacientes (minutos)"
      >
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="periodo" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} tickFormatter={axisTick} />
              <Tooltip formatter={tooltipNum} />
              <Line
                type="monotone"
                dataKey="espera"
                stroke="#E8A848"
                strokeWidth={2}
                name="Espera media (min)"
                dot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="text-center text-slate-400 py-10">Cargando...</div>
        )}
      </Card>

      <Card
        titulo="Tasa de cancelación mensual"
        descripcion="Porcentaje de citas canceladas sobre el total"
      >
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="periodo" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} tickFormatter={axisTick} />
              <Tooltip formatter={tooltipNum} />
              <Line
                type="monotone"
                dataKey="cancelacion"
                stroke="#ef4444"
                strokeWidth={2}
                name="Cancelación (%)"
                dot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="text-center text-slate-400 py-10">Cargando...</div>
        )}
      </Card>
    </div>
  );
}
