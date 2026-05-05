/**
 * Sidebar: navegación principal del dashboard.
 *
 * El componente lee la ruta activa con usePathname() (App Router de
 * Next 14) para resaltar el ítem correspondiente, evitando tener que
 * propagar el path desde fuera. Los iconos vienen de lucide-react,
 * elegida por su tamaño reducido (tree-shakeable) frente a alternativas
 * como react-icons.
 */
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Clock, Users, TrendingUp, Activity, Database } from 'lucide-react';

// Estructura única de las páginas del dashboard. Si se añaden nuevas
// vistas (p.ej. predicciones de ML en PEC4) basta con extender este
// array; el componente las renderiza automáticamente.
const NAV_ITEMS = [
  { href: '/', label: 'Resumen ejecutivo', icon: LayoutDashboard },
  { href: '/dashboard/espera', label: 'Análisis de espera', icon: Clock },
  { href: '/dashboard/recursos', label: 'Análisis de recursos', icon: Users },
  { href: '/dashboard/tendencias', label: 'Tendencias', icon: TrendingUp },
  { href: '/dashboard/calidad', label: 'Calidad de datos', icon: Database },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-primary-700 text-white flex flex-col">
      <div className="p-6 border-b border-primary-600">
        <div className="flex items-center gap-2">
          <Activity className="w-6 h-6" />
          <div>
            <h1 className="font-bold text-lg leading-tight">BI Sanitaria</h1>
            <p className="text-xs text-primary-100 mt-0.5">TFG · UOC 2026</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg mb-1 transition-colors ${
                active
                  ? 'bg-primary-800 text-white'
                  : 'text-primary-100 hover:bg-primary-600'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-sm font-medium">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-primary-600 text-xs text-primary-100">
        <p className="font-semibold">Iván García Martín</p>
        <p className="opacity-75 mt-0.5">Grado en Ingeniería Informática</p>
      </div>
    </aside>
  );
}
