/**
 * UmbralesConfig: modal de configuración de los umbrales que rigen
 * los semáforos del Resumen Ejecutivo (verde/ámbar/rojo).
 *
 * Cumple el objetivo O4 de la PEC1 («semáforos con umbrales
 * configurables»). Los valores se persisten en localStorage a través
 * del store de Zustand (key 'tfg-bi-umbrales'), de modo que el usuario
 * recupera su configuración al recargar la página o reabrir el
 * navegador.
 *
 * Diseño UI: modal sencillo con backdrop, sin dependencias externas
 * (no se ha incorporado headlessui ni radix para mantener pequeño el
 * bundle de la PEC3). Cierre por:
 *   - botón X
 *   - clic en backdrop
 *   - tecla Escape
 */
'use client';

import { useEffect } from 'react';
import { useUmbralesStore } from '@/lib/store';
import { X, RotateCcw, Settings2 } from 'lucide-react';

// Definición declarativa de los 3 KPIs configurables. Mantener la
// configuración en datos (no en JSX) facilita añadir un cuarto KPI:
// basta con extender este array y un par de claves del store.
const CAMPOS = [
  {
    seccion: 'Espera media (min)',
    descripcion: 'Tiempo de espera del paciente desde la hora citada.',
    umbralOk: 'esperaOk',
    umbralWarning: 'esperaWarning',
    sentido: 'menor_es_mejor',
  },
  {
    seccion: 'Tasa de cancelación (%)',
    descripcion: 'Porcentaje de citas canceladas sobre el total.',
    umbralOk: 'cancelacionOk',
    umbralWarning: 'cancelacionWarning',
    sentido: 'menor_es_mejor',
  },
  {
    seccion: 'Tasa de atención (%)',
    descripcion: 'Porcentaje de citas atendidas sobre las gestionadas.',
    umbralOk: 'atencionOk',
    umbralWarning: 'atencionWarning',
    sentido: 'mayor_es_mejor',
  },
];

export function UmbralesConfig({ open, onClose }) {
  const umbrales = useUmbralesStore();
  const setUmbral = useUmbralesStore((s) => s.setUmbral);
  const reset = useUmbralesStore((s) => s.reset);

  // Cerrar con Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="umbrales-titulo"
    >
      <div
        className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Settings2 className="w-5 h-5 text-primary-700" />
            <h2 id="umbrales-titulo" className="text-base font-semibold text-slate-800">
              Configurar umbrales de los semáforos
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-100"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <p className="text-xs text-slate-500">
            Estos umbrales determinan los colores de los KPIs en el resumen ejecutivo. Se
            guardan automáticamente en este navegador.
          </p>

          {CAMPOS.map((campo) => {
            const valorOk = umbrales[campo.umbralOk];
            const valorWarning = umbrales[campo.umbralWarning];
            const verdeTexto =
              campo.sentido === 'menor_es_mejor'
                ? `≤ ${valorOk}`
                : `≥ ${valorOk}`;
            const ambarTexto =
              campo.sentido === 'menor_es_mejor'
                ? `entre ${valorOk} y ${valorWarning}`
                : `entre ${valorWarning} y ${valorOk}`;
            const rojoTexto =
              campo.sentido === 'menor_es_mejor'
                ? `> ${valorWarning}`
                : `< ${valorWarning}`;

            return (
              <div key={campo.umbralOk} className="space-y-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-700">{campo.seccion}</h3>
                  <p className="text-xs text-slate-500">{campo.descripcion}</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs text-slate-600 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" /> Verde si
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      value={valorOk}
                      onChange={(e) => setUmbral(campo.umbralOk, e.target.value)}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs text-slate-600 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-500" /> Ámbar si
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      value={valorWarning}
                      onChange={(e) => setUmbral(campo.umbralWarning, e.target.value)}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </label>
                </div>
                <div className="text-xs text-slate-500 bg-slate-50 rounded-md p-2 space-y-0.5">
                  <p><span className="inline-block w-2 h-2 rounded-full bg-emerald-500 mr-1.5" /> En objetivo: {verdeTexto}</p>
                  <p><span className="inline-block w-2 h-2 rounded-full bg-amber-500 mr-1.5" /> Atención: {ambarTexto}</p>
                  <p><span className="inline-block w-2 h-2 rounded-full bg-red-500 mr-1.5" /> Crítico: {rojoTexto}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={reset}
            className="flex items-center gap-2 px-3 py-2 text-sm text-slate-600 hover:bg-slate-200 rounded-md"
          >
            <RotateCcw className="w-4 h-4" />
            Restablecer valores por defecto
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium bg-primary-700 text-white rounded-md hover:bg-primary-800"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
