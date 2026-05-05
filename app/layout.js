/**
 * Root layout de la aplicación (App Router de Next 14).
 *
 * Define la estructura común de todas las páginas:
 *   - Sidebar fija a la izquierda con navegación
 *   - Header con filtros globales en la parte superior
 *   - Área principal con scroll vertical donde se renderizan las
 *     páginas (children) según la ruta
 *
 * QueryProvider envuelve el árbol completo para que React Query esté
 * disponible en cualquier componente cliente del dashboard.
 */
import './globals.css';
import { Sidebar } from '@/components/Sidebar';
import { Header } from '@/components/Header';
import { QueryProvider } from '@/components/QueryProvider';

export const metadata = {
  title: 'BI Sanitaria — TFG',
  description: 'Plataforma BI para análisis de citas, tiempos de espera y optimización de recursos',
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>
        <QueryProvider>
          <div className="flex h-screen bg-slate-50">
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
              <Header />
              <main className="flex-1 overflow-y-auto p-6">
                {children}
              </main>
            </div>
          </div>
        </QueryProvider>
      </body>
    </html>
  );
}
