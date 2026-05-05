import { create } from 'zustand';

const DEFAULT_FILTERS = {
  fechaInicio: '2024-01-01',
  fechaFin: '2025-12-31',
  especialidad: '',
  medico: '',
  sala: '',
};

export const useFiltersStore = create((set) => ({
  ...DEFAULT_FILTERS,
  setFiltro: (key, value) => set({ [key]: value }),
  reset: () => set(DEFAULT_FILTERS),
}));

// Hook que devuelve solo los valores de filtros (sin las funciones).
// Útil para construir querystrings sin riesgo de iterar sobre métodos.
export function useFilterValues() {
  return useFiltersStore((s) => ({
    fechaInicio: s.fechaInicio,
    fechaFin: s.fechaFin,
    especialidad: s.especialidad,
    medico: s.medico,
    sala: s.sala,
  }));
}

// Construye el querystring para las llamadas a la API a partir de los filtros.
export function buildQueryString(filterValues) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filterValues)) {
    if (value !== null && value !== undefined && value !== '') {
      params.set(key, String(value));
    }
  }
  return params.toString();
}
