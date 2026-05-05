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
