import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

export default function Listado() {
  const [dtes, setDtes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const cargar = async () => {
    try {
      setCargando(true);
      const datos = await api.listarDtes();
      setDtes(datos);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const tipoNombre = (t) => (t === 33 ? 'Factura' : t === 39 ? 'Boleta' : `Tipo ${t}`);

  const estadoBadge = (estado) => {
    const colores = {
      GENERADO: 'bg-gray-200 text-gray-800',
      ENVIADO: 'bg-blue-200 text-blue-800',
      ACEPTADO: 'bg-green-200 text-green-800',
      REJ: 'bg-red-200 text-red-800',
      EPR: 'bg-green-200 text-green-800'
    };
    const cls = colores[estado] || 'bg-yellow-200 text-yellow-800';
    return <span className={`px-2 py-1 rounded text-xs ${cls}`}>{estado}</span>;
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-sii-azul">DTEs Emitidos</h2>
        <div className="flex gap-2">
          <button onClick={cargar} className="px-4 py-2 border rounded hover:bg-gray-50">Refrescar</button>
          <Link to="/emitir" className="bg-sii-azul text-white px-4 py-2 rounded hover:opacity-90">+ Nuevo DTE</Link>
        </div>
      </div>

      {error && <div className="mb-4 p-3 bg-red-100 text-red-800 rounded">{error}</div>}
      {cargando && <div>Cargando...</div>}

      {!cargando && dtes.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          No hay DTEs emitidos. <Link to="/emitir" className="text-sii-azul underline">Emitir el primero</Link>
        </div>
      )}

      {!cargando && dtes.length > 0 && (
        <table className="w-full">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-2 text-left text-sm">Tipo</th>
              <th className="p-2 text-left text-sm">Folio</th>
              <th className="p-2 text-left text-sm">Receptor</th>
              <th className="p-2 text-left text-sm">Razon Social</th>
              <th className="p-2 text-right text-sm">Total</th>
              <th className="p-2 text-left text-sm">Estado</th>
              <th className="p-2 text-left text-sm">Fecha</th>
              <th className="p-2"></th>
            </tr>
          </thead>
          <tbody>
            {dtes.map((d) => (
              <tr key={d.id} className="border-t hover:bg-gray-50">
                <td className="p-2 text-sm">{tipoNombre(d.tipo)}</td>
                <td className="p-2 text-sm font-mono">{d.folio}</td>
                <td className="p-2 text-sm">{d.rut_receptor}</td>
                <td className="p-2 text-sm">{d.razon_social_receptor}</td>
                <td className="p-2 text-sm text-right">${(d.monto_total || 0).toLocaleString('es-CL')}</td>
                <td className="p-2 text-sm">{estadoBadge(d.estado)}</td>
                <td className="p-2 text-sm">{d.fecha_emision}</td>
                <td className="p-2 text-sm">
                  <Link to={`/dte/${d.id}`} className="text-sii-azul hover:underline">Ver</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
