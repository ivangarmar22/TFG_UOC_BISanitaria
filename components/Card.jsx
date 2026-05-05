/**
 * Card: contenedor visual reutilizable con título y descripción
 * opcionales. Se usa en todas las páginas del dashboard para
 * agrupar gráficos y tablas y dar un aspecto homogéneo.
 *
 * Mantenerlo deliberadamente «tonto» (sin estado ni lógica) facilita
 * que cualquier sección de visualización lo utilice sin acoplamiento.
 */
export function Card({ titulo, descripcion, children, className = '' }) {
  return (
    <div className={`bg-white rounded-xl border border-slate-200 p-5 ${className}`}>
      {(titulo || descripcion) && (
        <div className="mb-4">
          {titulo && <h3 className="text-base font-semibold text-slate-800">{titulo}</h3>}
          {descripcion && <p className="text-xs text-slate-500 mt-0.5">{descripcion}</p>}
        </div>
      )}
      {children}
    </div>
  );
}
