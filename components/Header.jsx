/**
 * Header: barra superior con los filtros globales del dashboard
 * (rango de fechas, especialidad, médico, sala) y el acceso al
 * modal de configuración de umbrales del semáforo.
 *
 * Los filtros se persisten en el store de Zustand (no en URL) porque
 * en este TFG no es necesario compartir vistas filtradas vía link.
 * Si en el futuro se quisiera, sería trivial sincronizar el store
 * con searchParams en el AppRouter.
 *
 * El cambio de cualquier filtro provoca, gracias a React Query y a
 * que la queryKey de cada endpoint incluye la querystring completa,
 * la invalidación automática de las cachés y el refetch.
 */
'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useFiltersStore } from '@/lib/store';
import { Calendar, Filter, RefreshCw, Stethoscope, Building2, SlidersHorizontal } from 'lucide-react';
import { UmbralesConfig } from './UmbralesConfig';

export function Header() {
  const fechaInicio = useFiltersStore((s) => s.fechaInicio);
  const fechaFin = useFiltersStore((s) => s.fechaFin);
  const especialidad = useFiltersStore((s) => s.especialidad);
  const medico = useFiltersStore((s) => s.medico);
  const sala = useFiltersStore((s) => s.sala);
  const setFiltro = useFiltersStore((s) => s.setFiltro);
  const reset = useFiltersStore((s) => s.reset);

  const [umbralesOpen, setUmbralesOpen] = useState(false);

  // Carga de listas para los selects. Se cachean 5 min porque son datos maestros.
  const { data: medicos } = useQuery({
    queryKey: ['medicos'],
    queryFn: () => fetch('/api/medicos').then((r) => r.json()),
    staleTime: 5 * 60 * 1000,
  });

  const { data: salas } = useQuery({
    queryKey: ['salas'],
    queryFn: () => fetch('/api/salas').then((r) => r.json()),
    staleTime: 5 * 60 * 1000,
  });

  // Si la especialidad cambia, filtramos los médicos disponibles para mantener
  // coherencia: no tiene sentido mostrar un médico de cardiología si el filtro
  // de especialidad es pediatría.
  const medicosFiltrados = (medicos || []).filter(
    (m) => !especialidad || m.especialidad_codigo === especialidad,
  );

  return (
    <>
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">
              Plataforma de análisis sanitario
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Citas médicas · Tiempos de espera · Optimización de recursos
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Rango de fechas */}
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              <Calendar className="w-4 h-4 text-slate-400" />
              <input
                type="date"
                value={fechaInicio}
                onChange={(e) => setFiltro('fechaInicio', e.target.value)}
                className="text-sm bg-transparent outline-none"
                aria-label="Fecha inicio"
              />
              <span className="text-slate-400">→</span>
              <input
                type="date"
                value={fechaFin}
                onChange={(e) => setFiltro('fechaFin', e.target.value)}
                className="text-sm bg-transparent outline-none"
                aria-label="Fecha fin"
              />
            </div>

            {/* Especialidad */}
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              <Filter className="w-4 h-4 text-slate-400" />
              <select
                value={especialidad}
                onChange={(e) => {
                  // Al cambiar de especialidad, limpiamos el médico para evitar
                  // combinaciones inválidas (médico de otra especialidad).
                  setFiltro('especialidad', e.target.value);
                  if (medico) setFiltro('medico', '');
                }}
                className="text-sm bg-transparent outline-none"
                aria-label="Especialidad"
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

            {/* Médico */}
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              <Stethoscope className="w-4 h-4 text-slate-400" />
              <select
                value={medico}
                onChange={(e) => setFiltro('medico', e.target.value)}
                className="text-sm bg-transparent outline-none max-w-[200px]"
                aria-label="Médico"
              >
                <option value="">Todos los médicos</option>
                {medicosFiltrados.map((m) => (
                  <option key={m.codigo_medico} value={m.codigo_medico}>
                    {m.codigo_medico} — {m.nombre}
                  </option>
                ))}
              </select>
            </div>

            {/* Sala */}
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              <Building2 className="w-4 h-4 text-slate-400" />
              <select
                value={sala}
                onChange={(e) => setFiltro('sala', e.target.value)}
                className="text-sm bg-transparent outline-none"
                aria-label="Sala"
              >
                <option value="">Todas las salas</option>
                {(salas || []).map((s) => (
                  <option key={s.codigo_sala} value={s.codigo_sala}>
                    {s.codigo_sala} — {s.nombre}
                  </option>
                ))}
              </select>
            </div>

            {/* Configurar umbrales */}
            <button
              onClick={() => setUmbralesOpen(true)}
              className="flex items-center gap-2 px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg border border-slate-200"
              title="Configurar umbrales de los semáforos"
            >
              <SlidersHorizontal className="w-4 h-4" />
              Umbrales
            </button>

            {/* Reset */}
            <button
              onClick={reset}
              className="flex items-center gap-2 px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
              title="Restablecer filtros"
              aria-label="Restablecer filtros"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <UmbralesConfig open={umbralesOpen} onClose={() => setUmbralesOpen(false)} />
    </>
  );
}
