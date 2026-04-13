// Servicio de generacion del XML del DTE (Documento Tributario Electronico)
const { create } = require('xmlbuilder2');
const db = require('../db');
const signer = require('./signer');

/**
 * Calcula el digito verificador de un RUT chileno.
 */
function dvRut(rutNumero) {
  let suma = 0;
  let multiplicador = 2;
  let rut = String(rutNumero);
  for (let i = rut.length - 1; i >= 0; i--) {
    suma += parseInt(rut[i], 10) * multiplicador;
    multiplicador = multiplicador === 7 ? 2 : multiplicador + 1;
  }
  const resto = 11 - (suma % 11);
  if (resto === 11) return '0';
  if (resto === 10) return 'K';
  return String(resto);
}

/**
 * Normaliza un RUT al formato "NNNNNNNN-D" (sin puntos).
 */
function normalizarRut(rut) {
  if (!rut) return '';
  return String(rut).replace(/\./g, '').trim().toUpperCase();
}

/**
 * Genera la fecha actual en formato YYYY-MM-DD para el campo FchEmis.
 */
function fechaHoy() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Genera el XML de un DTE tipo 33 (Factura Electronica) o 39 (Boleta Electronica).
 * Valida parametros, calcula montos (neto, IVA 19%, total), asigna folio y firma.
 *
 * @param {object} datos - { tipo, rutReceptor, razonSocialReceptor, giroReceptor, direccionReceptor, comunaReceptor, items: [{nombre, cantidad, precio}] }
 */
function generarDte(datos) {
  const tipo = parseInt(datos.tipo, 10);
  if (tipo !== 33 && tipo !== 39) {
    throw new Error('Tipo de DTE no soportado. Use 33 (factura) o 39 (boleta).');
  }

  const folio = db.siguienteFolio(tipo);
  const rutEmisor = normalizarRut(process.env.RUT_EMPRESA);
  const rutReceptor = normalizarRut(datos.rutReceptor);
  if (!rutEmisor) throw new Error('RUT_EMPRESA no configurado');
  if (!rutReceptor) throw new Error('rutReceptor es obligatorio');

  const items = Array.isArray(datos.items) ? datos.items : [];
  if (items.length === 0) throw new Error('El DTE debe tener al menos un item');

  // Calculo de montos. Para factura (33): los precios se asumen netos; para boleta (39): brutos.
  let montoNeto = 0;
  let montoTotal = 0;
  const detalles = items.map((it, idx) => {
    const cantidad = Number(it.cantidad || 1);
    const precio = Number(it.precio || 0);
    const subtotal = Math.round(cantidad * precio);
    if (tipo === 33) {
      montoNeto += subtotal;
    } else {
      montoTotal += subtotal;
    }
    return {
      NroLinDet: idx + 1,
      NmbItem: it.nombre || 'Item',
      QtyItem: cantidad,
      PrcItem: precio,
      MontoItem: subtotal
    };
  });

  let montoIva = 0;
  if (tipo === 33) {
    montoIva = Math.round(montoNeto * 0.19);
    montoTotal = montoNeto + montoIva;
  } else {
    // En boleta el total es bruto; calculamos neto e IVA derivados
    montoNeto = Math.round(montoTotal / 1.19);
    montoIva = montoTotal - montoNeto;
  }

  const fechaEmis = fechaHoy();
  const idDoc = `F${folio}T${tipo}`;

  // Construccion del XML del documento
  const doc = create({ version: '1.0', encoding: 'ISO-8859-1' })
    .ele('DTE', { version: '1.0', xmlns: 'http://www.sii.cl/SiiDte' })
      .ele('Documento', { ID: idDoc })
        .ele('Encabezado')
          .ele('IdDoc')
            .ele('TipoDTE').txt(String(tipo)).up()
            .ele('Folio').txt(String(folio)).up()
            .ele('FchEmis').txt(fechaEmis).up()
          .up()
          .ele('Emisor')
            .ele('RUTEmisor').txt(rutEmisor).up()
            .ele(tipo === 33 ? 'RznSoc' : 'RznSocEmisor').txt(process.env.RAZON_SOCIAL || '').up()
            .ele(tipo === 33 ? 'GiroEmis' : 'GiroEmisor').txt(process.env.GIRO || '').up()
            .ele('DirOrigen').txt(process.env.DIRECCION || '').up()
            .ele('CmnaOrigen').txt(process.env.COMUNA || '').up()
            .ele('CiudadOrigen').txt(process.env.CIUDAD || 'Santiago').up()
          .up()
          .ele('Receptor')
            .ele('RUTRecep').txt(rutReceptor).up()
            .ele('RznSocRecep').txt(datos.razonSocialReceptor || 'SIN NOMBRE').up()
            .ele('GiroRecep').txt(datos.giroReceptor || 'Particular').up()
            .ele('DirRecep').txt(datos.direccionReceptor || 'SIN DIRECCION').up()
            .ele('CmnaRecep').txt(datos.comunaReceptor || 'SIN COMUNA').up()
          .up()
          .ele('Totales')
            .ele('MntNeto').txt(String(montoNeto)).up()
            .ele('IVA').txt(String(montoIva)).up()
            .ele('MntTotal').txt(String(montoTotal)).up()
          .up()
        .up();

  // Detalles
  const documento = doc.root().first();
  detalles.forEach((d) => {
    documento.ele('Detalle')
      .ele('NroLinDet').txt(String(d.NroLinDet)).up()
      .ele('NmbItem').txt(d.NmbItem).up()
      .ele('QtyItem').txt(String(d.QtyItem)).up()
      .ele('PrcItem').txt(String(d.PrcItem)).up()
      .ele('MontoItem').txt(String(d.MontoItem)).up()
    .up();
  });

  // TED - Timbre Electronico (placeholder ya que requiere CAF del SII)
  // En produccion se arma con los folios autorizados por el SII mediante CAF.
  const tedPlaceholder = `<TED version="1.0"><DD><RE>${rutEmisor}</RE><TD>${tipo}</TD><F>${folio}</F><FE>${fechaEmis}</FE><RR>${rutReceptor}</RR><RSR>${(datos.razonSocialReceptor || 'SIN NOMBRE').substring(0, 40)}</RSR><MNT>${montoTotal}</MNT><IT1>${detalles[0].NmbItem}</IT1><CAF version="1.0"><!-- CAF debe ser cargado desde archivo autorizado SII --></CAF><TSTED>${new Date().toISOString()}</TSTED></DD><FRMT algoritmo="SHA1withRSA">PENDIENTE_CAF</FRMT></TED>`;

  let xmlString = doc.end({ prettyPrint: false });
  // Insertar el TED antes de cerrar el Documento
  xmlString = xmlString.replace('</Documento>', `${tedPlaceholder}<TmstFirma>${new Date().toISOString()}</TmstFirma></Documento>`);

  // Firma del documento
  let xmlFirmado;
  try {
    xmlFirmado = signer.firmarXml(xmlString, `#${idDoc}`, `//*[local-name(.)='Documento']`);
  } catch (e) {
    // Si el certificado no esta disponible, devolvemos el XML sin firmar (util en modo desarrollo).
    console.warn('[AVISO] No se pudo firmar XML:', e.message);
    xmlFirmado = xmlString;
  }

  return {
    tipo,
    folio,
    rutReceptor,
    razonSocialReceptor: datos.razonSocialReceptor || 'SIN NOMBRE',
    montoNeto,
    montoIva,
    montoTotal,
    fechaEmision: fechaEmis,
    xml: xmlFirmado,
    idDoc
  };
}

module.exports = {
  generarDte,
  normalizarRut,
  dvRut
};
