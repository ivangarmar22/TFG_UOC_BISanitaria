/**
 * Página: Análisis de recursos (ruta /dashboard/recursos)
 * ---------------------------------------------------------------
 * Vista para detectar desigualdades en la carga de trabajo:
 *   - Distribución de citas por especialidad y nº de profesionales
 *   - Top 20 médicos por carga, con color según utilización
 *
 * El cálculo de utilización_pct se hace en el backend
 * (/api/carga-medico): tiempo atendiendo / capacidad teórica.
 * Aquí solo lo visualizamos con la escala de color adecuada.
 */
'use client';

import { useQuery } from '@tanstack/react-query';
import { useFilterValues, buildQueryString } from '@/lib/store';
import { Card } from '@/components/Card';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Legend, Cell,
} from 'recharts';
import { fmtInt, fmtNum, axisTick, tooltipNum } from '@/lib/format';

// Umbrales calibrados para el dataset sintético: la mediana real es
// ~10% y el máximo ~20%. En un escenario con jornadas completas estos
// valores serían más altos, pero la escala se mantiene coherente:
// gris → infrautilizado, verde → óptimo, ámbar → alto, rojo →
// sobrecargado. La interpretación importa más que el valor absoluto.
function colorUtilizacion(pct) {
  const v = Number(pct) || 0;
  if (v < 8) return '#94a3b8';   // gris   — infrautilizado
  if (v <= 14) return '#10b981'; // verde  — óptimo
  if (v <= 18) return '#f59e0b'; // ámbar  — alta
  return '#ef4444';              // rojo   — sobrecargado
}

export default function AnalisisRecursos() {
  const filters = useFilterValues();
  const queryString = buildQueryString(filters);

  const { data: cargaMedicos } = useQuery({
    queryKey: ['carga-medico', queryString],
    queryFn: () => fetch(`/api/carga-medico?${queryString}`).then((r) => r.json()),
  });

  // Agrupamos en cliente la carga por médico para obtener el total
  // por especialidad (citas + nº de profesionales). Se hace aquí
  // porque ya disponemos del Top 50 y evitamos otra llamada al
  // backend; si el dataset creciera mucho, conviene mover este
  // agregado a una vista o endpoint propio.
  const porEspecialidad = (cargaMedicos || []).reduce((acc, m) => {
    if (!acc[m.especialidad]) {
      acc[m.especialidad] = { especialidad: m.especialidad, citas: 0, medicos: 0 };
    }
    acc[m.especialidad].citas += Number(m.total_citas) || 0;
    acc[m.especialidad].medicos += 1;
    return acc;
  }, {});
  const dataEsp = Object.values(porEspecialidad).sort((a, b) => b.citas - a.citas);

  const top20 = (cargaMedicos || []).slice(0, 20);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Análisis de recursos</h1>
        <p className="text-sm text-slate-500 mt-1">
          Carga de trabajo por profesional y especialidad. Identificación de desigualdades.
        </p>
      </div>

      <Card titulo="Carga total por especialidad" descripcion="Distribución de citas atendidas">
        {dataEsp.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={dataEsp}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="especialidad"
                stroke="#64748b"
                fontSize={10}
                angle={-30}
                textAnchor="end"
                height={80}
              />
              <YAxis stroke="#64748b" fontSize={11} tickFormatter={axisTick} />
              <Tooltip formatter={tooltipNum} />
              <Legend />
              <Bar dataKey="citas" fill="#2E5E8E" name="Citas atendidas" radius={[4, 4, 0, 0]} />
              <Bar dataKey="medicos" fill="#E8A848" name="Nº médicos" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="text-center text-slate-400 py-10">Cargando...</div>
        )}
      </Card>

      <Card
        titulo="Top 20 médicos por carga"
        descripcion="Profesionales con mayor número de citas atendidas. Color según utilización: gris < 8% (infrautilizado), verde 8-14% (óptimo), ámbar 14-18% (alto), rojo > 18% (sobrecarga). Los porcentajes son bajos por la limitada cobertura horaria del centro modelado."
      >
        {top20.length > 0 ? (
          <ResponsiveContainer width="100%" height={500}>
            <BarChart data={top20} layout="vertical" margin={{ left: 50 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" stroke="#64748b" fontSize={11} tickFormatter={axisTick} />
              <YAxis
                type="category"
                dataKey="codigo_medico"
                stroke="#64748b"
                fontSize={10}
                width={90}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const d = payload[0].payload;
                  return (
                    <div className="bg-white p-3 border border-slate-200 rounded shadow text-sm">
                      <p className="font-semibold">{d.medico}</p>
                      <p className="text-xs text-slate-500">{d.especialidad}</p>
                      <p className="mt-2">
                        Citas: {fmtInt(d.total_citas)}
                      </p>
                      <p>Espera media: {fmtNum(d.espera_media, 1)} min</p>
                      <p>Utilización: {fmtNum(d.utilizacion_pct, 2)} %</p>
                    </div>
                  );
                }}
              />
              <Bar dataKey="utilizacion_pct" radius={[0, 4, 4, 0]} name="Utilización (%)">
                {top20.map((entry, idx) => (
                  <Cell key={`cell-${idx}`} fill={colorUtilizacion(entry.utilizacion_pct)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="text-center text-slate-400 py-10">Cargando...</div>
        )}
      </Card>
    </div>
  );
}
