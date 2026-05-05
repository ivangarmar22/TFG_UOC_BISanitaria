/**
 * Página: Panel de calidad de datos (ruta /dashboard/calidad)
 * ---------------------------------------------------------------
 * Refleja el estado del datamart según las cuatro métricas que el
 * pipeline ETL evalúa al final de cada carga:
 *
 *   - Completitud  → % campos clave no nulos
 *   - Consistencia → reglas de coherencia (hora_atencion ≥ hora_citada…)
 *   - Unicidad     → ausencia de duplicados en dimensiones
 *   - Frescura     → horas desde la última carga
 *
 * El panel se alimenta de data_quality_log (vía /api/calidad), que
 * guarda histórico de evaluaciones; el endpoint devuelve solo la
 * última de cada métrica usando DISTINCT ON.
 *
 * Esta vista, originalmente prevista para PEC4 según el plan, se
 * adelantó a PEC3 por considerarse parte natural del datamart.
 */
'use client';

import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/Card';
import { CheckCircle2, AlertTriangle, XCircle, Database } from 'lucide-react';
import { fmtDec } from '@/lib/format';

const STATUS_ICONS = {
  ok: { icon: CheckCircle2, color: 'text-emerald-500', bg: 'bg-emerald-50', label: 'Correcto' },
  warning: { icon: AlertTriangle, color: 'text-amber-500', bg: 'bg-amber-50', label: 'Atención' },
  critical: { icon: XCircle, color: 'text-red-500', bg: 'bg-red-50', label: 'Crítico' },
};

const METRICA_DESCRIPCION = {
  completitud: 'Porcentaje de campos clave no nulos en registros relevantes',
  consistencia: 'Coherencia entre campos relacionados (ej. hora_atencion ≥ hora_citada)',
  unicidad: 'Porcentaje de registros únicos sin duplicados',
  frescura: 'Antigüedad desde la última carga al datamart',
};

// Convierte horas en una expresión legible: "12 min", "3,5 h", "2,3 días".
function formatFrescura(valor) {
  const horas = parseFloat(valor) || 0;
  if (horas < 1) return `${Math.round(horas * 60)} min`;
  if (horas < 24) return `${fmtDec(horas, 1)} h`;
  return `${fmtDec(horas / 24, 1)} días`;
}

export default function CalidadDatos() {
  const { data, isLoading } = useQuery({
    queryKey: ['calidad'],
    queryFn: () => fetch('/api/calidad').then(r => r.json()),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Panel de calidad de datos</h1>
        <p className="text-sm text-slate-500 mt-1">
          Monitorización del estado del datamart según métricas de gobernanza de datos
        </p>
      </div>

      {isLoading && <div className="text-slate-400">Cargando métricas...</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(data || []).map((row) => {
          const cfg = STATUS_ICONS[row.estado] || STATUS_ICONS.ok;
          const Icon = cfg.icon;
          const unidad = row.metrica === 'frescura' ? 'h' : '%';

          return (
            <div key={`${row.tabla}-${row.metrica}`} className={`p-5 rounded-xl border ${cfg.bg} border-slate-200`}>
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-slate-400" />
                    <span className="text-xs font-mono text-slate-500">{row.tabla}</span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-800 mt-1 capitalize">
                    {row.metrica}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {METRICA_DESCRIPCION[row.metrica]}
                  </p>
                </div>
                <Icon className={`w-6 h-6 ${cfg.color}`} />
              </div>

              <div className="flex items-baseline gap-1 mb-3">
                <span className="text-3xl font-bold text-slate-800">
                  {row.valor === null || row.valor === undefined
                    ? '—'
                    : row.metrica === 'frescura'
                    ? formatFrescura(row.valor)
                    : fmtDec(row.valor, 2)}
                </span>
                {row.metrica !== 'frescura' && row.valor !== null && row.valor !== undefined && (
                  <span className="text-sm text-slate-500">{unidad}</span>
                )}
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Umbral: {fmtDec(row.umbral_alerta, 2)} {unidad}</span>
                <span className={`px-2 py-1 rounded font-medium ${cfg.bg} ${cfg.color}`}>
                  {cfg.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <Card titulo="Sobre las métricas de calidad">
        <div className="space-y-3 text-sm text-slate-600">
          <div>
            <strong className="text-slate-800">Completitud:</strong> mide el porcentaje de registros con todos los campos clave informados.
            Un valor por debajo del umbral indica datos incompletos que pueden afectar el análisis.
          </div>
          <div>
            <strong className="text-slate-800">Consistencia:</strong> verifica reglas de coherencia entre campos.
            Por ejemplo, que la hora de atención sea posterior o igual a la hora citada.
          </div>
          <div>
            <strong className="text-slate-800">Unicidad:</strong> garantiza que no existen registros duplicados en las dimensiones.
            Es crítico que un paciente o médico tenga un único identificador.
          </div>
          <div>
            <strong className="text-slate-800">Frescura:</strong> indica cuántas horas han pasado desde la última carga.
            Datos antiguos pueden no reflejar la situación actual del centro.
          </div>
        </div>
      </Card>
    </div>
  );
}
