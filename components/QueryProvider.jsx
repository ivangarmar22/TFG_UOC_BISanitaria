/**
 * QueryProvider: monta el cliente de TanStack Query (React Query)
 * para todo el árbol del dashboard.
 *
 * Decisiones de configuración:
 *  - `useState(() => new QueryClient(...))` garantiza que el cliente
 *    se cree una sola vez por instancia del componente; si lo
 *    creáramos en el cuerpo del render, cada re-render generaría un
 *    cliente nuevo y se perdería el cache.
 *  - `staleTime: 60s`: los KPIs/heatmap no cambian segundo a segundo;
 *    60 segundos reducen llamadas redundantes al backend cuando el
 *    usuario navega entre páginas con los mismos filtros.
 *  - `refetchOnWindowFocus: false`: en BI no es deseable que la pestaña
 *    re-pida datos cada vez que el usuario vuelve al navegador (puede
 *    haber tenido el dashboard horas en segundo plano).
 */
'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

export function QueryProvider({ children }) {
  const [client] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        refetchOnWindowFocus: false,
      },
    },
  }));

  return (
    <QueryClientProvider client={client}>
      {children}
    </QueryClientProvider>
  );
}
