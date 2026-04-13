// Cliente de API hacia el backend de facturacion electronica
const BASE_URL = 'http://localhost:3000/api';

async function handle(resp) {
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({ error: resp.statusText }));
    throw new Error(err.error || 'Error de red');
  }
  return resp.json();
}

export const api = {
  listarDtes: () => fetch(`${BASE_URL}/dte`).then(handle),
  obtenerDte: (id) => fetch(`${BASE_URL}/dte/${id}`).then(handle),
  emitirDte: (datos) =>
    fetch(`${BASE_URL}/dte/emitir`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos)
    }).then(handle),
  enviarDte: (id) =>
    fetch(`${BASE_URL}/dte/${id}/enviar`, { method: 'POST' }).then(handle),
  consultarEstado: (id) => fetch(`${BASE_URL}/dte/${id}/estado`).then(handle),
  urlPdf: (id) => `${BASE_URL}/dte/${id}/pdf`,
  urlXml: (id) => `${BASE_URL}/dte/${id}/xml`,
  health: () => fetch(`${BASE_URL}/health`).then(handle)
};
