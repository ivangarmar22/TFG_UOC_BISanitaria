/**
 * Página: Análisis de tiempos de espera (ruta /dashboard/espera)
 * ---------------------------------------------------------------
 * Diagnóstico operativo de la espera de pacientes:
 *   - Mapa de calor de carga horaria (día × hora) para detectar
 *     cuellos de botella y franjas saturadas
 *   - Ranking de especialidades por espera media con código de
 *     color (verde/azul/ámbar/rojo)
 *   - Tabla detalle con todas las métricas por especialidad
 *
 * El umbral de 15 min es el de referencia clínica habitual: por
 * encima se considera que la cita ha sufrido un retraso operativo.
 * Los umbrales de la escala de color están fijos en esta vista
 * (no son los del semáforo del Resumen) porque se trata de un
 * análisis técnico, no de una alerta ejecutiva.
 */
'use client';

import { useQuery } from '@tanstack/react-query';
import { useFilterValues, buildQueryString } from '@/lib/store';
import { Card } from '@/components/Card';
import { Heatmap } from '@/components/Heatmap';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Cell,
} from 'recharts';
import { fmtInt, fmtNum, axisTick } from '@/lib/format';

// Escala discreta de color para barras y celdas de la tabla.
// Cuatro tramos: ≤10 verde, ≤15 azul, ≤20 ámbar, >20 rojo.
function colorPorEspera(min) {
  const v = Number(min) || 0;
  if (v <= 10) return '#10b981';
  if (v <= 15) return '#3b82f6';
  if (v <= 20) return '#f59e0b';
  return '#ef4444';
}

export default function AnalisisEspera() {
  const filters = useFilterValues();
  const queryString = buildQueryString(filters);

  const { data: heatmap } = useQuery({
    queryKey: ['heatmap', queryString],
    queryFn: () => fetch(`/api/heatmap?${queryString}`).then((r) => r.json()),
  });

  const { data: ranking } = useQuery({
    queryKey: ['ranking', queryString],
    queryFn: () => fetch(`/api/ranking-espera?${queryString}`).then((r) => r.json()),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Análisis de tiempos de espera</h1>
        <p className="text-sm text-slate-500 mt-1">
          Distribución horaria, ranking por especialidad e identificación de cuellos de botella
        </p>
      </div>

      <Card
        titulo="Mapa de calor: carga horaria por día de la semana"
        descripcion="Cantidad de citas atendidas por franja horaria (eje horizontal) y día de la semana (eje vertical)"
      >
        <Heatmap data={heatmap || []} />
      </Card>

      <Card
        titulo="Ranking de especialidades por espera media"
        descripcion="Especialidades ordenadas de mayor a menor tiempo de espera. Color rojo = espera crítica (>20 min)"
      >
        {ranking && ranking.length > 0 ? (
          <ResponsiveContainer width="100%" height={400}>
            <BarChart data={ranking} layout="vertical" margin={{ left: 30 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                type="number"
                stroke="#64748b"
                fontSize={11}
                tickFormatter={axisTick}
                label={{
                  value: 'Espera media (minutos)',
                  position: 'insideBottom',
                  offset: -5,
                  fontSize: 11,
                }}
              />
              <YAxis
                type="category"
                dataKey="especialidad"
                stroke="#64748b"
                fontSize={11}
                width={150}
              />
              <Tooltip
                formatter={(value, name) => {
                  if (name === 'espera_media') return [`${fmtNum(value, 1)} min`, 'Espera media'];
                  return [fmtNum(value, 2), name];
                }}
              />
              <Bar dataKey="espera_media" radius={[0, 4, 4, 0]}>
                {ranking.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={colorPorEspera(entry.espera_media)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="text-center text-slate-400 py-10">Cargando...</div>
        )}
      </Card>

      <Card titulo="Detalle por especialidad" descripcion="Tabla completa con todos los indicadores">
        {ranking && ranking.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b border-slate-200">
                  <th className="py-2 px-3 font-medium text-slate-600">Código</th>
                  <th className="py-2 px-3 font-medium text-slate-600">Especialidad</th>
                  <th className="py-2 px-3 font-medium text-slate-600 text-right">Citas atendidas</th>
                  <th className="py-2 px-3 font-medium text-slate-600 text-right">Espera media</th>
                  <th className="py-2 px-3 font-medium text-slate-600 text-right">Espera máxima</th>
                  <th className="py-2 px-3 font-medium text-slate-600 text-right">% retrasadas</th>
                </tr>
              </thead>
              <tbody>
                {ranking.map((row, i) => (
                  <tr key={row.codigo} className={i % 2 === 0 ? 'bg-slate-50/50' : ''}>
                    <td className="py-2 px-3 font-mono text-xs">{row.codigo}</td>
                    <td className="py-2 px-3">{row.especialidad}</td>
                    <td className="py-2 px-3 text-right">
                      {fmtInt(row.total_atendidas)}
                    </td>
                    <td className="py-2 px-3 text-right font-medium">
                      <span style={{ color: colorPorEspera(row.espera_media) }}>
                        {fmtNum(row.espera_media, 1)} min
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right text-slate-600">{fmtNum(row.espera_maxima, 1)} min</td>
                    <td className="py-2 px-3 text-right">{fmtNum(row.pct_retrasadas, 1)} %</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center text-slate-400 py-10">Cargando...</div>
        )}
      </Card>
    </div>
  );
}
