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
