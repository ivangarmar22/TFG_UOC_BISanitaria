'use client';

import { useFiltersStore } from '@/lib/store';
import { Calendar, Filter, RefreshCw } from 'lucide-react';

export function Header() {
  const fechaInicio = useFiltersStore((s) => s.fechaInicio);
  const fechaFin = useFiltersStore((s) => s.fechaFin);
  const especialidad = useFiltersStore((s) => s.especialidad);
  const setFiltro = useFiltersStore((s) => s.setFiltro);
  const reset = useFiltersStore((s) => s.reset);

  return (
    <header className="bg-white border-b border-slate-200 px-6 py-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">
            Plataforma de análisis sanitario
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Citas médicas · Tiempos de espera · Optimización de recursos
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            <Calendar className="w-4 h-4 text-slate-400" />
            <input
              type="date"
              value={fechaInicio}
              onChange={(e) => setFiltro('fechaInicio', e.target.value)}
              className="text-sm bg-transparent outline-none"
            />
            <span className="text-slate-400">→</span>
            <input
              type="date"
              value={fechaFin}
              onChange={(e) => setFiltro('fechaFin', e.target.value)}
              className="text-sm bg-transparent outline-none"
            />
          </div>

          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={especialidad}
              onChange={(e) => setFiltro('especialidad', e.target.value)}
              className="text-sm bg-transparent outline-none"
            >
              <option value="">Todas las especialidades</option>
              <option value="MF">Medicina Familiar</option>
              <option value="PED">Pediatría</option>
              <option value="TRA">Traumatología</option>
              <option value="DER">Dermatología</option>
              <option value="CAR">Cardiología</option>
              <option value="GIN">Ginecología</option>
              <option value="OFT">Oftalmología</option>
              <option value="ORL">Otorrinolaringología</option>
              <option value="NEU">Neurología</option>
              <option value="URO">Urología</option>
              <option value="END">Endocrinología</option>
              <option value="REU">Reumatología</option>
            </select>
          </div>

          <button
            onClick={reset}
            className="flex items-center gap-2 px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
            title="Restablecer filtros"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
