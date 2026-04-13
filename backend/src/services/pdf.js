// Generacion de PDF con representacion impresa del DTE y timbre electronico (QR)
const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');

/**
 * Genera un PDF con formato de factura/boleta chilena y retorna un buffer.
 */
async function generarPdf(dte) {
  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  const chunks = [];

  doc.on('data', (c) => chunks.push(c));
  const endPromise = new Promise((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))));

  const esFactura = dte.tipo === 33;
  const titulo = esFactura ? 'FACTURA ELECTRONICA' : 'BOLETA ELECTRONICA';

  // Cabecera con recuadro SII
  doc.rect(350, 40, 200, 80).stroke();
  doc.fontSize(10).text(`R.U.T.: ${process.env.RUT_EMPRESA || 'no-configurado'}`, 360, 50);
  doc.fontSize(12).fillColor('red').text(titulo, 360, 68);
  doc.fontSize(10).fillColor('black').text(`N° ${dte.folio}`, 360, 90);
  doc.fontSize(8).text('S.I.I. - SANTIAGO', 360, 105);

  // Datos del emisor
  doc.fontSize(14).text(process.env.RAZON_SOCIAL || 'Razon Social', 40, 50);
  doc.fontSize(9).text(process.env.GIRO || 'Giro', 40, 70);
  doc.fontSize(9).text(`${process.env.DIRECCION || ''}, ${process.env.COMUNA || ''}`, 40, 85);

  // Datos del receptor
  doc.moveDown(5);
  let y = 150;
  doc.fontSize(10).text(`Senor(es): ${dte.razon_social_receptor || ''}`, 40, y);
  y += 15;
  doc.text(`R.U.T.: ${dte.rut_receptor || ''}`, 40, y);
  y += 15;
  doc.text(`Fecha emision: ${dte.fecha_emision || ''}`, 40, y);
  y += 20;

  // Tabla de items (simplificada, los detalles estan en el XML)
  doc.rect(40, y, 515, 20).stroke();
  doc.fontSize(9).text('Descripcion', 50, y + 6);
  doc.text('Monto', 480, y + 6);
  y += 20;

  doc.rect(40, y, 515, 25).stroke();
  doc.text('Ver detalle en XML del DTE', 50, y + 8);
  doc.text(`$ ${(dte.monto_total || 0).toLocaleString('es-CL')}`, 470, y + 8);
  y += 40;

  // Totales
  doc.fontSize(10);
  if (esFactura) {
    doc.text(`Neto:`, 400, y);
    doc.text(`$ ${(dte.monto_neto || 0).toLocaleString('es-CL')}`, 480, y);
    y += 15;
    doc.text(`IVA (19%):`, 400, y);
    doc.text(`$ ${(dte.monto_iva || 0).toLocaleString('es-CL')}`, 480, y);
    y += 15;
  }
  doc.fontSize(12).text(`TOTAL:`, 400, y);
  doc.text(`$ ${(dte.monto_total || 0).toLocaleString('es-CL')}`, 480, y);
  y += 30;

  // Timbre electronico QR
  try {
    const qrContent = `RUT=${process.env.RUT_EMPRESA}|TIPO=${dte.tipo}|FOLIO=${dte.folio}|FECHA=${dte.fecha_emision}|MONTO=${dte.monto_total}`;
    const qrDataUrl = await QRCode.toDataURL(qrContent, { width: 120 });
    const qrBuffer = Buffer.from(qrDataUrl.split(',')[1], 'base64');
    doc.image(qrBuffer, 40, y, { width: 100 });
    doc.fontSize(7).text('Timbre Electronico SII - Verificar en www.sii.cl', 40, y + 105);
  } catch (e) {
    doc.fontSize(8).text('No se pudo generar QR del timbre', 40, y);
  }

  doc.fontSize(8).fillColor('gray').text(`Estado SII: ${dte.estado || 'GENERADO'}`, 40, 780);

  doc.end();
  return endPromise;
}

module.exports = { generarPdf };
