// Rutas REST para la gestion de DTEs
const express = require('express');
const router = express.Router();
const db = require('../db');
const dteService = require('../services/dte');
const siiService = require('../services/sii');
const pdfService = require('../services/pdf');

/**
 * POST /api/dte/emitir
 * Genera y firma un nuevo DTE. Lo guarda en DB. Opcionalmente lo envia al SII.
 */
router.post('/emitir', async (req, res, next) => {
  try {
    const datos = req.body || {};
    const resultado = dteService.generarDte(datos);

    const id = db.insertarDte({
      tipo: resultado.tipo,
      folio: resultado.folio,
      rut_receptor: resultado.rutReceptor,
      razon_social_receptor: resultado.razonSocialReceptor,
      monto_neto: resultado.montoNeto,
      monto_iva: resultado.montoIva,
      monto_total: resultado.montoTotal,
      estado: 'GENERADO',
      xml: resultado.xml,
      detalle: JSON.stringify(datos.items || []),
      fecha_emision: resultado.fechaEmision
    });

    res.status(201).json({
      id,
      tipo: resultado.tipo,
      folio: resultado.folio,
      montoTotal: resultado.montoTotal,
      estado: 'GENERADO',
      mensaje: 'DTE generado y firmado correctamente'
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/dte
 * Lista todos los DTEs emitidos.
 */
router.get('/', (req, res, next) => {
  try {
    const lista = db.listarDtes();
    res.json(lista);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/dte/:id
 * Detalle completo de un DTE.
 */
router.get('/:id', (req, res, next) => {
  try {
    const dte = db.obtenerDte(parseInt(req.params.id, 10));
    if (!dte) return res.status(404).json({ error: 'DTE no encontrado' });
    res.json(dte);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/dte/:id/xml
 * Devuelve el XML crudo del DTE.
 */
router.get('/:id/xml', (req, res, next) => {
  try {
    const dte = db.obtenerDte(parseInt(req.params.id, 10));
    if (!dte) return res.status(404).json({ error: 'DTE no encontrado' });
    res.set('Content-Type', 'application/xml; charset=utf-8');
    res.send(dte.xml);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/dte/:id/pdf
 * Genera y descarga el PDF del DTE.
 */
router.get('/:id/pdf', async (req, res, next) => {
  try {
    const dte = db.obtenerDte(parseInt(req.params.id, 10));
    if (!dte) return res.status(404).json({ error: 'DTE no encontrado' });
    const pdfBuffer = await pdfService.generarPdf(dte);
    res.set('Content-Type', 'application/pdf');
    res.set('Content-Disposition', `inline; filename="dte-${dte.tipo}-${dte.folio}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/dte/:id/enviar
 * Envia un DTE ya generado al SII (ambiente certificacion).
 */
router.post('/:id/enviar', async (req, res, next) => {
  try {
    const dte = db.obtenerDte(parseInt(req.params.id, 10));
    if (!dte) return res.status(404).json({ error: 'DTE no encontrado' });

    const rutEmpresa = (process.env.RUT_EMPRESA || '').replace(/\./g, '').toUpperCase();
    const [rutSinDv, dv] = rutEmpresa.split('-');

    // Armar sobre EnvioDTE minimo
    const caratula = `<SetDTE ID="SetDoc"><Caratula version="1.0"><RutEmisor>${rutEmpresa}</RutEmisor><RutEnvia>${rutEmpresa}</RutEnvia><RutReceptor>60803000-K</RutReceptor><FchResol>${process.env.FECHA_RESOLUCION || '2014-08-22'}</FchResol><NroResol>${process.env.NUMERO_RESOLUCION || '0'}</NroResol><TmstFirmaEnv>${new Date().toISOString()}</TmstFirmaEnv><SubTotDTE><TpoDTE>${dte.tipo}</TpoDTE><NroDTE>1</NroDTE></SubTotDTE></Caratula>${dte.xml}</SetDTE>`;
    const envioDte = `<?xml version="1.0" encoding="ISO-8859-1"?><EnvioDTE version="1.0" xmlns="http://www.sii.cl/SiiDte" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">${caratula}</EnvioDTE>`;

    const resp = await siiService.enviarDte(envioDte, rutSinDv, dv, rutSinDv, dv);
    db.actualizarEstado(dte.id, 'ENVIADO', resp.trackId);

    res.json({
      ok: true,
      trackId: resp.trackId,
      estado: resp.estado,
      mensaje: 'DTE enviado al SII (certificacion)'
    });
  } catch (err) {
    next({ status: 500, message: 'Error enviando DTE al SII', detalle: err.message });
  }
});

/**
 * GET /api/dte/:id/estado
 * Consulta el estado del DTE en el SII.
 */
router.get('/:id/estado', async (req, res, next) => {
  try {
    const dte = db.obtenerDte(parseInt(req.params.id, 10));
    if (!dte) return res.status(404).json({ error: 'DTE no encontrado' });
    if (!dte.track_id) {
      return res.json({ estado: dte.estado, mensaje: 'DTE aun no enviado al SII' });
    }

    const rutEmpresa = (process.env.RUT_EMPRESA || '').replace(/\./g, '').toUpperCase();
    const [rutSinDv, dv] = rutEmpresa.split('-');

    const estado = await siiService.consultarEstado(dte.track_id, rutSinDv, dv);
    db.actualizarEstado(dte.id, estado.estado, dte.track_id);
    res.json(estado);
  } catch (err) {
    next({ status: 500, message: 'Error consultando estado al SII', detalle: err.message });
  }
});

module.exports = router;
