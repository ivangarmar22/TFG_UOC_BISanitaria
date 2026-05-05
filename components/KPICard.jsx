/**
 * KPICard: tarjeta de indicador con semáforo opcional.
 *
 * Acepta `valor` como número o como string ya formateado. Si llega
 * un número, lo formatea con fmtAuto() (es-ES); si llega un string,
 * se renderiza tal cual. Esto permite que las páginas pasen valores
 * pre-formateados con fmtInt/fmtDec/fmtNum sin necesidad de un
 * segundo procesamiento aquí.
 *
 * El estado del semáforo (`status`) lo decide la página padre a
 * partir de los umbrales configurables del store. KPICard solo se
 * encarga de pintar los colores asociados.
 */
'use client';

import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { fmtAuto } from '@/lib/format';

// Mapeo de estado → estilos Tailwind. Centralizar este mapa permite
// cambiar la paleta de un único sitio si en el futuro se añade un
// modo oscuro o un tema corporativo distinto.
const STATUS_CONFIG = {
  ok:       { bg: 'bg-emerald-50',  border: 'border-emerald-200', icon: 'text-emerald-500', label: 'En objetivo' },
  warning:  { bg: 'bg-amber-50',    border: 'border-amber-200',   icon: 'text-amber-500',   label: 'Atención' },
  critical: { bg: 'bg-red-50',      border: 'border-red-200',     icon: 'text-red-500',     label: 'Crítico' },
  neutral:  { bg: 'bg-slate-50',    border: 'border-slate-200',   icon: 'text-slate-400',   label: '' },
};

export function KPICard({ titulo, valor, unidad, descripcion, status = 'neutral', icono: Icon, tendencia }) {
  const cfg = STATUS_CONFIG[status];

  return (
    <div className={`p-5 rounded-xl border ${cfg.bg} ${cfg.border} transition-all hover:shadow-md`}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-slate-600">{titulo}</p>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-3xl font-bold text-slate-800">
              {valor === null || valor === undefined
                ? '—'
                : typeof valor === 'number'
                ? fmtAuto(valor)
                : valor}
            </span>
            {unidad && <span className="text-sm text-slate-500">{unidad}</span>}
          </div>
          {descripcion && (
            <p className="text-xs text-slate-500 mt-2">{descripcion}</p>
          )}
        </div>
        {Icon && (
          <div className={`p-2 rounded-lg ${cfg.bg}`}>
            <Icon className={`w-5 h-5 ${cfg.icon}`} />
          </div>
        )}
      </div>

      {(status !== 'neutral' || tendencia !== undefined) && (
        <div className="mt-3 pt-3 border-t border-slate-200/60 flex items-center justify-between">
          {status !== 'neutral' && (
            <div className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${
                status === 'ok' ? 'bg-emerald-500' : status === 'warning' ? 'bg-amber-500' : 'bg-red-500'
              }`} />
              <span className="text-xs font-medium text-slate-600">{cfg.label}</span>
            </div>
          )}
          {tendencia !== undefined && (
            <div className="flex items-center gap-1 text-xs">
              {tendencia > 0 ? (
                <><TrendingUp className="w-3 h-3 text-red-500" /><span className="text-red-500">+{tendencia}%</span></>
              ) : tendencia < 0 ? (
                <><TrendingDown className="w-3 h-3 text-emerald-500" /><span className="text-emerald-500">{tendencia}%</span></>
              ) : (
                <><Minus className="w-3 h-3 text-slate-400" /><span className="text-slate-400">0%</span></>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
