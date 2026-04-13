import { Routes, Route, Link, Navigate } from 'react-router-dom';
import Emitir from './pages/Emitir.jsx';
import Listado from './pages/Listado.jsx';
import Detalle from './pages/Detalle.jsx';

export default function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-sii-azul text-white shadow-md">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold">SII - Facturacion Electronica</h1>
          <nav className="flex gap-4">
            <Link to="/emitir" className="hover:underline">Emitir DTE</Link>
            <Link to="/listado" className="hover:underline">Listado</Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-8">
        <Routes>
          <Route path="/" element={<Navigate to="/listado" />} />
          <Route path="/emitir" element={<Emitir />} />
          <Route path="/listado" element={<Listado />} />
          <Route path="/dte/:id" element={<Detalle />} />
        </Routes>
      </main>

      <footer className="bg-gray-800 text-white text-center py-3 text-sm">
        Ambiente: Certificacion SII (maullin.sii.cl)
      </footer>
    </div>
  );
}
