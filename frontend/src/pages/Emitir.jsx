import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';

export default function Emitir() {
  const navigate = useNavigate();
  const [tipo, setTipo] = useState(33);
  const [rutReceptor, setRutReceptor] = useState('');
  const [razonSocialReceptor, setRazonSocialReceptor] = useState('');
  const [giroReceptor, setGiroReceptor] = useState('');
  const [direccionReceptor, setDireccionReceptor] = useState('');
  const [comunaReceptor, setComunaReceptor] = useState('');
  const [items, setItems] = useState([{ nombre: '', cantidad: 1, precio: 0 }]);
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  const agregarItem = () => setItems([...items, { nombre: '', cantidad: 1, precio: 0 }]);
  const eliminarItem = (i) => setItems(items.filter((_, idx) => idx !== i));
  const actualizarItem = (i, campo, valor) => {
    const nuevos = [...items];
    nuevos[i] = { ...nuevos[i], [campo]: valor };
    setItems(nuevos);
  };

  const total = items.reduce((acc, it) => acc + Number(it.cantidad || 0) * Number(it.precio || 0), 0);

  const enviar = async (e) => {
    e.preventDefault();
    setCargando(true);
    setMensaje(null);
    try {
      const resultado = await api.emitirDte({
        tipo,
        rutReceptor,
        razonSocialReceptor,
        giroReceptor,
        direccionReceptor,
        comunaReceptor,
        items: items.map((it) => ({
          nombre: it.nombre,
          cantidad: Number(it.cantidad),
          precio: Number(it.precio)
        }))
      });
      setMensaje({ tipo: 'ok', texto: `DTE emitido. Folio ${resultado.folio}, Total $${resultado.montoTotal}` });
      setTimeout(() => navigate(`/dte/${resultado.id}`), 1200);
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.message });
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-2xl font-bold mb-6 text-sii-azul">Emitir DTE</h2>

      {mensaje && (
        <div className={`mb-4 p-3 rounded ${mensaje.tipo === 'ok' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
          {mensaje.texto}
        </div>
      )}

      <form onSubmit={enviar} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Tipo de documento</label>
          <select value={tipo} onChange={(e) => setTipo(Number(e.target.value))} className="w-full border rounded px-3 py-2">
            <option value={33}>33 - Factura Electronica</option>
            <option value={39}>39 - Boleta Electronica</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">RUT Receptor</label>
            <input
              type="text"
              value={rutReceptor}
              onChange={(e) => setRutReceptor(e.target.value)}
              placeholder="12345678-9"
              required
              className="w-full border rounded px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Razon Social</label>
            <input
              type="text"
              value={razonSocialReceptor}
              onChange={(e) => setRazonSocialReceptor(e.target.value)}
              className="w-full border rounded px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Giro</label>
            <input
              type="text"
              value={giroReceptor}
              onChange={(e) => setGiroReceptor(e.target.value)}
              className="w-full border rounded px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Comuna</label>
            <input
              type="text"
              value={comunaReceptor}
              onChange={(e) => setComunaReceptor(e.target.value)}
              className="w-full border rounded px-3 py-2"
            />
          </div>
          <div className="col-span-2">
            <label className="block text-sm font-medium mb-1">Direccion</label>
            <input
              type="text"
              value={direccionReceptor}
              onChange={(e) => setDireccionReceptor(e.target.value)}
              className="w-full border rounded px-3 py-2"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-medium">Items</h3>
            <button type="button" onClick={agregarItem} className="text-sii-azul text-sm hover:underline">+ Agregar item</button>
          </div>
          <table className="w-full border">
            <thead className="bg-gray-100">
              <tr>
                <th className="p-2 text-left text-sm">Nombre</th>
                <th className="p-2 text-left text-sm w-24">Cantidad</th>
                <th className="p-2 text-left text-sm w-32">Precio</th>
                <th className="p-2 text-left text-sm w-32">Subtotal</th>
                <th className="p-2 w-10"></th>
              </tr>
            </thead>
            <tbody>
              {items.map((it, i) => (
                <tr key={i} className="border-t">
                  <td className="p-2">
                    <input
                      type="text"
                      value={it.nombre}
                      onChange={(e) => actualizarItem(i, 'nombre', e.target.value)}
                      required
                      className="w-full border rounded px-2 py-1"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      min="1"
                      value={it.cantidad}
                      onChange={(e) => actualizarItem(i, 'cantidad', e.target.value)}
                      className="w-full border rounded px-2 py-1"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      min="0"
                      value={it.precio}
                      onChange={(e) => actualizarItem(i, 'precio', e.target.value)}
                      className="w-full border rounded px-2 py-1"
                    />
                  </td>
                  <td className="p-2 text-sm">${(Number(it.cantidad) * Number(it.precio)).toLocaleString('es-CL')}</td>
                  <td className="p-2 text-center">
                    {items.length > 1 && (
                      <button type="button" onClick={() => eliminarItem(i)} className="text-red-600">X</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="text-right mt-2 text-lg font-semibold">
            Total: ${total.toLocaleString('es-CL')}
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={cargando}
            className="bg-sii-azul text-white px-6 py-2 rounded hover:opacity-90 disabled:opacity-50"
          >
            {cargando ? 'Emitiendo...' : 'Emitir DTE'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/listado')}
            className="px-6 py-2 rounded border"
          >
            Cancelar
          </button>
        </div>
      </form>
    </div>
  );
}
