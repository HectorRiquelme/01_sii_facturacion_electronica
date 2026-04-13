// Ruta de autenticacion con el SII (obtener token via semilla firmada)
const express = require('express');
const router = express.Router();
const siiService = require('../services/sii');
const signer = require('../services/signer');

/**
 * GET /api/auth/token
 * Solicita semilla al SII, la firma con el certificado y retorna el token de sesion.
 */
router.get('/token', async (req, res, next) => {
  try {
    const token = await siiService.obtenerToken();
    res.json({ ok: true, token });
  } catch (err) {
    next({ status: 500, message: 'Error obteniendo token del SII', detalle: err.message });
  }
});

/**
 * GET /api/auth/semilla
 * Solo obtiene la semilla (util para debug).
 */
router.get('/semilla', async (req, res, next) => {
  try {
    const semilla = await siiService.obtenerSemilla();
    res.json({ ok: true, semilla });
  } catch (err) {
    next({ status: 500, message: 'Error obteniendo semilla del SII', detalle: err.message });
  }
});

/**
 * GET /api/auth/cert
 * Verifica que el certificado .pfx se pueda cargar correctamente.
 */
router.get('/cert', (req, res, next) => {
  try {
    const cert = signer.cargarCertificado();
    res.json({
      ok: true,
      mensaje: 'Certificado cargado correctamente',
      tieneClave: !!cert.privateKeyPem,
      tieneCertificado: !!cert.certPem
    });
  } catch (err) {
    next({ status: 500, message: 'Error cargando certificado', detalle: err.message });
  }
});

module.exports = router;
