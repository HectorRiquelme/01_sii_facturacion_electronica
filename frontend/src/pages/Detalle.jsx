import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../api.js';

export default function Detalle() {
  const { id } = useParams();
  const [dte, setDte] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [mensaje, setMensaje] = useState(null);
  const [accion, setAccion] = useState(false);

  const cargar = async () => {
    try {
      setCargando(true);
      const d = await api.obtenerDte(id);
      setDte(d);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
  }, [id]);

  const enviarAlSii = async () => {
    setAccion(true);
    setMensaje(null);
    try {
      const r = await api.enviarDte(id);
      setMensaje({ tipo: 'ok', texto: `Enviado al SII. TrackId: ${r.trackId || 'sin-track'}` });
      await cargar();
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.message });
    } finally {
      setAccion(false);
    }
  };

  const consultarEstado = async () => {
    setAccion(true);
    setMensaje(null);
    try {
      const r = await api.consultarEstado(id);
      setMensaje({ tipo: 'ok', texto: `Estado SII: ${r.estado} - ${r.glosa || ''}` });
      await cargar();
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.message });
    } finally {
      setAccion(false);
    }
  };

  if (cargando) return <div className="bg-white rounded shadow p-6">Cargando...</div>;
  if (error) return <div className="bg-white rounded shadow p-6 text-red-600">{error}</div>;
  if (!dte) return null;

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-sii-azul">
          {dte.tipo === 33 ? 'Factura' : 'Boleta'} N° {dte.folio}
        </h2>
        <Link to="/listado" className="text-sii-azul hover:underline">Volver al listado</Link>
      </div>

      {mensaje && (
        <div className={`mb-4 p-3 rounded ${mensaje.tipo === 'ok' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
          {mensaje.texto}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div>
          <div className="text-sm text-gray-500">RUT Receptor</div>
          <div className="font-mono">{dte.rut_receptor}</div>
        </div>
        <div>
          <div className="text-sm text-gray-500">Razon Social</div>
          <div>{dte.razon_social_receptor}</div>
        </div>
        <div>
          <div className="text-sm text-gray-500">Fecha emision</div>
          <div>{dte.fecha_emision}</div>
        </div>
        <div>
          <div className="text-sm text-gray-500">Estado</div>
          <div className="font-semibold">{dte.estado}</div>
        </div>
        <div>
          <div className="text-sm text-gray-500">Track ID SII</div>
          <div className="font-mono">{dte.track_id || '-'}</div>
        </div>
        <div>
          <div className="text-sm text-gray-500">Total</div>
          <div className="text-lg font-bold">${(dte.monto_total || 0).toLocaleString('es-CL')}</div>
        </div>
      </div>

      {dte.tipo === 33 && (
        <div className="bg-gray-50 p-4 rounded mb-6">
          <div className="flex justify-between"><span>Neto</span><span>${(dte.monto_neto || 0).toLocaleString('es-CL')}</span></div>
          <div className="flex justify-between"><span>IVA (19%)</span><span>${(dte.monto_iva || 0).toLocaleString('es-CL')}</span></div>
          <div className="flex justify-between font-bold border-t pt-2 mt-2">
            <span>Total</span>
            <span>${(dte.monto_total || 0).toLocaleString('es-CL')}</span>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-3 mb-6">
        <button
          onClick={enviarAlSii}
          disabled={accion}
          className="bg-sii-azul text-white px-4 py-2 rounded hover:opacity-90 disabled:opacity-50"
        >
          Enviar al SII
        </button>
        <button
          onClick={consultarEstado}
          disabled={accion}
          className="border border-sii-azul text-sii-azul px-4 py-2 rounded hover:bg-blue-50 disabled:opacity-50"
        >
          Consultar Estado
        </button>
        <a
          href={api.urlPdf(id)}
          target="_blank"
          rel="noopener noreferrer"
          className="border px-4 py-2 rounded hover:bg-gray-50"
        >
          Descargar PDF
        </a>
        <a
          href={api.urlXml(id)}
          target="_blank"
          rel="noopener noreferrer"
          className="border px-4 py-2 rounded hover:bg-gray-50"
        >
          Ver XML
        </a>
      </div>

      <details className="border rounded p-3">
        <summary className="cursor-pointer font-medium">Ver XML del DTE</summary>
        <pre className="mt-3 text-xs overflow-x-auto bg-gray-900 text-green-200 p-3 rounded max-h-96">
          {dte.xml}
        </pre>
      </details>
    </div>
  );
}
