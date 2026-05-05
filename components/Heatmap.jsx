/**
 * Heatmap: mapa de calor de carga de citas por día y hora.
 *
 * No usamos una librería externa porque la cuadrícula es pequeña
 * (6 días × 12 horas = 72 celdas) y CSS Grid resuelve el layout sin
 * necesidad de SVG. Las celdas son divs con color de fondo, lo que
 * permite hover y tooltips nativos sin sobrecargar el bundle.
 *
 * El gradiente azul se calcula en `getColor()` a partir del ratio
 * value/max: 5 niveles más el slate-50 para celdas vacías.
 */
'use client';

import { Fragment } from 'react';
import { fmtInt, fmtNum } from '@/lib/format';

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

// Horas del centro: mañana 8-14, tarde 15-19. La última franja de la
// mañana cae en 14:00; aunque ya es hora de cierre, aún recibe citas
// y debe aparecer en el heatmap.
const HORAS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];

// Devuelve la clase Tailwind correspondiente al ratio value/max.
// Mantenemos el escalonado en 5 tramos discretos en lugar de un
// gradiente continuo porque facilita la lectura del mapa: el ojo
// distingue 5 niveles mejor que 100 tonos casi idénticos.
function getColor(value, max) {
  if (!value || value === 0 || !max) return 'bg-slate-50';
  const ratio = value / max;
  if (ratio < 0.2) return 'bg-blue-100';
  if (ratio < 0.4) return 'bg-blue-200';
  if (ratio < 0.6) return 'bg-blue-300';
  if (ratio < 0.8) return 'bg-blue-400';
  return 'bg-blue-500';
}

export function Heatmap({ data }) {
  if (!data || data.length === 0) {
    return <div className="text-center text-slate-400 py-10">Sin datos</div>;
  }

  // Pre-indexamos en un mapa {dia_semana_hora -> row} para acceder
  // en O(1) durante el render de cada celda. Sin esto, cada celda
  // haría un .find() sobre 72 elementos: tolerable, pero la
  // pre-indexación deja el render explícito y rápido.
  const lookup = {};
  for (const row of data) {
    const key = `${row.dia_semana}_${row.hora}`;
    lookup[key] = row;
  }

  // El máximo se usa como referencia para el gradiente. Si no hay
  // datos, max queda en 0 y todas las celdas saldrán en gris claro.
  const totals = data.map(r => Number(r.total_citas) || 0);
  const max = totals.length > 0 ? Math.max(...totals) : 0;

  return (
    <div className="overflow-x-auto">
      <div className="inline-block min-w-full">
        <div
          className="grid"
          style={{ gridTemplateColumns: `100px repeat(${HORAS.length}, minmax(50px, 1fr))` }}
        >
          <div></div>
          {HORAS.map((h) => (
            <div key={`h-${h}`} className="text-xs text-slate-500 text-center pb-2">
              {h}h
            </div>
          ))}

          {DIAS.map((dia, idx) => (
            <Fragment key={`row-${idx}`}>
              <div className="text-sm font-medium text-slate-700 py-2 pr-3 text-right">
                {dia}
              </div>
              {HORAS.map((h) => {
                const row = lookup[`${idx + 1}_${h}`];
                const value = row ? Number(row.total_citas) || 0 : 0;
                const espera = row ? Number(row.espera_media) || 0 : 0;
                return (
                  <div
                    key={`cell-${idx}-${h}`}
                    className={`${getColor(value, max)} m-0.5 rounded text-center py-2 text-xs font-medium hover:ring-2 hover:ring-blue-400 cursor-pointer transition-all`}
                    title={`${dia} ${h}:00 — ${fmtInt(value)} citas, espera ${fmtNum(espera, 1)} min`}
                  >
                    {value > 0 ? fmtInt(value) : ''}
                  </div>
                );
              })}
            </Fragment>
          ))}
        </div>

        <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
          <span>Menos carga</span>
          <div className="flex gap-0.5">
            {['bg-slate-50', 'bg-blue-100', 'bg-blue-200', 'bg-blue-300', 'bg-blue-400', 'bg-blue-500'].map((c) => (
              <div key={c} className={`w-5 h-3 ${c} rounded`} />
            ))}
          </div>
          <span>Más carga</span>
        </div>
      </div>
    </div>
  );
}
