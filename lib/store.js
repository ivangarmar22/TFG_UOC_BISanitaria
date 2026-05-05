import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

// =============================================================
// FILTROS GLOBALES
// =============================================================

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

// =============================================================
// UMBRALES CONFIGURABLES (semáforos del resumen ejecutivo)
// Persistidos en localStorage para que el usuario no pierda su configuración
// entre sesiones. Cumple el objetivo O4 «umbrales configurables».
// =============================================================

export const DEFAULT_UMBRALES = {
  esperaOk: 15,            // espera media (min) <= ok          → verde
  esperaWarning: 30,       // espera media (min) <= warning     → ámbar; > → rojo
  cancelacionOk: 10,       // tasa cancelación (%) <= ok        → verde
  cancelacionWarning: 20,  // tasa cancelación (%) <= warning   → ámbar; > → rojo
  atencionOk: 90,          // tasa atención (%) >= ok           → verde
  atencionWarning: 80,     // tasa atención (%) >= warning      → ámbar; < → rojo
};

export const useUmbralesStore = create(
  persist(
    (set) => ({
      ...DEFAULT_UMBRALES,
      setUmbral: (key, value) => {
        const n = Number(value);
        set({ [key]: Number.isFinite(n) ? n : DEFAULT_UMBRALES[key] });
      },
      reset: () => set(DEFAULT_UMBRALES),
    }),
    {
      name: 'tfg-bi-umbrales',
      storage: createJSONStorage(() => (typeof window !== 'undefined' ? window.localStorage : undefined)),
    },
  ),
);
